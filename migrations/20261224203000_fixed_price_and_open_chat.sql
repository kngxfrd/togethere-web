-- The driver sets the price of a seat and riders do not bargain over it.
-- A rider asks for a seat, the two of them can chat straight away to get to
-- know each other and pick a meeting point, and the driver says yes or no.

drop function public.make_offer(bigint, int, numeric);
drop function public.answer_offer(bigint, text, numeric);
drop function public.post_trip(text, text, double precision, double precision, double precision, double precision, timestamptz, int, numeric, text, numeric, text);
drop function public.next_trips();
drop table public.offers;

alter table public.trips drop column trip_cost;
alter table public.trips rename column asking_price to price;

drop index public.seat_requests_live_idx;
alter table public.seat_requests drop constraint seat_requests_status_check;
alter table public.seat_requests drop column turn;
update public.seat_requests r set price = t.price from public.trips t where t.id = r.trip_id and r.status = 'negotiating';
update public.seat_requests set status = 'asked' where status = 'negotiating';
update public.seat_requests set status = 'accepted' where status = 'agreed';
alter table public.seat_requests alter column status set default 'asked';
alter table public.seat_requests add constraint seat_requests_status_check
  check (status in ('asked','accepted','declined','withdrawn'));
-- One live request per rider and trip; a declined rider may ask again.
create unique index seat_requests_live_idx on public.seat_requests (trip_id, rider_id)
  where status in ('asked','accepted');

-- The plate as it was when the trip was posted, so a driver who changes car
-- later does not send riders to the wrong one. Nobody can read this table
-- directly; trip_contacts hands the plate to accepted riders only.
create table public.trip_plates (
  trip_id bigint primary key references public.trips (id) on delete cascade,
  plate   text not null
);
alter table public.trip_plates enable row level security;
revoke all on public.trip_plates from anon, authenticated;
insert into public.trip_plates (trip_id, plate)
  select t.id, p.plate from public.trips t join public.profiles p on p.id = t.driver_id where p.plate is not null;

-- Chat opens with the request. It stays readable afterwards, but nobody can
-- keep writing to someone who has said no.
create or replace function private.my_chat_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$
    select r.id from public.seat_requests r
      where r.status in ('asked','accepted') and r.id in (select private.my_request_ids())
  $$;
drop policy "messages_select_party" on public.messages;
create policy "messages_select_party" on public.messages for select to authenticated
  using (request_id in (select private.my_request_ids()));

-- Takes the seats. The caller must hold the trip row lock, so two riders can
-- never both get the last seat.
drop function private.agree(bigint);
create function private.take_seats(p_request bigint) returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare r public.seat_requests; t public.trips;
  begin
    select * into r from public.seat_requests where id = p_request;
    select * into t from public.trips where id = r.trip_id;
    if t.seats_total - t.seats_taken < r.seats then
      raise exception 'Not enough seats left on this trip.';
    end if;
    update public.trips set seats_taken = seats_taken + r.seats where id = t.id;
    update public.seat_requests set status = 'accepted' where id = r.id;
    insert into public.boarding_codes (request_id, rider_id, code)
      values (r.id, r.rider_id, lpad(floor(random() * 10000)::int::text, 4, '0'));
  end $$;
revoke execute on function private.take_seats(bigint) from public;

create function public.post_trip(
  p_origin text, p_destination text,
  p_origin_lat double precision, p_origin_lng double precision,
  p_dest_lat double precision, p_dest_lng double precision,
  p_departs_at timestamptz, p_seats int, p_price numeric, p_currency text, p_note text default null
) returns bigint language plpgsql security definer set search_path = '' as $$
  declare p public.profiles := private.my_profile(); v_id bigint;
  begin
    if coalesce(btrim(p.car), '') = '' or coalesce(btrim(p.plate), '') = '' then
      raise exception 'Add your car and number plate before posting a trip.';
    end if;
    if p_departs_at < now() + interval '10 minutes' then
      raise exception 'Pick a departure time at least 10 minutes from now.';
    end if;
    if p_departs_at > now() + interval '60 days' then
      raise exception 'Trips can be posted up to 60 days ahead.';
    end if;
    insert into public.trips (driver_id, driver_name, car, origin, destination, origin_lat, origin_lng,
        dest_lat, dest_lng, departs_at, seats_total, currency, price, note)
      values (p.id, p.full_name, p.car, btrim(p_origin), btrim(p_destination), p_origin_lat, p_origin_lng,
        p_dest_lat, p_dest_lng, p_departs_at, p_seats, p_currency, p_price, nullif(btrim(p_note), ''))
      returning id into v_id;
    insert into public.trip_plates (trip_id, plate) values (v_id, p.plate);
    return v_id;
  end $$;

-- The price is copied from the trip here, so a rider cannot name their own.
create function public.request_seat(p_trip bigint, p_seats int, p_message text default null)
  returns bigint language plpgsql security definer set search_path = '' as $$
  declare p public.profiles := private.my_profile(); t public.trips; v_id bigint;
  begin
    select * into t from public.trips where id = p_trip for update;
    if not found then raise exception 'That trip is no longer available.'; end if;
    if t.driver_id = p.id then raise exception 'This is your own trip.'; end if;
    if t.status <> 'open' or t.departs_at <= now() then
      raise exception 'That trip is no longer taking riders.';
    end if;
    if t.seats_total - t.seats_taken < p_seats then
      raise exception 'Not enough seats left on this trip.';
    end if;
    if exists (select 1 from public.seat_requests where trip_id = t.id and rider_id = p.id
               and status in ('asked','accepted')) then
      raise exception 'You have already asked for a seat on this trip.';
    end if;
    insert into public.seat_requests (trip_id, rider_id, rider_name, seats, price)
      values (t.id, p.id, p.full_name, p_seats, t.price) returning id into v_id;
    if nullif(btrim(p_message), '') is not null then
      insert into public.messages (request_id, sender_id, body) values (v_id, p.id, btrim(p_message));
    end if;
    return v_id;
  end $$;

