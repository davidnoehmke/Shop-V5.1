-- Public, read-only Nature Explorer projections for on-demand storefront loading.
-- Anonymous clients already read the published snapshot; these functions return
-- a lightweight index and one scenario bundle without exposing draft rows.
create or replace function public.nature_learning_index()
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with latest as (
    select release_id, schema_version, published_at, content_sha256, snapshot
    from public.nature_learning_public_releases
    order by published_at desc
    limit 1
  )
  select jsonb_build_object(
    'release_id', latest.release_id,
    'schema_version', latest.schema_version,
    'published_at', latest.published_at,
    'content_sha256', latest.content_sha256,
    'levels', latest.snapshot -> 'levels',
    'biomes', latest.snapshot -> 'biomes',
    'pathways', latest.snapshot -> 'pathways',
    'counts', jsonb_build_object(
      'plants', jsonb_array_length(latest.snapshot -> 'plants'),
      'lessons', jsonb_array_length(latest.snapshot -> 'lessons'),
      'scenarios', jsonb_array_length(latest.snapshot -> 'scenarios'),
      'sources', jsonb_array_length(latest.snapshot -> 'sources'),
      'glossary', jsonb_array_length(latest.snapshot -> 'glossary')
    ),
    'plants', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', plant ->> 'id',
        'scientific_name', plant ->> 'scientific_name',
        'common_name', plant -> 'common_name',
        'family', plant ->> 'family',
        'biome', plant ->> 'biome',
        'summary', plant -> 'summary'
      ) order by ordinality), '[]'::jsonb)
      from jsonb_array_elements(latest.snapshot -> 'plants') with ordinality as item(plant, ordinality)
    ),
    'lessons', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', lesson ->> 'id',
        'title', lesson -> 'title',
        'summary', lesson -> 'summary',
        'estimated_minutes', lesson -> 'estimated_minutes'
      ) order by ordinality), '[]'::jsonb)
      from jsonb_array_elements(latest.snapshot -> 'lessons') with ordinality as item(lesson, ordinality)
    ),
    'scenarios', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', scenario ->> 'id',
        'title', scenario -> 'title',
        'summary', scenario -> 'summary',
        'visual', scenario ->> 'visual',
        'model_kind', scenario ->> 'model_kind'
      ) order by ordinality), '[]'::jsonb)
      from jsonb_array_elements(latest.snapshot -> 'scenarios') with ordinality as item(scenario, ordinality)
    )
  )
  from latest;
$$;

