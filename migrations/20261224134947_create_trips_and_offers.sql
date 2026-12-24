-- Togethere: car owners post trips, commuters make offers, both sides agree a
-- price per seat, then the trip runs.
--
-- Reads go through row level security. Every change to a trip, an offer or a
-- seat goes through a function below, because each one has to check whose turn
-- it is and take seats in a single transaction.

create schema private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id         text primary key default auth.uid(),
  full_name  text not null check (char_length(btrim(full_name)) between 2 and 80),
  phone      text not null check (phone ~ '^\+?[0-9 ]{7,20}$'),
  car        text check (char_length(car) <= 60),
  plate      text check (char_length(plate) <= 20),
  created_at timestamptz not null default now()
);

create table public.trips (
  id           bigint generated always as identity primary key,
  driver_id    text,                       -- null only on a practice trip
  driver_name  text not null,
  car          text not null,
  origin       text not null check (char_length(btrim(origin)) between 2 and 80),
  destination  text not null check (char_length(btrim(destination)) between 2 and 80),
  origin_lat   double precision not null check (origin_lat between -90 and 90),
  origin_lng   double precision not null check (origin_lng between -180 and 180),
  dest_lat     double precision not null check (dest_lat between -90 and 90),
  dest_lng     double precision not null check (dest_lng between -180 and 180),
  departs_at   timestamptz not null,
  seats_total  int not null check (seats_total between 1 and 8),
  seats_taken  int not null default 0,
  asking_price numeric(8,2) not null check (asking_price between 1 and 10000),
  trip_cost    numeric(8,2) check (trip_cost between 1 and 50000),
  note         text check (char_length(note) <= 280),
  status       text not null default 'open'
               check (status in ('open','departed','completed','cancelled')),
  practice_for text,                       -- set on a practice trip: the only user who sees it
  created_at   timestamptz not null default now(),
  check (seats_taken between 0 and seats_total),
  check ((driver_id is null) = (practice_for is not null))
);
create index trips_driver_idx on public.trips (driver_id);
create index trips_practice_idx on public.trips (practice_for);
create index trips_open_idx on public.trips (departs_at) where status = 'open';

create table public.seat_requests (
  id         bigint generated always as identity primary key,
  trip_id    bigint not null references public.trips(id) on delete cascade,
  rider_id   text not null,
  rider_name text not null,
  seats      int not null check (seats between 1 and 8),
  price      numeric(8,2) not null check (price between 1 and 10000),  -- per seat, the latest offer
  turn       text not null default 'driver' check (turn in ('driver','rider')),
  status     text not null default 'negotiating'
             check (status in ('negotiating','agreed','declined','withdrawn')),
  boarded_at timestamptz,
  created_at timestamptz not null default now()
);
-- One live conversation per rider and trip; a declined rider may try again.
create unique index seat_requests_live_idx on public.seat_requests (trip_id, rider_id)
  where status in ('negotiating','agreed');
create index seat_requests_trip_idx on public.seat_requests (trip_id);
create index seat_requests_rider_idx on public.seat_requests (rider_id);

create table public.offers (
  id         bigint generated always as identity primary key,
  request_id bigint not null references public.seat_requests(id) on delete cascade,
  made_by    text not null check (made_by in ('driver','rider')),
  price      numeric(8,2) not null,
  created_at timestamptz not null default now()
);
create index offers_request_idx on public.offers (request_id);

-- The rider reads this code out at pickup. Only the rider can read the row.
create table public.boarding_codes (
  request_id bigint primary key references public.seat_requests(id) on delete cascade,
  rider_id   text not null,
  code       text not null,
  attempts   int not null default 0
);
create index boarding_codes_rider_idx on public.boarding_codes (rider_id);