-- Only the driver of the trip can answer.
create function public.answer_request(p_request bigint, p_accept boolean) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request and tr.driver_id = v_uid for update of tr;
    if not found then raise exception 'That request was not found.'; end if;
    select * into r from public.seat_requests where id = p_request;
    if r.status <> 'asked' then raise exception 'This request is already closed.'; end if;
    if p_accept then
      if t.status <> 'open' or t.departs_at <= now() then
        raise exception 'That trip is no longer taking riders.';
      end if;
      perform private.take_seats(r.id);
    else
      update public.seat_requests set status = 'declined' where id = r.id;
    end if;
  end $$;

-- A rider takes back a request, or gives up a seat before the car leaves.
create or replace function public.leave_trip(p_request bigint) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request and sr.rider_id = v_uid for update of tr;
    if not found then raise exception 'That seat was not found.'; end if;
    select * into r from public.seat_requests where id = p_request;
    if r.status not in ('asked','accepted') or t.status <> 'open' or r.boarded_at is not null then
      raise exception 'This seat can no longer be given up.';
    end if;
    update public.seat_requests set status = 'withdrawn' where id = r.id;
    if r.status = 'accepted' then
      update public.trips set seats_taken = seats_taken - r.seats where id = t.id;
      delete from public.boarding_codes where request_id = r.id;
    end if;
  end $$;

create or replace function public.board_rider(p_request bigint, p_code text) returns boolean
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips; c public.boarding_codes;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request and tr.driver_id = v_uid for update of tr;
    if not found then raise exception 'That rider was not found.'; end if;
    select * into r from public.seat_requests where id = p_request;
    if r.status <> 'accepted' or t.status not in ('open','departed') then
      raise exception 'This rider cannot board now.';
    end if;
    if r.boarded_at is not null then return true; end if;
    select * into c from public.boarding_codes where request_id = r.id for update;
    if c.code = btrim(p_code) then
      update public.seat_requests set boarded_at = now() where id = r.id;
      return true;
    end if;
    update public.boarding_codes
      set attempts = case when c.attempts >= 4 then 0 else c.attempts + 1 end,
          code = case when c.attempts >= 4 then lpad(floor(random() * 10000)::int::text, 4, '0') else c.code end
      where request_id = r.id;
    return false;
  end $$;

-- to: 'departed', 'completed' or 'cancelled'. Requests still waiting are closed
-- when the car leaves or the trip is cancelled.
create or replace function public.move_trip(p_trip bigint, p_to text) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); t public.trips;
  begin
    select * into t from public.trips where id = p_trip and driver_id = v_uid for update;
    if not found then raise exception 'That trip was not found.'; end if;
    if not ((t.status = 'open' and p_to in ('departed','cancelled'))
         or (t.status = 'departed' and p_to = 'completed')) then
      raise exception 'The trip cannot change that way.';
    end if;
    if p_to = 'departed' and not exists (select 1 from public.seat_requests
        where trip_id = t.id and boarded_at is not null) then
      raise exception 'Check in at least one rider before you set off.';
    end if;
    update public.trips set status = p_to where id = t.id;
    update public.seat_requests set status = 'declined' where trip_id = t.id and status = 'asked';
  end $$;

-- Phone numbers and the plate, only once the driver has said yes.
create or replace function public.trip_contacts(p_request bigint)
  returns table (full_name text, phone text, car text, plate text)
  language sql stable security definer set search_path = '' as $$
    select p.full_name, p.phone,
           case when p.id = t.driver_id then t.car end,
           case when p.id = t.driver_id then tp.plate end
    from public.seat_requests r
      join public.trips t on t.id = r.trip_id
      left join public.trip_plates tp on tp.trip_id = t.id
      join public.profiles p on p.id = case when r.rider_id = (select auth.uid()) then t.driver_id else r.rider_id end
    where r.id = p_request and r.status = 'accepted' and t.status in ('open','departed')
      and (select auth.uid()) in (r.rider_id, t.driver_id)
  $$;

-- What anyone may see before joining. No names, numbers, plates or notes.
create function public.next_trips()
  returns table (origin text, destination text, departs_at timestamptz, car text, currency text, price numeric, seats_free int)
  language sql stable security definer set search_path = '' as $$
    select t.origin, t.destination, t.departs_at, t.car, t.currency, t.price, t.seats_total - t.seats_taken
    from public.trips t
    where t.status = 'open' and t.departs_at > now() and t.seats_taken < t.seats_total
    order by t.departs_at limit 6
  $$;
revoke execute on function public.next_trips() from public;
grant execute on function public.next_trips() to anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'post_trip(text,text,double precision,double precision,double precision,double precision,timestamptz,int,numeric,text,text)',
    'request_seat(bigint,int,text)', 'answer_request(bigint,boolean)', 'leave_trip(bigint)',
    'board_rider(bigint,text)', 'move_trip(bigint,text)', 'trip_contacts(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
