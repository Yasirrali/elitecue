create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  phone text not null,
  password_hash text not null default '',
  role text not null default 'customer' check (role in ('admin', 'staff', 'customer')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tables (
  id uuid primary key default gen_random_uuid(),
  table_number integer not null unique check (table_number > 0),
  name text not null,
  -- Copy of settings.pricing_rules ratePerMinute x 60, refreshed by the server before pricing.
  hourly_rate numeric(10, 2) not null check (hourly_rate >= 0),
  status text not null default 'available' check (status in ('available', 'occupied', 'reserved', 'maintenance')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null unique,
  customer_id uuid not null references public.users(id),
  table_id uuid not null references public.tables(id),
  booking_date date not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  duration numeric(5, 2) not null check (duration > 0),
  total_price numeric(10, 2) not null check (total_price >= 0),
  booking_status text not null default 'confirmed' check (booking_status in ('confirmed', 'cancelled', 'completed', 'pending')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'partial', 'paid', 'refunded')),
  payment_method text not null default 'cash' check (payment_method = 'cash'),
  notes text not null default '',
  -- As typed for this booking. Older bookings have none and use the customer's own.
  customer_name text,
  customer_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists bookings_table_time_idx on public.bookings(table_id, start_time, end_time);
create index if not exists bookings_date_status_idx on public.bookings(booking_date, booking_status);

create table if not exists public.booking_slots (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  created_at timestamptz not null default now(),
  unique (table_id, slot_start),
  check (slot_end > slot_start)
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  session_reference text not null unique,
  customer_id uuid not null references public.users(id),
  table_id uuid not null references public.tables(id),
  booking_id uuid references public.bookings(id),
  start_time timestamptz not null,
  end_time timestamptz,
  paused_duration numeric(10, 2) not null default 0,
  paused_at timestamptz,
  hourly_rate numeric(10, 2) not null check (hourly_rate >= 0),
  total_duration numeric(10, 2) not null default 0,
  total_amount numeric(10, 2) not null default 0,
  session_status text not null default 'active' check (session_status in ('active', 'paused', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sessions_table_status_idx on public.sessions(table_id, session_status);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  transaction_reference text not null unique,
  customer_id uuid not null references public.users(id),
  booking_id uuid references public.bookings(id),
  session_id uuid references public.sessions(id),
  amount numeric(10, 2) not null check (amount >= 0),
  payment_method text not null check (payment_method = 'cash'),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded', 'failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_customer_created_idx on public.payments(customer_id, created_at desc);
create index if not exists payments_paid_at_status_idx on public.payments(paid_at, payment_status);

create table if not exists public.settings (
  id text primary key default 'club',
  club_name text not null default 'Elite Break',
  currency text not null default 'PKR',
  timezone text not null default 'Asia/Karachi',
  opening_hours jsonb not null default '{"open":"10:00","close":"02:00"}'::jsonb,
  pricing_rules jsonb not null default '{}'::jsonb,
  cancellation_policy text not null default 'Reservations may be cancelled up to 2 hours before play.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at before update on public.users
for each row execute function public.set_updated_at();

drop trigger if exists tables_set_updated_at on public.tables;
create trigger tables_set_updated_at before update on public.tables
for each row execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at before update on public.bookings
for each row execute function public.set_updated_at();

drop trigger if exists sessions_set_updated_at on public.sessions;
create trigger sessions_set_updated_at before update on public.sessions
for each row execute function public.set_updated_at();

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at before update on public.payments
for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at before update on public.settings
for each row execute function public.set_updated_at();

create or replace function public.create_booking(
  p_booking_reference text,
  p_table_id uuid,
  p_date date,
  p_start_time time,
  p_duration numeric,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_table public.tables%rowtype;
  v_customer_id uuid;
  v_booking_id uuid;
  v_start timestamptz;
  v_end timestamptz;
  v_segment_count integer;
  v_segment_start timestamptz;
  v_index integer;
begin
  select * into v_table
  from public.tables
  where id = p_table_id
  for update;

  if not found or not v_table.is_active or v_table.status = 'maintenance' then
    raise exception using errcode = 'P0001', message = 'table_unavailable';
  end if;

  v_start := (p_date + p_start_time) at time zone 'Asia/Karachi';
  v_end := v_start + make_interval(secs => (p_duration * 3600)::double precision);

  if exists (
    select 1
    from public.bookings b
    where b.table_id = p_table_id
      and b.booking_status in ('confirmed', 'pending')
      and b.start_time < v_end
      and b.end_time > v_start
  ) then
    raise exception using errcode = 'P0001', message = 'booking_conflict';
  end if;

  insert into public.users (name, email, phone, role)
  values (trim(p_customer_name), lower(trim(p_customer_email)), trim(p_customer_phone), 'customer')
  on conflict (email) do nothing
  returning id into v_customer_id;

  -- A known email: use that person's record, but never change it from a public form.
  if v_customer_id is null then
    select id into v_customer_id from public.users where email = lower(trim(p_customer_email));
  end if;

  insert into public.bookings (
    booking_reference, customer_id, table_id, booking_date, start_time, end_time,
    duration, total_price, booking_status, payment_status, payment_method,
    customer_name, customer_phone
  )
  values (
    p_booking_reference, v_customer_id, p_table_id, p_date, v_start, v_end,
    p_duration, v_table.hourly_rate * p_duration, 'confirmed', 'unpaid', 'cash',
    trim(p_customer_name), trim(p_customer_phone)
  )
  returning id into v_booking_id;

  v_segment_count := ceil(p_duration * 2)::integer;
  for v_index in 0..v_segment_count - 1 loop
    v_segment_start := v_start + make_interval(mins => v_index * 30);
    insert into public.booking_slots (table_id, booking_id, slot_start, slot_end)
    values (p_table_id, v_booking_id, v_segment_start, v_segment_start + interval '30 minutes');
  end loop;

  return v_booking_id;
end;
$$;

create or replace function public.start_session(
  p_session_reference text,
  p_table_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_table public.tables%rowtype;
  v_customer_id uuid;
  v_session_id uuid;
begin
  select * into v_table
  from public.tables
  where id = p_table_id
  for update;

  if not found or not v_table.is_active or v_table.status <> 'available' then
    raise exception using errcode = 'P0001', message = 'table_unavailable';
  end if;

  insert into public.users (name, email, phone, role)
  values (trim(p_customer_name), lower(trim(p_customer_email)), trim(p_customer_phone), 'customer')
  on conflict (email) do update
  set name = excluded.name, phone = excluded.phone
  returning id into v_customer_id;

  insert into public.sessions (session_reference, customer_id, table_id, start_time, hourly_rate, session_status)
  values (p_session_reference, v_customer_id, p_table_id, now(), v_table.hourly_rate, 'active')
  returning id into v_session_id;

  update public.tables set status = 'occupied' where id = p_table_id;
  return v_session_id;
end;
$$;

create or replace function public.transition_session(p_session_id uuid, p_action text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_session public.sessions%rowtype;
  v_now timestamptz := now();
  v_elapsed_minutes numeric;
begin
  select * into v_session
  from public.sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'session_not_found';
  end if;

  if p_action = 'pause' and v_session.session_status = 'active' then
    update public.sessions
    set session_status = 'paused', paused_at = v_now
    where id = p_session_id;
  elsif p_action = 'resume' and v_session.session_status = 'paused' then
    update public.sessions
    set session_status = 'active',
        paused_duration = paused_duration + greatest(0, extract(epoch from (v_now - paused_at)) / 60),
        paused_at = null
    where id = p_session_id;
  elsif p_action = 'end' and v_session.session_status in ('active', 'paused') then
    v_elapsed_minutes := greatest(
      0,
      extract(epoch from (v_now - v_session.start_time)) / 60
        - v_session.paused_duration
        - case
            when v_session.session_status = 'paused' and v_session.paused_at is not null
            then extract(epoch from (v_now - v_session.paused_at)) / 60
            else 0
          end
    );
    update public.sessions
    set session_status = 'ended',
        end_time = v_now,
        total_duration = v_elapsed_minutes,
        total_amount = ceil((v_elapsed_minutes / 60) * hourly_rate),
        paused_at = null
    where id = p_session_id;

    update public.tables t
    set status = 'available'
    where t.id = v_session.table_id
      and not exists (
        select 1 from public.sessions s
        where s.table_id = t.id
          and s.id <> p_session_id
          and s.session_status in ('active', 'paused')
      );
  else
    raise exception using errcode = 'P0001', message = 'invalid_session_transition';
  end if;

  return p_session_id;
end;
$$;

alter table public.users enable row level security;
alter table public.tables enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_slots enable row level security;
alter table public.sessions enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.users, public.tables, public.bookings, public.booking_slots,
  public.sessions, public.payments, public.settings, public.audit_logs
from anon, authenticated;

grant select, insert, update, delete on public.users, public.tables, public.bookings,
  public.booking_slots, public.sessions, public.payments, public.settings, public.audit_logs
to service_role;

revoke all on function public.create_booking(text, uuid, date, time, numeric, text, text, text) from public, anon, authenticated;
revoke all on function public.start_session(text, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.transition_session(uuid, text) from public, anon, authenticated;

grant execute on function public.create_booking(text, uuid, date, time, numeric, text, text, text) to service_role;
grant execute on function public.start_session(text, uuid, text, text, text) to service_role;
grant execute on function public.transition_session(uuid, text) to service_role;
