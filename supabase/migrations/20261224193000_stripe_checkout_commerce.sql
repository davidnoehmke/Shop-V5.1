-- Stripe-backed commerce ledger for the optional checkout adapter.
-- Shopify remains the live storefront checkout. These tables store pending
-- Stripe orders, immutable line snapshots, and idempotent webhook receipts.
-- Browser roles never write orders; service_role owns mutations. Authenticated
-- customers may read only their own rows.

create schema if not exists core;
grant usage on schema core to service_role;

create table if not exists core.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_user_id uuid references auth.users (id) on delete set null,
  customer_email text,
  customer_name text,
  customer_phone text,
  shipping_address jsonb,
  billing_address jsonb,
  currency char(3) not null default 'EUR' check (currency = 'EUR'),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'unpaid', 'paid', 'failed', 'expired')),
  order_status text not null default 'pending'
    check (order_status in ('pending', 'paid', 'cancelled', 'expired')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  locale text not null default 'de' check (locale in ('de', 'en')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_cents = subtotal_cents + shipping_cents + tax_cents)
);

create table if not exists core.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references core.orders (id) on delete cascade,
  variant_id uuid not null references core.product_variants (id),
  product_id uuid not null references core.products (id),
  sku text,
  handle text not null,
  product_title text not null,
  variant_title text not null,
  image_url text,
  quantity integer not null check (quantity > 0 and quantity <= 99),
  unit_amount_cents integer not null check (unit_amount_cents > 0),
  line_total_cents integer not null check (line_total_cents > 0),
  currency char(3) not null default 'EUR' check (currency = 'EUR'),
  created_at timestamptz not null default now(),
  check (line_total_cents = unit_amount_cents * quantity)
);

