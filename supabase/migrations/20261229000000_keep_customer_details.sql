-- Booking with an email that is already known no longer replaces the name and
-- phone saved for it. Each booking keeps the name and phone typed for it.
-- Safe to run more than once. No existing row is changed.
begin;

alter table public.bookings
  add column if not exists customer_name text,
  add column if not exists customer_phone text;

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

revoke all on function public.create_booking(text, uuid, date, time, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.create_booking(text, uuid, date, time, numeric, text, text, text) to service_role;

notify pgrst, 'reload schema';

commit;
