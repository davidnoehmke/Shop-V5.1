-- Read-only catalog projection for the standalone plant & substrate advisor.
-- core.* is not exposed through PostgREST, so the Edge Function reads this
-- service-role RPC instead of inventing product handles or prices.
create or replace function public.plant_substrate_advisor_catalog()
returns jsonb
language sql
stable
security invoker
set search_path = public, core, private, pg_temp
as $function$
  select jsonb_build_object(
    'products', coalesce((
      select jsonb_agg(item order by item->>'handle')
      from (
        select jsonb_build_object(
          'handle', c.handle,
          'title', c.canonical_title,
          'subtitle', c.subtitle,
          'intro', c.intro,
          'primary_function', c.primary_function,
          'use_cases', c.use_cases,
          'benefits', c.benefits,
          'ingredients', c.ingredients,
          'mixing_ratio', c.mixing_ratio,
          'application_steps', c.application_steps,
          'verified_at', c.verified_at,
          'product_type', p.product_type,
          'status', p.status,
          'available_quantity', coalesce((
            select sum(i.available_quantity)
            from core.product_variants v
            left join core.variant_inventory i on i.variant_id = v.id
            where v.product_id = p.id
          ), 0)
        ) as item
        from public.storefront_product_content c
        join private.storefront_product_publications pub on pub.product_gid = c.product_gid
        join core.products p on p.shopify_product_gid = c.product_gid
        where p.status = 'active'
          and c.handle is not null
          and c.handle <> ''
      ) published
    ), '[]'::jsonb),
    'cross_sells', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source_handle', src.handle,
        'recommended_handle', rec.handle,
        'relation_type', rel.relation_type,
        'label', rel.label,
        'position', rel.position
      ) order by src.handle, rel.position, rec.handle)
      from core.product_cross_sells rel
      join core.products src on src.id = rel.product_id
      join core.products rec on rec.id = rel.recommended_product_id
      join public.storefront_product_content src_content on src_content.handle = src.handle
      join public.storefront_product_content rec_content on rec_content.handle = rec.handle
      join private.storefront_product_publications src_pub on src_pub.product_gid = src_content.product_gid
      join private.storefront_product_publications rec_pub on rec_pub.product_gid = rec_content.product_gid
      where rel.active is true
        and src.status = 'active'
        and rec.status = 'active'
    ), '[]'::jsonb)
  );
$function$;

revoke all on function public.plant_substrate_advisor_catalog() from public, anon, authenticated;
grant execute on function public.plant_substrate_advisor_catalog() to service_role;
