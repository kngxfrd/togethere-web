-- A driver can change a trip after posting it. Everyone who has asked for a
-- seat, or has one, is told in their chat what changed. Nothing already saved
-- is altered here.

-- Goes up by one with every change, so a rider cannot ask for a seat on a trip
-- that was changed while they were looking at it.
alter table public.trips add column edits int not null default 0;

-- Only before anyone is in the car. People who already asked keep the price
-- they saw: it was copied to their request at the time.
create function public.edit_trip(
  p_trip bigint, p_origin text, p_destination text,
  p_origin_lat double precision, p_origin_lng double precision,
  p_dest_lat double precision, p_dest_lng double precision,
  p_departs_at timestamptz, p_seats int, p_price numeric, p_currency text,
  p_note text default null, p_news text default null
) returns void language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); t public.trips; v_note text := nullif(btrim(p_note), ''); v_tell boolean;
  begin
    select * into t from public.trips where id = p_trip and driver_id = v_uid for update;
    if not found then raise exception 'That trip was not found.'; end if;
    if t.status <> 'open' or t.departs_at < now() - interval '12 hours' then
      raise exception 'This trip can no longer be changed. Post it again instead.';
    end if;
    if exists (select 1 from public.seat_requests where trip_id = t.id and boarded_at is not null) then
      raise exception 'Someone is already in the car, so this trip can no longer be changed.';
    end if;

    if p_departs_at is distinct from t.departs_at then
      if p_departs_at < now() + interval '10 minutes' then
        raise exception 'Pick a departure time at least 10 minutes from now.';
      end if;
      if p_departs_at > now() + interval '60 days' then
        raise exception 'Trips can be posted up to 60 days ahead.';
      end if;
    elsif t.departs_at <= now() then
      raise exception 'That time has passed. Pick a new one.';
    end if;
    if p_seats < t.seats_taken then
      raise exception 'People already have % of these seats, so you cannot share fewer.', t.seats_taken;
    end if;
    if p_currency is distinct from t.currency and exists (select 1 from public.seat_requests
        where trip_id = t.id and status in ('asked','accepted')) then
      raise exception 'The currency cannot change once someone has asked for a seat.';
    end if;

    v_tell := p_departs_at is distinct from t.departs_at or v_note is distinct from t.note
      or (btrim(p_origin), btrim(p_destination), p_origin_lat, p_origin_lng, p_dest_lat, p_dest_lng)
         is distinct from (t.origin, t.destination, t.origin_lat, t.origin_lng, t.dest_lat, t.dest_lng);
    update public.trips set origin = btrim(p_origin), destination = btrim(p_destination),
        origin_lat = p_origin_lat, origin_lng = p_origin_lng, dest_lat = p_dest_lat, dest_lng = p_dest_lng,
        departs_at = p_departs_at, seats_total = p_seats, price = p_price, currency = p_currency, note = v_note, edits = edits + 1
      where id = t.id;
    if v_tell then
      insert into public.messages (request_id, sender_id, body)
        select r.id, v_uid, left(coalesce(nullif(btrim(p_news), ''), 'I have changed the trip. Please look at the new details.'), 1000)
        from public.seat_requests r where r.trip_id = t.id and r.status in ('asked','accepted') and r.chat_ended_at is null;
    end if;
  end $$;

-- The same as before, with one more check: p_edits is the version of the trip
-- the rider was looking at.
drop function public.request_seat(bigint, int, text);
create function public.request_seat(p_trip bigint, p_seats int, p_message text default null, p_edits int default null)
  returns bigint language plpgsql security definer set search_path = '' as $$
  declare p public.profiles := private.my_profile(); t public.trips; v_id bigint;
  begin
    select * into t from public.trips where id = p_trip for update;
    if not found then raise exception 'That trip is no longer available.'; end if;
    if t.driver_id = p.id then raise exception 'This is your own trip.'; end if;
    if t.status <> 'open' or t.departs_at <= now() then
      raise exception 'That trip is no longer taking riders.';
    end if;
    if p_edits <> t.edits then
      raise exception 'The driver has just changed this trip. Look it over, then ask again.';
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

do $$
declare f text;
begin
  foreach f in array array[
    'edit_trip(bigint,text,text,double precision,double precision,double precision,double precision,timestamptz,int,numeric,text,text,text)',
    'request_seat(bigint,int,text,int)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