create table if not exists core.stripe_webhook_events (
  id text primary key,
  event_type text not null,
  processing_status text not null default 'processing'
    check (processing_status in ('processing', 'processed', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table core.orders is
  'Stripe Checkout orders. Fulfillment state is webhook-driven; success redirects never mark an order paid.';
comment on table core.order_items is
  'Immutable catalog snapshots captured at checkout from core.product_variants.';
comment on table core.stripe_webhook_events is
  'Idempotent Stripe webhook receipts keyed by Stripe event id.';

create index if not exists orders_customer_user_id_idx
  on core.orders (customer_user_id);
create index if not exists orders_payment_status_created_idx
  on core.orders (payment_status, created_at desc);
create index if not exists orders_stripe_payment_intent_id_idx
  on core.orders (stripe_payment_intent_id);
create index if not exists order_items_order_id_idx
  on core.order_items (order_id);
create index if not exists order_items_variant_id_idx
  on core.order_items (variant_id);
create index if not exists order_items_product_id_idx
  on core.order_items (product_id);
create index if not exists stripe_webhook_events_status_created_idx
  on core.stripe_webhook_events (processing_status, created_at desc);

create or replace function core.touch_order_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_touch_updated_at on core.orders;
create trigger orders_touch_updated_at
before update on core.orders
for each row execute function core.touch_order_updated_at();

alter table core.orders enable row level security;
alter table core.order_items enable row level security;
alter table core.stripe_webhook_events enable row level security;

revoke all on table core.orders from public, anon, authenticated;
revoke all on table core.order_items from public, anon, authenticated;
revoke all on table core.stripe_webhook_events from public, anon, authenticated;

grant select, insert, update on table core.orders to service_role;
grant select, insert, update on table core.order_items to service_role;
grant select, insert, update on table core.stripe_webhook_events to service_role;

grant usage on schema core to authenticated;
grant select on table core.orders to authenticated;
grant select on table core.order_items to authenticated;

drop policy if exists orders_service_role_all on core.orders;
create policy orders_service_role_all on core.orders
  for all to service_role using (true) with check (true);

drop policy if exists orders_customer_read on core.orders;
create policy orders_customer_read on core.orders
  for select to authenticated
  using (customer_user_id = (select auth.uid()));

drop policy if exists order_items_service_role_all on core.order_items;
create policy order_items_service_role_all on core.order_items
  for all to service_role using (true) with check (true);

drop policy if exists order_items_customer_read on core.order_items;
create policy order_items_customer_read on core.order_items
  for select to authenticated
  using (
    exists (
      select 1
      from core.orders o
      where o.id = order_id
        and o.customer_user_id = (select auth.uid())
    )
  );

drop policy if exists stripe_webhook_events_service_role_all on core.stripe_webhook_events;
create policy stripe_webhook_events_service_role_all on core.stripe_webhook_events
  for all to service_role using (true) with check (true);

create or replace function public.stripe_checkout_resolve_lines(p_lines jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_line jsonb;
  v_quantity integer;
  v_variant_id uuid;
  v_sku text;
  v_handle text;
  v_variant_title text;
  v_match record;
  v_match_count integer;
  v_available numeric;
  v_image text;
  v_unit_cents integer;
  v_result jsonb := '[]'::jsonb;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    raise exception 'invalid_lines' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lines) > 50 then
    raise exception 'too_many_lines' using errcode = '22023';
  end if;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_quantity := coalesce((v_line ->> 'quantity')::integer, 0);
    if v_quantity < 1 or v_quantity > 99 then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;

    v_variant_id := nullif(v_line ->> 'variant_id', '')::uuid;
    v_sku := nullif(btrim(coalesce(v_line ->> 'sku', '')), '');
    v_handle := nullif(btrim(coalesce(v_line ->> 'handle', '')), '');
    v_variant_title := nullif(btrim(coalesce(v_line ->> 'variant_title', '')), '');

    if v_variant_id is null and v_sku is null and v_handle is null then
      raise exception 'missing_line_identity' using errcode = '22023';
    end if;

    select count(*) into v_match_count
    from core.product_variants v
    join core.products p on p.id = v.product_id
    where p.status = 'active'
      and v.status = 'active'
      and (v_variant_id is null or v.id = v_variant_id)
      and (v_sku is null or v.sku = v_sku)
      and (v_handle is null or p.handle = v_handle)
      and (
        v_variant_title is null
        or v.title = v_variant_title
        or (v.title = 'Default Title' and v_variant_title in ('Default Title', 'Default'))
      );

    if v_match_count <> 1 then
      raise exception 'variant_not_found' using errcode = 'P0002';
    end if;

    select
      v.id as variant_id,
      p.id as product_id,
      v.sku,
      p.handle,
      p.title as product_title,
      v.title as variant_title,
      v.price,
      v.currency,
      v.track_inventory,
      v.status as variant_status,
      p.status as product_status
    into v_match
    from core.product_variants v
    join core.products p on p.id = v.product_id
    where p.status = 'active'
      and v.status = 'active'
      and (v_variant_id is null or v.id = v_variant_id)
      and (v_sku is null or v.sku = v_sku)
      and (v_handle is null or p.handle = v_handle)
      and (
        v_variant_title is null
        or v.title = v_variant_title
        or (v.title = 'Default Title' and v_variant_title in ('Default Title', 'Default'))
      );

    if v_match.currency <> 'EUR' then
      raise exception 'unsupported_currency' using errcode = '22023';
    end if;
    if v_match.price is null or v_match.price <= 0 then
      raise exception 'invalid_price' using errcode = '22023';
    end if;

    v_unit_cents := round(v_match.price * 100)::integer;
    if v_unit_cents <= 0 then
      raise exception 'invalid_price' using errcode = '22023';
    end if;

    if v_match.track_inventory then
      select coalesce(sum(i.available_quantity - i.reserved_quantity - i.safety_stock), 0)
        into v_available
      from core.variant_inventory i
      where i.variant_id = v_match.variant_id;
      if v_available < v_quantity then
        raise exception 'insufficient_inventory' using errcode = '22023';
      end if;
    end if;

    select m.source_url into v_image
    from core.media_assets m
    where m.product_id = v_match.product_id
    order by case when m.role = 'hero' then 0 else 1 end, m.position, m.created_at
    limit 1;

    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'variant_id', v_match.variant_id,
      'product_id', v_match.product_id,
      'sku', v_match.sku,
      'handle', v_match.handle,
      'product_title', v_match.product_title,
      'variant_title', v_match.variant_title,
      'image_url', v_image,
      'quantity', v_quantity,
      'unit_amount_cents', v_unit_cents,
      'line_total_cents', v_unit_cents * v_quantity,
      'currency', 'EUR'
    ));
  end loop;

  return v_result;
end;
$$;

create or replace function public.stripe_checkout_create_pending_order(
  p_order jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_subtotal integer := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_subtotal := v_subtotal + (v_item ->> 'line_total_cents')::integer;
  end loop;

  v_order_number := 'LS-' || to_char(timezone('utc', now()), 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into core.orders (
    order_number,
    customer_user_id,
    currency,
    subtotal_cents,
    shipping_cents,
    tax_cents,
    total_cents,
    payment_status,
    order_status,
    locale
  ) values (
    v_order_number,
    nullif(p_order ->> 'customer_user_id', '')::uuid,
    'EUR',
    v_subtotal,
    coalesce((p_order ->> 'shipping_cents')::integer, 0),
    coalesce((p_order ->> 'tax_cents')::integer, 0),
    v_subtotal + coalesce((p_order ->> 'shipping_cents')::integer, 0) + coalesce((p_order ->> 'tax_cents')::integer, 0),
    'pending',
    'pending',
    case when p_order ->> 'locale' = 'en' then 'en' else 'de' end
  )
  returning id into v_order_id;

  insert into core.order_items (
    order_id, variant_id, product_id, sku, handle, product_title, variant_title,
    image_url, quantity, unit_amount_cents, line_total_cents, currency
  )
  select
    v_order_id,
    (item ->> 'variant_id')::uuid,
    (item ->> 'product_id')::uuid,
    item ->> 'sku',
    item ->> 'handle',
    item ->> 'product_title',
    item ->> 'variant_title',
    item ->> 'image_url',
    (item ->> 'quantity')::integer,
    (item ->> 'unit_amount_cents')::integer,
    (item ->> 'line_total_cents')::integer,
    'EUR'
  from jsonb_array_elements(p_items) as item;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'subtotal_cents', v_subtotal,
    'total_cents', v_subtotal
  );
end;
$$;

create or replace function public.stripe_checkout_attach_session(
  p_order_id uuid,
  p_session_id text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update core.orders
     set stripe_checkout_session_id = p_session_id
   where id = p_order_id
     and order_status = 'pending';
  if not found then
    raise exception 'order_not_pending' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.stripe_checkout_claim_webhook_event(
  p_event_id text,
  p_event_type text,
  p_payload jsonb
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
begin
  insert into core.stripe_webhook_events (id, event_type, payload, processing_status)
  values (p_event_id, p_event_type, coalesce(p_payload, '{}'::jsonb), 'processing')
  on conflict (id) do nothing;

  if found then
    return 'claimed';
  end if;

  select processing_status into v_status
  from core.stripe_webhook_events
  where id = p_event_id;

  if v_status = 'processed' then
    return 'duplicate';
  end if;

  update core.stripe_webhook_events
     set processing_status = 'processing',
         event_type = p_event_type,
         payload = coalesce(p_payload, payload),
         last_error = null
   where id = p_event_id
     and processing_status in ('processing', 'failed');

  return 'claimed';
end;
$$;

create or replace function public.stripe_checkout_apply_session_event(
  p_session_id text,
  p_event_type text,
  p_payment_status text,
  p_payment_intent_id text,
  p_customer_email text,
  p_customer_name text,
  p_customer_phone text,
  p_shipping_address jsonb,
  p_billing_address jsonb,
  p_amount_total integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order core.orders%rowtype;
begin
  select * into v_order
  from core.orders
  where stripe_checkout_session_id = p_session_id
  for update;

  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  if p_event_type in ('checkout.session.completed', 'checkout.session.async_payment_succeeded') then
    if p_payment_status = 'paid' then
      if p_amount_total is not null and p_amount_total <> v_order.total_cents then
        raise exception 'amount_mismatch' using errcode = '22023';
      end if;
      update core.orders
         set payment_status = 'paid',
             order_status = 'paid',
             stripe_payment_intent_id = coalesce(p_payment_intent_id, stripe_payment_intent_id),
             customer_email = coalesce(p_customer_email, customer_email),
             customer_name = coalesce(p_customer_name, customer_name),
             customer_phone = coalesce(p_customer_phone, customer_phone),
             shipping_address = coalesce(p_shipping_address, shipping_address),
             billing_address = coalesce(p_billing_address, billing_address),
             paid_at = coalesce(paid_at, now())
       where id = v_order.id;
    else
      update core.orders
         set payment_status = 'unpaid',
             stripe_payment_intent_id = coalesce(p_payment_intent_id, stripe_payment_intent_id),
             customer_email = coalesce(p_customer_email, customer_email),
             customer_name = coalesce(p_customer_name, customer_name),
             customer_phone = coalesce(p_customer_phone, customer_phone),
             shipping_address = coalesce(p_shipping_address, shipping_address),
             billing_address = coalesce(p_billing_address, billing_address)
       where id = v_order.id
         and payment_status <> 'paid';
    end if;
  elsif p_event_type = 'checkout.session.async_payment_failed' then
    update core.orders
       set payment_status = 'failed',
           order_status = case when order_status = 'paid' then order_status else 'cancelled' end
     where id = v_order.id
       and payment_status <> 'paid';
  elsif p_event_type = 'checkout.session.expired' then
    update core.orders
       set payment_status = 'expired',
           order_status = case when order_status = 'paid' then order_status else 'expired' end
     where id = v_order.id
       and payment_status <> 'paid';
  else
    raise exception 'unsupported_event' using errcode = '22023';
  end if;

  select * into v_order from core.orders where id = v_order.id;
  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', v_order.payment_status,
    'order_status', v_order.order_status
  );
end;
$$;

create or replace function public.stripe_checkout_finish_webhook_event(
  p_event_id text,
  p_status text,
  p_error text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status not in ('processed', 'failed') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  update core.stripe_webhook_events
     set processing_status = p_status,
         last_error = p_error,
         processed_at = case when p_status = 'processed' then now() else processed_at end
   where id = p_event_id;
end;
$$;

revoke all on function core.touch_order_updated_at() from public, anon, authenticated;
revoke all on function public.stripe_checkout_resolve_lines(jsonb) from public, anon, authenticated;
revoke all on function public.stripe_checkout_create_pending_order(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.stripe_checkout_attach_session(uuid, text) from public, anon, authenticated;
revoke all on function public.stripe_checkout_claim_webhook_event(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.stripe_checkout_apply_session_event(text, text, text, text, text, text, text, jsonb, jsonb, integer) from public, anon, authenticated;
revoke all on function public.stripe_checkout_finish_webhook_event(text, text, text) from public, anon, authenticated;

grant execute on function public.stripe_checkout_resolve_lines(jsonb) to service_role;
grant execute on function public.stripe_checkout_create_pending_order(jsonb, jsonb) to service_role;
grant execute on function public.stripe_checkout_attach_session(uuid, text) to service_role;
grant execute on function public.stripe_checkout_claim_webhook_event(text, text, jsonb) to service_role;
grant execute on function public.stripe_checkout_apply_session_event(text, text, text, text, text, text, text, jsonb, jsonb, integer) to service_role;
grant execute on function public.stripe_checkout_finish_webhook_event(text, text, text) to service_role;
