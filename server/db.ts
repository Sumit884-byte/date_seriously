import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

// The app's tables live in their own schema so they never collide with
// anything else stored in the same Neon database.
export const SCHEMA = "date_seriously"

export type Sql = NeonQueryFunction<false, false>

const MIGRATIONS = [
  `create schema if not exists ${SCHEMA}`,
  `create table if not exists ${SCHEMA}.accounts (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    password_hash text not null,
    created_at timestamptz not null default now(),
    last_active_at timestamptz not null default now()
  )`,
  `create table if not exists ${SCHEMA}.sessions (
    token_hash text primary key,
    account_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
  )`,
  `create index if not exists sessions_account_idx on ${SCHEMA}.sessions (account_id)`,
  `create table if not exists ${SCHEMA}.profiles (
    account_id uuid primary key references ${SCHEMA}.accounts (id) on delete cascade,
    name text not null,
    age int not null check (age between 18 and 99),
    gender text not null check (gender in ('Women', 'Men', 'Non-binary')),
    city text not null default '',
    pronouns text not null default '',
    bio text not null default '',
    photo text not null default '',
    core_values text[] not null default '{}',
    socials jsonb not null default '[]',
    prompts jsonb not null default '[]',
    lat double precision,
    lng double precision,
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists ${SCHEMA}.preferences (
    account_id uuid primary key references ${SCHEMA}.accounts (id) on delete cascade,
    lens jsonb,
    priorities jsonb,
    paused boolean not null default false,
    tour_seen boolean not null default false
  )`,
  `create table if not exists ${SCHEMA}.likes (
    from_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    to_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (from_id, to_id)
  )`,
  `create index if not exists likes_to_idx on ${SCHEMA}.likes (to_id)`,
  `create table if not exists ${SCHEMA}.passes (
    from_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    to_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (from_id, to_id)
  )`,
  `create table if not exists ${SCHEMA}.messages (
    id bigint generated always as identity primary key,
    sender_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    recipient_id uuid not null references ${SCHEMA}.accounts (id) on delete cascade,
    body text not null,
    created_at timestamptz not null default now(),
    read_at timestamptz
  )`,
  `create index if not exists messages_pair_idx
    on ${SCHEMA}.messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at)`,
  `create index if not exists messages_unread_idx
    on ${SCHEMA}.messages (recipient_id) where read_at is null`,
]

export function connect(databaseUrl: string | undefined) {
  if (!databaseUrl) return null
  const sql = neon(databaseUrl)
  let ready: Promise<void> | null = null

  // Runs once per server start; retried on the next request if it failed.
  function ensureSchema() {
    ready ??= (async () => {
      for (const statement of MIGRATIONS) await sql.query(statement)
    })().catch((error) => {
      ready = null
      throw error
    })
    return ready
  }

  return { sql, ensureSchema }
}
