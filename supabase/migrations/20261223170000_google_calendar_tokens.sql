create table if not exists public.google_calendar_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token_ciphertext text not null,
  refresh_token_iv text not null,
  refresh_token_auth_tag text not null,
  updated_at timestamptz not null default now()
);

alter table public.google_calendar_tokens enable row level security;

revoke all on table public.google_calendar_tokens from anon, authenticated;
grant all on table public.google_calendar_tokens to service_role;
