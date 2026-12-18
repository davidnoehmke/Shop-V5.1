-- Release candidate; apply as a reviewed migration before deploying dependent code.
-- No initial records: decisions need verified evidence in an internal source registry.
begin;
create table if not exists public.supplier_product_approvals (
 product_gid text primary key check (product_gid ~ '^gid://shopify/Product/[0-9]+$'),
 supplier_name text not null,
 status text not null check(status in ('approved','trial','pending','restricted','revoked')),
 valid_from timestamptz not null,
 valid_until timestamptz,
 recommendation_allowed boolean not null default false,
 image_allowed boolean not null default false,
 approved_image_url text,
 source_id text references public.supplier_source_registry(source_id),
 reviewed_at timestamptz not null default now(),
 check(valid_until is null or valid_until > valid_from),
 check(status <> 'trial' or valid_until is not null),
 check(not recommendation_allowed or (status in ('approved','trial') and source_id is not null)),
 check(not image_allowed or (source_id is not null and approved_image_url is not null and approved_image_url like 'https://%'))
);
alter table public.supplier_product_approvals enable row level security;
revoke all on public.supplier_product_approvals from public, anon, authenticated;
grant select,insert,update on public.supplier_product_approvals to service_role;
comment on table public.supplier_product_approvals is 'Internal supplier decisions, independent of publication. No public access; product projection only.';
commit;