create table public.messages (
  id         bigint generated always as identity primary key,
  request_id bigint not null references public.seat_requests(id) on delete cascade,
  sender_id  text not null default auth.uid(),
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index messages_request_idx on public.messages (request_id);
create index messages_sender_idx on public.messages (sender_id);

-- ------------------------------------------------- who is part of what
-- Definer helpers, outside the Data API, so policies on two tables that refer
-- to each other do not recurse. Each returns only the caller's own ids.

create function private.my_ridden_trip_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$ select trip_id from public.seat_requests where rider_id = (select auth.uid()) $$;

create function private.my_request_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$
    select r.id from public.seat_requests r where r.rider_id = (select auth.uid())
    union
    select r.id from public.seat_requests r
      join public.trips t on t.id = r.trip_id where t.driver_id = (select auth.uid())
  $$;

create function private.my_chat_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$
    select r.id from public.seat_requests r
      where r.status = 'agreed' and r.id in (select private.my_request_ids())
  $$;

revoke execute on all functions in schema private from public;
grant execute on function private.my_ridden_trip_ids(), private.my_request_ids(),
  private.my_chat_ids() to authenticated;

-- ---------------------------------------------------- row level security

alter table public.profiles       enable row level security;
alter table public.trips          enable row level security;
alter table public.seat_requests  enable row level security;
alter table public.offers         enable row level security;
alter table public.boarding_codes enable row level security;
alter table public.messages       enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "profiles_insert_own" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Open upcoming trips are listed to signed-in users. Anything else is visible
-- only to its driver and riders. A practice trip is visible to one user.
create policy "trips_select" on public.trips for select to authenticated using (
  driver_id = (select auth.uid())
  or practice_for = (select auth.uid())
  or (practice_for is null and status = 'open' and departs_at > now())
  or id in (select private.my_ridden_trip_ids())
);

create policy "requests_select_party" on public.seat_requests for select to authenticated
  using (id in (select private.my_request_ids()));
create policy "offers_select_party" on public.offers for select to authenticated
  using (request_id in (select private.my_request_ids()));
create policy "codes_select_rider" on public.boarding_codes for select to authenticated
  using (rider_id = (select auth.uid()));
create policy "messages_select_party" on public.messages for select to authenticated
  using (request_id in (select private.my_chat_ids()));
create policy "messages_insert_party" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and request_id in (select private.my_chat_ids()));

grant select on public.profiles, public.trips, public.seat_requests, public.offers,
  public.messages to authenticated;
grant select (request_id, rider_id, code) on public.boarding_codes to authenticated;
grant insert (id, full_name, phone, car, plate), update (id, full_name, phone, car, plate)
  on public.profiles to authenticated;
grant insert (request_id, body) on public.messages to authenticated;

-- ------------------------------------------------------ private helpers

create function private.require_user() returns text
  language plpgsql stable set search_path = ''
  as $$
  begin
    if auth.uid() is null then raise exception 'Please sign in first.'; end if;
    return auth.uid();
  end $$;

create function private.my_profile() returns public.profiles
  language plpgsql stable security definer set search_path = ''
  as $$
  declare p public.profiles;
  begin
    select * into p from public.profiles where id = private.require_user();
    if not found then raise exception 'Add your name and phone number first.'; end if;
    return p;
  end $$;

-- Takes the seats and closes the deal. The caller must hold the trip row lock,
-- so two riders can never both get the last seat.
create function private.agree(p_request bigint) returns void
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
    update public.seat_requests set status = 'agreed' where id = r.id;
    insert into public.boarding_codes (request_id, rider_id, code)
      values (r.id, r.rider_id, lpad(floor(random() * 10000)::int::text, 4, '0'));
  end $$;

-- The simulated driver on a practice trip. Fixed rules, so it is predictable:
-- it takes 85% of its asking price or better, otherwise it meets you halfway,
-- and after three rounds it names its lowest price and holds there.
create function private.practice_reply(p_request bigint) returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare r public.seat_requests; t public.trips; v_last numeric; v_floor numeric; v_new numeric; v_rounds int;
  begin
    select * into r from public.seat_requests where id = p_request;
    select * into t from public.trips where id = r.trip_id;
    v_floor := round(t.asking_price * 0.85);
    select price into v_last from public.offers
      where request_id = r.id and made_by = 'driver' order by id desc limit 1;
    select count(*) into v_rounds from public.offers where request_id = r.id and made_by = 'driver';
    if r.price >= least(v_floor, coalesce(v_last, v_floor)) then
      perform private.agree(r.id);
      return;
    end if;
    v_new := case when v_rounds >= 2 then v_floor
             else greatest(v_floor, round((coalesce(v_last, t.asking_price) + r.price) / 2)) end;
    insert into public.offers (request_id, made_by, price) values (r.id, 'driver', v_new);
    update public.seat_requests set price = v_new, turn = 'rider' where id = r.id;
  end $$;

