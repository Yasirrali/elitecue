begin;

alter table public.users
  drop constraint if exists users_role_check;

update public.users
set role = 'staff'
where role = 'admin';

alter table public.users
  alter column role set default 'staff',
  add constraint users_role_check check (role in ('owner', 'staff', 'customer'));

create table if not exists public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  invited_by uuid not null references public.users(id),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz
);

create unique index if not exists staff_invitations_pending_email_idx
  on public.staff_invitations (lower(email))
  where status = 'pending';

create table if not exists public.auth_invitation_tokens (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  purpose text not null check (purpose in ('owner_bootstrap', 'staff_invitation')),
  invitation_id uuid references public.staff_invitations(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  check (
    (purpose = 'owner_bootstrap' and invitation_id is null)
    or (purpose = 'staff_invitation' and invitation_id is not null)
  )
);

create index if not exists auth_invitation_tokens_email_created_idx
  on public.auth_invitation_tokens (lower(email), created_at desc);

create or replace function public.current_app_user_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.role
  from public.users u
  where u.id = auth.uid()
    and u.is_active
  limit 1
$$;

alter table public.staff_invitations enable row level security;
alter table public.auth_invitation_tokens enable row level security;

revoke all on public.users, public.tables, public.bookings, public.booking_slots,
  public.sessions, public.payments, public.settings, public.audit_logs,
  public.staff_invitations, public.auth_invitation_tokens
from anon, authenticated;
grant all on public.staff_invitations, public.auth_invitation_tokens to service_role;

grant select on public.tables to anon, authenticated;
grant select (id, email, name, phone, role, is_active, created_at, updated_at)
  on public.users to authenticated;
grant select on public.bookings, public.booking_slots,
  public.sessions, public.payments, public.settings, public.audit_logs,
  public.staff_invitations
to authenticated;

drop policy if exists tables_public_read on public.tables;
create policy tables_public_read on public.tables
  for select to anon, authenticated
  using (is_active);

drop policy if exists users_self_or_owner_read on public.users;
create policy users_self_or_owner_read on public.users
  for select to authenticated
  using (id = auth.uid() or public.current_app_user_role() = 'owner');

drop policy if exists bookings_admin_read on public.bookings;
create policy bookings_admin_read on public.bookings
  for select to authenticated
  using (public.current_app_user_role() in ('owner', 'staff'));

drop policy if exists booking_slots_admin_read on public.booking_slots;
create policy booking_slots_admin_read on public.booking_slots
  for select to authenticated
  using (public.current_app_user_role() in ('owner', 'staff'));

drop policy if exists sessions_owner_read on public.sessions;
create policy sessions_owner_read on public.sessions
  for select to authenticated
  using (public.current_app_user_role() = 'owner');

drop policy if exists payments_owner_read on public.payments;
create policy payments_owner_read on public.payments
  for select to authenticated
  using (public.current_app_user_role() = 'owner');

drop policy if exists settings_owner_read on public.settings;
create policy settings_owner_read on public.settings
  for select to authenticated
  using (public.current_app_user_role() = 'owner');

drop policy if exists audit_logs_owner_read on public.audit_logs;
create policy audit_logs_owner_read on public.audit_logs
  for select to authenticated
  using (public.current_app_user_role() = 'owner');

drop policy if exists staff_invitations_owner_read on public.staff_invitations;
create policy staff_invitations_owner_read on public.staff_invitations
  for select to authenticated
  using (public.current_app_user_role() = 'owner');

create or replace function public.create_owner_invitation(
  p_email text,
  p_token_hash text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
begin
  if v_email = '' or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'invalid_invitation';
  end if;

  if exists (
    select 1
    from public.users u
    where u.role = 'owner'
      and lower(u.email) <> v_email
  ) then
    raise exception using errcode = 'P0001', message = 'owner_already_configured';
  end if;

  if (
    select count(*)
    from public.auth_invitation_tokens t
    where lower(t.email) = v_email
      and t.purpose = 'owner_bootstrap'
      and t.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  update public.auth_invitation_tokens
  set used_at = now()
  where lower(email) = v_email
    and purpose = 'owner_bootstrap'
    and used_at is null;

  insert into public.auth_invitation_tokens (email, purpose, token_hash, expires_at)
  values (v_email, 'owner_bootstrap', p_token_hash, now() + interval '30 minutes');
end;
$$;

create or replace function public.create_staff_invitation(
  p_email text,
  p_invited_by uuid,
  p_token_hash text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
  v_invitation_id uuid;
begin
  if not exists (
    select 1
    from public.users u
    where u.id = p_invited_by
      and u.role = 'owner'
      and u.is_active
  ) then
    raise exception using errcode = '42501', message = 'owner_required';
  end if;

  if v_email = '' or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'invalid_invitation';
  end if;

  if exists (
    select 1
    from public.users u
    where lower(u.email) = v_email
      and u.role = 'owner'
  ) then
    raise exception using errcode = 'P0001', message = 'owner_cannot_be_invited';
  end if;

  if exists (
    select 1
    from public.users u
    where lower(u.email) = v_email
      and u.role = 'staff'
      and u.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'staff_already_active';
  end if;

  if (
    select count(*)
    from public.staff_invitations i
    where i.invited_by = p_invited_by
      and i.created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  update public.staff_invitations
  set status = 'expired'
  where status = 'pending'
    and expires_at <= now();

  if exists (
    select 1
    from public.staff_invitations i
    where lower(i.email) = v_email
      and i.status = 'pending'
  ) then
    raise exception using errcode = 'P0001', message = 'invitation_already_pending';
  end if;

  insert into public.staff_invitations (email, invited_by)
  values (v_email, p_invited_by)
  returning id into v_invitation_id;

  insert into public.auth_invitation_tokens (
    email, purpose, invitation_id, token_hash, expires_at
  )
  values (
    v_email, 'staff_invitation', v_invitation_id, p_token_hash, now() + interval '7 days'
  );

  return v_invitation_id;
end;
$$;

create or replace function public.accept_admin_invitation(
  p_token_hash text,
  p_owner_email text,
  p_name text,
  p_phone text,
  p_password_hash text
)
returns table (user_id uuid, user_email text, display_name text, user_role text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token public.auth_invitation_tokens%rowtype;
  v_invitation public.staff_invitations%rowtype;
  v_user public.users%rowtype;
  v_owner_email text := lower(trim(p_owner_email));
begin
  if p_token_hash !~ '^[0-9a-f]{64}$'
    or length(trim(p_name)) < 2
    or length(p_password_hash) < 50
  then
    raise exception using errcode = '22023', message = 'invalid_invitation';
  end if;

  select *
  into v_token
  from public.auth_invitation_tokens t
  where t.token_hash = p_token_hash
    and t.used_at is null
    and t.expires_at > now()
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'invitation_invalid_or_expired';
  end if;

  if v_token.purpose = 'owner_bootstrap' then
    if v_owner_email = '' or lower(v_token.email) <> v_owner_email then
      raise exception using errcode = '42501', message = 'owner_email_mismatch';
    end if;

    if exists (
      select 1
      from public.users u
      where u.role = 'owner'
        and lower(u.email) <> v_owner_email
    ) then
      raise exception using errcode = 'P0001', message = 'owner_already_configured';
    end if;

    insert into public.users (name, email, phone, password_hash, role, is_active)
    values (trim(p_name), v_owner_email, trim(p_phone), p_password_hash, 'owner', true)
    on conflict (email) do update
      set name = excluded.name,
          phone = excluded.phone,
          password_hash = excluded.password_hash,
          role = 'owner',
          is_active = true
    returning * into v_user;
  else
    select *
    into v_invitation
    from public.staff_invitations i
    where i.id = v_token.invitation_id
      and lower(i.email) = lower(v_token.email)
      and i.status = 'pending'
      and i.expires_at > now()
    for update;

    if not found then
      raise exception using errcode = 'P0001', message = 'invitation_invalid_or_expired';
    end if;

    insert into public.users (name, email, phone, password_hash, role, is_active)
    values (trim(p_name), lower(v_token.email), trim(p_phone), p_password_hash, 'staff', true)
    on conflict (email) do update
      set name = excluded.name,
          phone = excluded.phone,
          password_hash = excluded.password_hash,
          role = 'staff',
          is_active = true
      where public.users.role <> 'owner'
    returning * into v_user;

    if not found then
      raise exception using errcode = 'P0001', message = 'owner_cannot_accept_staff_invitation';
    end if;

    update public.staff_invitations
    set status = 'accepted', accepted_at = now()
    where id = v_invitation.id;
  end if;

  update public.auth_invitation_tokens
  set used_at = now()
  where id = v_token.id;

  return query
    select v_user.id, v_user.email, v_user.name, v_user.role;
end;
$$;

create or replace function public.update_staff_access(
  p_actor_id uuid,
  p_target_id uuid,
  p_role text,
  p_is_active boolean
)
returns table (user_id uuid, user_email text, display_name text, user_role text, active boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
begin
  if not exists (
    select 1 from public.users u
    where u.id = p_actor_id and u.role = 'owner' and u.is_active
  ) then
    raise exception using errcode = '42501', message = 'owner_required';
  end if;

  if p_actor_id = p_target_id then
    raise exception using errcode = '42501', message = 'cannot_change_own_access';
  end if;

  if p_role is not null and p_role not in ('staff', 'customer') then
    raise exception using errcode = '22023', message = 'invalid_role';
  end if;

  if p_role is null and p_is_active is null then
    raise exception using errcode = '22023', message = 'no_access_change';
  end if;

  select * into v_user
  from public.users u
  where u.id = p_target_id
  for update;

  if not found or v_user.role = 'owner' then
    raise exception using errcode = 'P0001', message = 'staff_user_not_found';
  end if;

  update public.users u
  set role = coalesce(p_role, u.role),
      is_active = coalesce(p_is_active, u.is_active)
  where u.id = p_target_id
  returning * into v_user;

  if not v_user.is_active or v_user.role <> 'staff' then
    update public.auth_invitation_tokens t
    set used_at = now()
    where lower(t.email) = lower(v_user.email)
      and t.used_at is null;
  end if;

  return query
    select v_user.id, v_user.email, v_user.name, v_user.role, v_user.is_active;
end;
$$;

create or replace function public.revoke_staff_invitation(
  p_actor_id uuid,
  p_invitation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
begin
  if not exists (
    select 1 from public.users u
    where u.id = p_actor_id and u.role = 'owner' and u.is_active
  ) then
    raise exception using errcode = '42501', message = 'owner_required';
  end if;

  update public.staff_invitations
  set status = 'revoked', revoked_at = now()
  where id = p_invitation_id
    and status = 'pending'
  returning email into v_email;

  if not found then
    raise exception using errcode = 'P0001', message = 'pending_invitation_not_found';
  end if;

  update public.auth_invitation_tokens
  set used_at = now()
  where invitation_id = p_invitation_id
    and used_at is null;

  return true;
end;
$$;

create or replace function public.cancel_booking(
  p_actor_id uuid,
  p_booking_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
begin
  if not exists (
    select 1
    from public.users u
    where u.id = p_actor_id
      and u.is_active
      and u.role in ('owner', 'staff')
  ) then
    raise exception using errcode = '42501', message = 'admin_required';
  end if;

  select * into v_booking
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'booking_not_found';
  end if;

  if v_booking.booking_status = 'completed' then
    raise exception using errcode = 'P0001', message = 'completed_booking_cannot_be_cancelled';
  end if;

  update public.bookings
  set booking_status = 'cancelled'
  where id = p_booking_id;

  delete from public.booking_slots
  where booking_id = p_booking_id;

  return true;
end;
$$;

revoke all on function public.current_app_user_role() from public, anon;
grant execute on function public.current_app_user_role() to authenticated;

revoke all on function public.create_owner_invitation(text, text) from public, anon, authenticated;
revoke all on function public.create_staff_invitation(text, uuid, text) from public, anon, authenticated;
revoke all on function public.accept_admin_invitation(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.update_staff_access(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.revoke_staff_invitation(uuid, uuid) from public, anon, authenticated;
revoke all on function public.cancel_booking(uuid, uuid) from public, anon, authenticated;

grant execute on function public.create_owner_invitation(text, text) to service_role;
grant execute on function public.create_staff_invitation(text, uuid, text) to service_role;
grant execute on function public.accept_admin_invitation(text, text, text, text, text) to service_role;
grant execute on function public.update_staff_access(uuid, uuid, text, boolean) to service_role;
grant execute on function public.revoke_staff_invitation(uuid, uuid) to service_role;
grant execute on function public.cancel_booking(uuid, uuid) to service_role;

commit;