create or replace function public.nature_learning_scenario_detail(scenario_id text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  latest public.nature_learning_public_releases%rowtype;
  scenario jsonb;
  plant_ids text[];
  source_ids text[];
  related_plants jsonb;
  related_lessons jsonb;
  related_sources jsonb;
  zones jsonb;
  timeline jsonb;
begin
  if scenario_id is null or scenario_id !~ '^[a-z0-9][a-z0-9-]{0,100}$' then
    raise exception 'A published scenario id is required';
  end if;

  select * into latest
  from public.nature_learning_public_releases
  order by published_at desc
  limit 1;
  if not found then
    return null;
  end if;

  select item into scenario
  from jsonb_array_elements(latest.snapshot -> 'scenarios') as item
  where item ->> 'id' = scenario_id;
  if scenario is null then
    return null;
  end if;

  select coalesce(array_agg(distinct plant_id), '{}'::text[])
    into plant_ids
  from jsonb_array_elements(coalesce(scenario -> 'variants', '[]'::jsonb)) as variant,
       jsonb_array_elements_text(coalesce(variant -> 'plant_ids', '[]'::jsonb)) as plant_id;

  select coalesce(array_agg(distinct source_id), '{}'::text[])
    into source_ids
  from (
    select jsonb_array_elements_text(coalesce(scenario -> 'source_ids', '[]'::jsonb)) as source_id
    union
    select jsonb_array_elements_text(coalesce(change -> 'source_ids', '[]'::jsonb))
    from jsonb_array_elements(coalesce(scenario -> 'variants', '[]'::jsonb)) as variant,
         jsonb_array_elements(coalesce(variant -> 'changes', '[]'::jsonb)) as change
  ) as collected;

  select coalesce(jsonb_agg(plant order by plant ->> 'id'), '[]'::jsonb)
    into related_plants
  from jsonb_array_elements(latest.snapshot -> 'plants') as plant
  where plant ->> 'id' = any(plant_ids);

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', lesson ->> 'id',
      'title', lesson -> 'title',
      'summary', lesson -> 'summary',
      'plant_ids', lesson -> 'plant_ids',
      'source_ids', lesson -> 'source_ids'
    ) order by lesson ->> 'id'), '[]'::jsonb)
    into related_lessons
  from jsonb_array_elements(latest.snapshot -> 'lessons') as lesson
  where exists (
    select 1
    from jsonb_array_elements_text(coalesce(lesson -> 'plant_ids', '[]'::jsonb)) as lesson_plant
    where lesson_plant = any(plant_ids)
  )
  or exists (
    select 1
    from jsonb_array_elements(latest.snapshot -> 'pathways') as pathway
    where pathway -> 'scenario_ids' ? scenario_id
      and pathway -> 'lesson_ids' ? (lesson ->> 'id')
  );

  select coalesce(jsonb_agg(source order by source ->> 'id'), '[]'::jsonb)
    into related_sources
  from jsonb_array_elements(latest.snapshot -> 'sources') as source
  where source ->> 'id' = any(source_ids)
     or exists (
       select 1
       from jsonb_array_elements(related_plants) as plant,
            jsonb_array_elements_text(coalesce(plant -> 'source_ids', '[]'::jsonb)) as plant_source
       where plant_source = source ->> 'id'
     )
     or exists (
       select 1
       from jsonb_array_elements(related_lessons) as lesson,
            jsonb_array_elements_text(coalesce(lesson -> 'source_ids', '[]'::jsonb)) as lesson_source
       where lesson_source = source ->> 'id'
     );

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', variant ->> 'id',
      'label', variant -> 'label',
      'zone', variant -> 'zone',
      'timeline_label', variant -> 'timeline_label',
      'evidence_kind', variant ->> 'evidence_kind'
    ) order by ordinality), '[]'::jsonb)
    into zones
  from jsonb_array_elements(coalesce(scenario -> 'variants', '[]'::jsonb)) with ordinality as item(variant, ordinality);

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', variant ->> 'id',
      'timeline_label', variant -> 'timeline_label',
      'description', variant -> 'description',
      'changes', variant -> 'changes'
    ) order by ordinality), '[]'::jsonb)
    into timeline
  from jsonb_array_elements(coalesce(scenario -> 'variants', '[]'::jsonb)) with ordinality as item(variant, ordinality);

  return jsonb_build_object(
    'release_id', latest.release_id,
    'published_at', latest.published_at,
    'scenario', scenario,
    'plants', related_plants,
    'lessons', related_lessons,
    'sources', related_sources,
    'soil_profile', (
      select coalesce(jsonb_agg(change), '[]'::jsonb)
      from jsonb_array_elements(coalesce(scenario -> 'variants', '[]'::jsonb)) as variant,
           jsonb_array_elements(coalesce(variant -> 'changes', '[]'::jsonb)) as change
      where scenario_id like 'soil-%'
         or scenario ->> 'visual' = 'soil-web'
         or coalesce(change ->> 'label', '') ~* 'soil|boden|pore|substrat'
    ),
    'historical_context', case
      when scenario_id like 'historical-%' then jsonb_build_object(
        'timeline', timeline,
        'zones', zones,
        'assumptions', scenario -> 'assumptions',
        'limits', scenario -> 'limits'
      )
      else jsonb_build_object('zones', zones)
    end
  );
end;
$$;

revoke all on function public.nature_learning_index() from public, anon, authenticated, service_role;
revoke all on function public.nature_learning_scenario_detail(text) from public, anon, authenticated, service_role;
grant execute on function public.nature_learning_index() to anon, authenticated, service_role;
grant execute on function public.nature_learning_scenario_detail(text) to anon, authenticated, service_role;