revoke execute on all functions in schema private from public;

-- ------------------------------------------------------------- the API

create function public.post_trip(
  p_origin text, p_destination text,
  p_origin_lat double precision, p_origin_lng double precision,
  p_dest_lat double precision, p_dest_lng double precision,
  p_departs_at timestamptz, p_seats int, p_asking_price numeric,
  p_trip_cost numeric default null, p_note text default null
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
        dest_lat, dest_lng, departs_at, seats_total, asking_price, trip_cost, note)
      values (p.id, p.full_name, p.car, btrim(p_origin), btrim(p_destination), p_origin_lat, p_origin_lng,
        p_dest_lat, p_dest_lng, p_departs_at, p_seats, p_asking_price, p_trip_cost, nullif(btrim(p_note), ''))
      returning id into v_id;
    return v_id;
  end $$;

create function public.make_offer(p_trip bigint, p_seats int, p_price numeric)
  returns bigint language plpgsql security definer set search_path = '' as $$
  declare p public.profiles := private.my_profile(); t public.trips; v_id bigint;
  begin
    select * into t from public.trips where id = p_trip for update;
    if not found or (t.practice_for is not null and t.practice_for <> p.id) then
      raise exception 'That trip is no longer available.';
    end if;
    if t.driver_id = p.id then raise exception 'This is your own trip.'; end if;
    if t.status <> 'open' or t.departs_at <= now() then
      raise exception 'That trip is no longer taking riders.';
    end if;
    if t.seats_total - t.seats_taken < p_seats then
      raise exception 'Not enough seats left on this trip.';
    end if;
    if exists (select 1 from public.seat_requests where trip_id = t.id and rider_id = p.id
               and status in ('negotiating','agreed')) then
      raise exception 'You already have an offer on this trip.';
    end if;
    insert into public.seat_requests (trip_id, rider_id, rider_name, seats, price)
      values (t.id, p.id, p.full_name, p_seats, p_price) returning id into v_id;
    insert into public.offers (request_id, made_by, price) values (v_id, 'rider', p_price);
    if t.practice_for is not null then perform private.practice_reply(v_id); end if;
    return v_id;
  end $$;

-- answer: 'accept', 'counter' (with a price) or 'decline'. Either side may
-- decline at any time; only the side whose turn it is may accept or counter.
create function public.answer_offer(p_request bigint, p_answer text, p_price numeric default null)
  returns void language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips; v_side text;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request for update of tr;
    select * into r from public.seat_requests where id = p_request;
    v_side := case when r.rider_id = v_uid then 'rider' when t.driver_id = v_uid then 'driver' end;
    if v_side is null then raise exception 'That offer was not found.'; end if;
    if r.status <> 'negotiating' then raise exception 'This offer is already closed.'; end if;

    if p_answer = 'decline' then
      update public.seat_requests
        set status = case when v_side = 'rider' then 'withdrawn' else 'declined' end where id = r.id;
      return;
    end if;
    if t.status <> 'open' or t.departs_at <= now() then
      raise exception 'That trip is no longer taking riders.';
    end if;
    if r.turn <> v_side then raise exception 'Wait for the other person to answer.'; end if;

    if p_answer = 'accept' then
      perform private.agree(r.id);
    elsif p_answer = 'counter' then
      if p_price is null then raise exception 'Enter a price.'; end if;
      if p_price = r.price then raise exception 'That is the same price. Accept it instead.'; end if;
      insert into public.offers (request_id, made_by, price) values (r.id, v_side, p_price);
      update public.seat_requests
        set price = p_price, turn = case when v_side = 'rider' then 'driver' else 'rider' end
        where id = r.id;
      if t.practice_for is not null then perform private.practice_reply(r.id); end if;
    else
      raise exception 'Unknown answer.';
    end if;
  end $$;

