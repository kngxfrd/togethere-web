-- Once a driver has said yes, the chat belongs to the two people and not to the
-- ride: it stays, and stays open, if the ride is cancelled or the seat given up.
-- Either of them can end it.

alter table public.seat_requests
  add column accepted_at timestamptz,
  add column chat_ended_at timestamptz;
update public.seat_requests set accepted_at = created_at where status = 'accepted';
-- Until now nothing recorded whether a seat that was given up had been accepted
-- first, so earlier ones get their chat back.
update public.seat_requests set accepted_at = created_at where status = 'withdrawn';

create function private.note_accepted() returns trigger
  language plpgsql set search_path = '' as $$
  begin
    new.accepted_at := coalesce(new.accepted_at, now());
    return new;
  end $$;
revoke execute on function private.note_accepted() from public;
create trigger seat_requests_accepted before update of status on public.seat_requests
  for each row when (new.status = 'accepted') execute function private.note_accepted();

-- Who may write: anyone with a live request, and anyone who was accepted,
-- until one of them ends the chat.
create or replace function private.my_chat_ids() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$
    select r.id from public.seat_requests r
      where (r.status in ('asked','accepted') or r.accepted_at is not null)
        and r.chat_ended_at is null
        and r.id in (select private.my_request_ids())
  $$;

-- A live ride needs its chat, so it can be ended only after the ride is off or over.
create function public.end_chat(p_request bigint) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user();
  begin
    update public.seat_requests r set chat_ended_at = now()
      from public.trips t
      where r.id = p_request and t.id = r.trip_id and v_uid in (r.rider_id, t.driver_id)
        and r.chat_ended_at is null and r.accepted_at is not null
        and (r.status <> 'accepted' or t.status in ('completed','cancelled'));
    if not found then raise exception 'This chat cannot be ended now.'; end if;
  end $$;

drop function public.my_chats();
create function public.my_chats()
  returns table (request_id bigint, trip_id bigint, name text, driving boolean, status text, seats int,
    trip_status text, origin text, destination text, departs_at timestamptz,
    last_id bigint, last_body text, last_photo boolean, last_mine boolean, last_at timestamptz, last_seen boolean, unread int, open boolean, rode boolean)
  language sql stable security definer set search_path = '' as $$
    select r.id, t.id, case when t.driver_id = me.id then r.rider_name else t.driver_name end, t.driver_id = me.id,
      r.status, r.seats, t.status, t.origin, t.destination, t.departs_at,
      l.id, l.body, l.photo, l.sender_id = me.id, l.created_at, coalesce(theirs.last_id >= l.id, false),
      (select count(*)::int from public.messages m
        where m.request_id = r.id and m.sender_id <> me.id and m.id > coalesce(mine.last_id, 0)),
      r.id in (select private.my_chat_ids()), r.accepted_at is not null
    from (select auth.uid() as id) me
      join public.seat_requests r on r.id in (select private.my_request_ids())
      join public.trips t on t.id = r.trip_id
      left join lateral (select m.id, m.body, m.photo, m.sender_id, m.created_at from public.messages m
        where m.request_id = r.id order by m.id desc limit 1) l on true
      left join public.chat_reads mine on mine.request_id = r.id and mine.user_id = me.id
      left join public.chat_reads theirs on theirs.request_id = r.id and theirs.user_id <> me.id
    where me.id is not null and (r.status in ('asked','accepted') or r.accepted_at is not null or l.id is not null)
    order by coalesce(l.created_at, r.created_at) desc
    limit 100
  $$;

do $$
declare f text;
begin
  foreach f in array array['end_chat(bigint)', 'my_chats()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
