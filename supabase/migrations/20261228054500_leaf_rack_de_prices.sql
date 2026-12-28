-- DE market price list verified 2026-12-28: PERCENTAGE_INCREASE 15.
-- Never change base prices. Storefront independently checks live DE price before cart writes.
create or replace function public.leaf_rack_prices_v1()
returns table(handle text, variant text, price numeric)
language sql stable security definer set search_path = ''
as $rack$
 select p.handle::text, 'gid://shopify/ProductVariant/' || v.shopify_variant_id::text, round(v.price::numeric * 1.15, 2)
 from core.products p join core.product_variants v on v.product_id=p.id
 where p.status='active' and v.status='active' and v.currency='EUR'
 and v.price>0 and v.shopify_variant_id is not null
 and p.shopify_product_id::text in ('15616027263361','15616028049793','15530941743489','15530945118593','15616030835073','15616020087169','15616020808065','15616020906369','15616024019329','15616024478081','15616024871297','15616025395585','15616025854337','15616026050945','15616031195521','15616032899457','15616033620353','15616039944577','15616041025921','15616041058689','15616043581825','15616045351297','15616045646209','15616050069889','15616050561409','15616050594177','15616051052929','15616051151233','15616055148929','15616055443841','15616056361345','15616062685569')
 and (p.vendor='Barrina' or (p.vendor='ALEA GARDEN' and exists(
 select 1 from public.storefront_product_content s where s.handle=p.handle
 and s.storefront_schema#>>'{plant_profile,published}'='true')))
$rack$;
revoke all on function public.leaf_rack_prices_v1() from public;
grant execute on function public.leaf_rack_prices_v1() to anon,authenticated,service_role;
