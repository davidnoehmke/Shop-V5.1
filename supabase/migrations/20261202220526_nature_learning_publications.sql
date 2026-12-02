-- Curated Nature Explorer learning content. Existing ecosystem data is untouched.
-- Author in drafts, publish a validated immutable snapshot, project that snapshot
-- into the native Shopify theme. No learner accounts or tracking are introduced.
create table public.nature_learning_releases (
  release_id text primary key check (release_id ~ '^[a-z0-9][a-z0-9-]{2,100}$'),
  schema_version integer not null default 1 check (schema_version = 1),
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object'),
  snapshot jsonb,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (status = 'draft' or (jsonb_typeof(snapshot) is not distinct from 'object' and content_sha256 is not null and published_at is not null))
);

create table public.nature_learning_sources (
  release_id text not null references public.nature_learning_releases(release_id),
  source_id text not null check (source_id ~ '^[a-z0-9][a-z0-9-]*$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (release_id, source_id),
  check (payload ->> 'id' is not distinct from source_id),
  check (coalesce(payload ->> 'url', '') ~ '^https://[^[:space:]]+$')
);

create table public.nature_learning_items (
  release_id text not null references public.nature_learning_releases(release_id),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  kind text not null check (kind in ('plant', 'lesson', 'scenario', 'pathway', 'glossary')),
  sort_order integer not null default 0 check (sort_order >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (release_id, slug),
  check (payload ->> 'id' is not distinct from slug)
);
create index nature_learning_items_kind_order on public.nature_learning_items (release_id, kind, sort_order, slug);

alter table public.nature_learning_releases enable row level security;
alter table public.nature_learning_sources enable row level security;
alter table public.nature_learning_items enable row level security;

revoke all on public.nature_learning_releases, public.nature_learning_sources, public.nature_learning_items from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.nature_learning_releases, public.nature_learning_sources, public.nature_learning_items to service_role;
grant select on public.nature_learning_releases to anon, authenticated;
create policy nature_learning_published_read on public.nature_learning_releases
  for select to anon, authenticated using (status = 'published');

create view public.nature_learning_public_releases with (security_invoker = true) as
  select release_id, schema_version, published_at, content_sha256, snapshot
  from public.nature_learning_releases where status = 'published';
revoke all on public.nature_learning_public_releases from public, anon, authenticated, service_role;
grant select on public.nature_learning_public_releases to anon, authenticated, service_role;

-- Once published, only visibility may change (published <-> retired).
create function public.guard_nature_learning_release() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
declare expected_snapshot jsonb;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Nature learning releases must be created as drafts'; end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'draft' and new.status <> 'draft' then
    if new.status <> 'published' or new.metadata is distinct from old.metadata
       or new.release_id <> old.release_id or new.schema_version <> old.schema_version
       or new.published_at is null then
      raise exception 'Publish a prepared draft through the validated publication function';
    end if;
    expected_snapshot := public.build_nature_learning_snapshot(old.release_id, new.published_at);
    if new.snapshot is distinct from expected_snapshot or new.content_sha256 is distinct from
       encode(sha256(convert_to(expected_snapshot::text, 'UTF8')), 'hex') then
      raise exception 'Publication snapshot must match the validated source content';
    end if;
  end if;
  if old.status in ('published', 'retired') then
    if tg_op = 'DELETE' then
      raise exception 'Published Nature learning releases cannot be deleted; retire the release instead';
    end if;
    if new.status = 'draft' or new.release_id <> old.release_id
       or new.schema_version <> old.schema_version or new.metadata is distinct from old.metadata
       or new.snapshot is distinct from old.snapshot or new.content_sha256 is distinct from old.content_sha256
       or new.published_at is distinct from old.published_at or new.created_at <> old.created_at then
      raise exception 'Published Nature learning snapshots are immutable; create a new release';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.guard_nature_learning_release() from public, anon, authenticated, service_role;
create trigger nature_learning_release_immutable before insert or update or delete on public.nature_learning_releases
  for each row execute function public.guard_nature_learning_release();

create function public.guard_nature_learning_content() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
declare release_status text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    select status into release_status from public.nature_learning_releases where release_id = old.release_id for share;
    if release_status is distinct from 'draft' then raise exception 'Only draft Nature learning content can be changed'; end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    select status into release_status from public.nature_learning_releases where release_id = new.release_id for share;
    if release_status is distinct from 'draft' then raise exception 'Only draft Nature learning content can be changed'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.guard_nature_learning_content() from public, anon, authenticated, service_role;
create trigger nature_learning_sources_draft_only before insert or update or delete on public.nature_learning_sources
  for each row execute function public.guard_nature_learning_content();
create trigger nature_learning_items_draft_only before insert or update or delete on public.nature_learning_items
  for each row execute function public.guard_nature_learning_content();

create function public.build_nature_learning_snapshot(target_release text, publication_time timestamptz) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  release_row public.nature_learning_releases%rowtype;
  item record;
  level_value jsonb;
  source_value jsonb;
  pack jsonb;
begin
  select * into release_row from public.nature_learning_releases where release_id = target_release for update;
  if not found or release_row.status <> 'draft' then raise exception 'An existing draft release is required'; end if;
  if jsonb_typeof(release_row.metadata -> 'levels') is distinct from 'array'
     or jsonb_typeof(release_row.metadata -> 'biomes') is distinct from 'array' then
    raise exception 'Release metadata must define learning levels and biomes';
  end if;
  if (select count(distinct lower(payload ->> 'scientific_name')) from public.nature_learning_items
      where release_id = target_release and kind = 'plant' and length(trim(payload ->> 'scientific_name')) > 3) < 50 then
    raise exception 'Publication requires at least 50 distinct identified plant species';
  end if;
  if (select count(*) from public.nature_learning_items where release_id = target_release and kind = 'scenario') < 2 then
    raise exception 'Publication requires at least two sourced scenarios';
  end if;
  for item in select * from public.nature_learning_items where release_id = target_release loop
    if item.kind in ('plant', 'lesson') then
      if jsonb_typeof(item.payload -> 'levels') is distinct from 'array' then raise exception 'Missing learning levels: %', item.slug; end if;
      if jsonb_array_length(item.payload -> 'levels') <> 4 or
         (select array_agg(v ->> 'id' order by v ->> 'id') from jsonb_array_elements(item.payload -> 'levels') v)
         is distinct from array['deepen', 'discover', 'research', 'understand'] then
        raise exception 'Exactly four distinct learning levels are required: %', item.slug;
      end if;
      for level_value in select * from jsonb_array_elements(item.payload -> 'levels') loop
        if length(trim(coalesce(level_value #>> '{text,de}', ''))) < 20
           or length(trim(coalesce(level_value #>> '{text,en}', ''))) < 20
           or jsonb_typeof(level_value -> 'source_ids') is distinct from 'array' then
          raise exception 'Incomplete bilingual or sourced learning level: %', item.slug;
        end if;
        if jsonb_array_length(level_value -> 'source_ids') = 0 then raise exception 'Unsourced learning level: %', item.slug; end if;
      end loop;
    end if;
    if item.kind <> 'pathway' then
      if jsonb_typeof(item.payload -> 'source_ids') is distinct from 'array' then raise exception 'Missing item sources: %', item.slug; end if;
      if jsonb_array_length(item.payload -> 'source_ids') = 0 then raise exception 'Missing item sources: %', item.slug; end if;
    end if;
    for source_value in select * from jsonb_path_query(item.payload, '$.**.source_ids[*]') loop
      if jsonb_typeof(source_value) <> 'string' or not exists (
        select 1 from public.nature_learning_sources where release_id = target_release and source_id = source_value #>> '{}'
      ) then raise exception 'Unresolved source reference in %: %', item.slug, source_value; end if;
    end loop;
    if item.kind = 'scenario' and item.payload ->> 'model_kind' is distinct from 'qualitative-teaching-scenario' then
      raise exception 'Scenarios must explicitly identify their qualitative teaching model: %', item.slug;
    end if;
  end loop;
  pack := release_row.metadata || jsonb_build_object(
    'schema_version', release_row.schema_version, 'release_id', target_release, 'published_at', publication_time,
    'sources', (select coalesce(jsonb_agg(payload order by source_id), '[]'::jsonb) from public.nature_learning_sources where release_id = target_release),
    'plants', (select coalesce(jsonb_agg(payload order by sort_order, slug), '[]'::jsonb) from public.nature_learning_items where release_id = target_release and kind = 'plant'),
    'lessons', (select coalesce(jsonb_agg(payload order by sort_order, slug), '[]'::jsonb) from public.nature_learning_items where release_id = target_release and kind = 'lesson'),
    'scenarios', (select coalesce(jsonb_agg(payload order by sort_order, slug), '[]'::jsonb) from public.nature_learning_items where release_id = target_release and kind = 'scenario'),
    'pathways', (select coalesce(jsonb_agg(payload order by sort_order, slug), '[]'::jsonb) from public.nature_learning_items where release_id = target_release and kind = 'pathway'),
    'glossary', (select coalesce(jsonb_agg(payload order by sort_order, slug), '[]'::jsonb) from public.nature_learning_items where release_id = target_release and kind = 'glossary')
  );
  return pack;
end;
$$;
revoke all on function public.build_nature_learning_snapshot(text,timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.build_nature_learning_snapshot(text,timestamptz) to service_role;

create function public.publish_nature_learning_release(target_release text) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  publication_time timestamptz := clock_timestamp();
  pack jsonb;
  hash_value text;
begin
  pack := public.build_nature_learning_snapshot(target_release, publication_time);
  hash_value := encode(sha256(convert_to(pack::text, 'UTF8')), 'hex');
  update public.nature_learning_releases set status = 'published', published_at = publication_time,
    snapshot = pack, content_sha256 = hash_value where release_id = target_release;
  return jsonb_build_object('release_id', target_release, 'content_sha256', hash_value,
    'plants', jsonb_array_length(pack -> 'plants'), 'lessons', jsonb_array_length(pack -> 'lessons'),
    'scenarios', jsonb_array_length(pack -> 'scenarios'), 'sources', jsonb_array_length(pack -> 'sources'));
end;
$$;
revoke all on function public.publish_nature_learning_release(text) from public, anon, authenticated, service_role;
grant execute on function public.publish_nature_learning_release(text) to service_role;
