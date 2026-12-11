-- Inderaloka Digital State 4.3 — private per-account cloud snapshot.
-- Apply this entire script in Supabase Dashboard > SQL Editor.
-- Each authenticated Supabase user owns one national-state snapshot.
-- The browser may READ only its own row. Writes must use the revision-checked RPC.

create table if not exists public.inderaloka_state_snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  updated_by uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null
);

alter table public.inderaloka_state_snapshots enable row level security;

revoke all on table public.inderaloka_state_snapshots from anon, authenticated;
grant select on table public.inderaloka_state_snapshots to authenticated;

drop policy if exists "Users can read their own Inderaloka state" on public.inderaloka_state_snapshots;
create policy "Users can read their own Inderaloka state"
on public.inderaloka_state_snapshots
for select
to authenticated
using ((select auth.uid()) = owner_id);

create or replace function public.save_inderaloka_state(
  p_payload jsonb,
  p_expected_revision bigint,
  p_client_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_row public.inderaloka_state_snapshots%rowtype;
begin
  if v_owner is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object' then
    raise exception 'State payload must be a JSON object.' using errcode = '22023';
  end if;

  if pg_catalog.octet_length(p_payload::text) > 7000000 then
    raise exception 'State payload exceeds the 7 MB limit.' using errcode = '22001';
  end if;

  if p_expected_revision is null or p_expected_revision < 0 or p_client_id is null then
    raise exception 'Invalid revision or client identifier.' using errcode = '22023';
  end if;

  -- Serialise first-time creation and writes for this user to prevent duplicate-row races.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text, 0));

  select * into v_row
  from public.inderaloka_state_snapshots
  where owner_id = v_owner
  for update;

  if not found then
    if p_expected_revision <> 0 then
      return pg_catalog.jsonb_build_object('status', 'missing', 'revision', 0);
    end if;

    insert into public.inderaloka_state_snapshots (
      owner_id, payload, revision, updated_at, updated_by, client_id
    ) values (
      v_owner, p_payload, 1, pg_catalog.now(), v_owner, p_client_id
    ) returning * into v_row;
  else
    if v_row.revision <> p_expected_revision then
      return pg_catalog.jsonb_build_object(
        'status', 'conflict',
        'revision', v_row.revision,
        'updated_at', v_row.updated_at,
        'client_id', v_row.client_id,
        'payload', v_row.payload
      );
    end if;

    update public.inderaloka_state_snapshots
    set payload = p_payload,
        revision = public.inderaloka_state_snapshots.revision + 1,
        updated_at = pg_catalog.now(),
        updated_by = v_owner,
        client_id = p_client_id
    where owner_id = v_owner
    returning * into v_row;
  end if;

  return pg_catalog.jsonb_build_object(
    'status', 'saved',
    'revision', v_row.revision,
    'updated_at', v_row.updated_at,
    'client_id', v_row.client_id
  );
end;
$$;

revoke all on function public.save_inderaloka_state(jsonb, bigint, uuid) from public, anon;
grant execute on function public.save_inderaloka_state(jsonb, bigint, uuid) to authenticated;
