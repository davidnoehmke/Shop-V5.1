-- Plant vision analysis (Pflanzenanalyse) results for the standalone storefront camera widget.
-- Anonymous session token only (random client value, no PII). Images are never stored.
-- Access model: only the Edge Function plant-vision-analyzer (service role) reads/writes.
-- Browser roles get no privileges and no RLS policies, so analyses stay private to the
-- session that created them (read-by-id + session_token happens inside the Edge Function).
create table if not exists public.plant_vision_analyses (
  id uuid primary key default gen_random_uuid(),
  session_token text not null check (char_length(session_token) between 16 and 128),
  locale text not null default 'de' check (locale in ('de', 'en')),
  plant_common_name text,
  plant_botanical_name text,
  species_confidence numeric(4,3) check (species_confidence is null or (species_confidence >= 0 and species_confidence <= 1)),
  health_status text check (health_status in ('healthy', 'attention', 'critical', 'uncertain')),
  issues jsonb not null default '[]'::jsonb check (jsonb_typeof(issues) = 'array'),
  summary text not null,
  recommended_links jsonb not null default '[]'::jsonb check (jsonb_typeof(recommended_links) = 'array'),
  model_used text not null,
  analysis_mode text not null default 'openai_vision' check (analysis_mode in ('openai_vision', 'fallback')),
  created_at timestamptz not null default now()
);

comment on table public.plant_vision_analyses is
  'Structured plant photo analyses from the storefront camera widget. Service-role only; scoped to anonymous session_token.';

create index if not exists plant_vision_analyses_session_created_idx
  on public.plant_vision_analyses (session_token, created_at desc);

alter table public.plant_vision_analyses enable row level security;

revoke all on table public.plant_vision_analyses from public, anon, authenticated;
grant select, insert on table public.plant_vision_analyses to service_role;
