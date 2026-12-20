-- namewire web app. Idempotent: run it again after any change (`pnpm --filter @rishicds/namewire-web db:push`).
-- Users and sessions live in the neon_auth schema (Neon Managed Auth); user_id here is neon_auth's user id.

-- Linked accounts: one per user and plugin (cloudflare, porkbun, vercel…).
-- `secret` is AES-256-GCM ciphertext under a key derived per user; it never leaves the server.
create table if not exists connections (
  user_id    text        not null,
  plugin_id  text        not null,
  secret     text        not null,
  created_at timestamptz not null default now(),
  primary key (user_id, plugin_id)
);

-- The kit's Store, per user: approved-or-not plans, managed records (the lockfile), snapshots for undo.
create table if not exists plans (
  user_id    text        not null,
  id         text        not null,
  body       jsonb       not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists locks (
  user_id text  not null,
  domain  text  not null,
  body    jsonb not null,
  primary key (user_id, domain)
);

create table if not exists snapshots (
  user_id  text        not null,
  id       text        not null,
  zone     text        not null,
  body     jsonb       not null,
  taken_at timestamptz not null,
  primary key (user_id, id)
);
create index if not exists snapshots_zone on snapshots (user_id, zone, taken_at desc);

-- Anonymous tally of finished connects from the CLI, MCP server and web app. No user, no domain.
create table if not exists connect_counts (
  via text   primary key,
  n   bigint not null default 0
);