-- A rider gives up an agreed seat before the car leaves.
create function public.leave_trip(p_request bigint) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request and sr.rider_id = v_uid for update of tr;
    if not found then raise exception 'That seat was not found.'; end if;
    select * into r from public.seat_requests where id = p_request;
    if r.status <> 'agreed' or t.status <> 'open' or r.boarded_at is not null then
      raise exception 'This seat can no longer be given up.';
    end if;
    update public.seat_requests set status = 'withdrawn' where id = r.id;
    update public.trips set seats_taken = seats_taken - r.seats where id = t.id;
    delete from public.boarding_codes where request_id = r.id;
  end $$;

-- True when the code is right. Five wrong tries replace the code, so a driver
-- cannot mark someone as picked up by guessing.
create function public.board_rider(p_request bigint, p_code text) returns boolean
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); r public.seat_requests; t public.trips; c public.boarding_codes;
  begin
    select tr.* into t from public.trips tr join public.seat_requests sr on sr.trip_id = tr.id
      where sr.id = p_request and tr.driver_id = v_uid for update of tr;
    if not found then raise exception 'That rider was not found.'; end if;
    select * into r from public.seat_requests where id = p_request;
    if r.status <> 'agreed' or t.status not in ('open','departed') then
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

-- to: 'departed', 'completed' or 'cancelled'. Offers still open are closed
-- when the car leaves or the trip is cancelled.
create function public.move_trip(p_trip bigint, p_to text) returns void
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
    update public.seat_requests set status = 'declined' where trip_id = t.id and status = 'negotiating';
  end $$;

-- Phone numbers and the plate, only between two people who have agreed.
create function public.trip_contacts(p_request bigint)
  returns table (full_name text, phone text, car text, plate text)
  language sql stable security definer set search_path = '' as $$
    select p.full_name, p.phone,
           case when p.id = t.driver_id then p.car end,
           case when p.id = t.driver_id then p.plate end
    from public.seat_requests r
      join public.trips t on t.id = r.trip_id
      join public.profiles p on p.id = case when r.rider_id = (select auth.uid()) then t.driver_id else r.rider_id end
    where r.id = p_request and r.status = 'agreed' and t.status in ('open','departed')
      and (select auth.uid()) in (r.rider_id, t.driver_id)
  $$;

-- ----------------------------------------------------- practice trips
-- One private trip with a simulated driver, so someone can learn how agreeing
-- a price works before dealing with a real person.

create function public.start_practice() returns bigint
  language plpgsql security definer set search_path = '' as $$
  declare p public.profiles := private.my_profile(); v_id bigint;
  begin
    delete from public.trips where practice_for = p.id;
    insert into public.trips (driver_name, car, origin, destination, origin_lat, origin_lng, dest_lat, dest_lng,
        departs_at, seats_total, asking_price, trip_cost, note, practice_for)
      values ('Practice owner', 'Simulated car', 'KNUST', 'Accra', 6.6745, -1.5716, 5.6037, -0.1870,
        now() + interval '1 day', 3, 120, 320,
        'This is a practice trip. The driver is simulated and nobody will be charged or picked up.', p.id)
      returning id into v_id;
    return v_id;
  end $$;

create function public.advance_practice(p_trip bigint) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); t public.trips;
  begin
    select * into t from public.trips where id = p_trip and practice_for = v_uid for update;
    if not found then raise exception 'That practice trip was not found.'; end if;
    if not exists (select 1 from public.seat_requests where trip_id = t.id and status = 'agreed') then
      raise exception 'Agree a price first.';
    end if;
    if t.status = 'open' then
      update public.seat_requests set boarded_at = now() where trip_id = t.id and status = 'agreed';
      update public.trips set status = 'departed' where id = t.id;
    elsif t.status = 'departed' then
      update public.trips set status = 'completed' where id = t.id;
    end if;
  end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'post_trip(text,text,double precision,double precision,double precision,double precision,timestamptz,int,numeric,numeric,text)',
    'make_offer(bigint,int,numeric)', 'answer_offer(bigint,text,numeric)', 'leave_trip(bigint)',
    'board_rider(bigint,text)', 'move_trip(bigint,text)', 'trip_contacts(bigint)',
    'start_practice()', 'advance_practice(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
