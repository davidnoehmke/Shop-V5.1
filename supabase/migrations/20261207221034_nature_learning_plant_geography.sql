-- Private authoring registry for map presentation, separate from immutable learning releases.
create table public.nature_learning_plant_geography (
  release_id text primary key references public.nature_learning_releases(release_id),
  source_content_sha256 text not null check (source_content_sha256 ~ '^[a-f0-9]{64}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload->>'kind' = 'representative-region' and jsonb_typeof(payload->'regions') = 'array'),
  created_at timestamptz not null default now()
);
alter table public.nature_learning_plant_geography enable row level security;
revoke all on public.nature_learning_plant_geography from public, anon, authenticated, service_role;
grant select, insert on public.nature_learning_plant_geography to service_role;
comment on table public.nature_learning_plant_geography is 'Version-bound, editorial illustrative region coordinates; never exact species occurrence or Google content. No public API access.';
