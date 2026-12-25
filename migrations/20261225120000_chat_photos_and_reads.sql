-- Chats that work like a messenger: pictures, read ticks and unread counts.
-- Pictures are made small on the phone before they are sent and are kept in
-- this database, so only the two people in a chat can ever load them.

alter table public.messages drop constraint messages_body_check;
alter table public.messages
  add column photo   boolean not null default false,
  add column photo_w int check (photo_w between 1 and 4000),
  add column photo_h int check (photo_h between 1 and 4000),
  add constraint messages_body_check
    check (char_length(body) <= 1000 and (photo or char_length(btrim(body)) >= 1)),
  add constraint messages_photo_size_check check (not photo or (photo_w is not null and photo_h is not null));
create index messages_request_id_idx on public.messages (request_id, id desc);
drop index public.messages_request_idx;

-- One JPEG per message, as base64. It is separate from messages so that opening
-- a chat does not download every picture in it.
create table public.message_photos (
  message_id bigint primary key references public.messages (id) on delete cascade,
  request_id bigint not null references public.seat_requests (id) on delete cascade,
  data       text not null check (char_length(data) between 100 and 480000 and data ~ '^/9j/[A-Za-z0-9+/]+={0,2}$')
);
create index message_photos_request_idx on public.message_photos (request_id);
alter table public.message_photos enable row level security;
create policy "message_photos_select_party" on public.message_photos for select to authenticated
  using (request_id in (select private.my_request_ids()));
revoke all on public.message_photos from anon, authenticated;
grant select on public.message_photos to authenticated;

-- How far each person has read in each chat.
create table public.chat_reads (
  request_id bigint not null references public.seat_requests (id) on delete cascade,
  user_id    text not null,
  last_id    bigint not null,
  primary key (request_id, user_id)
);
create index chat_reads_user_idx on public.chat_reads (user_id);
alter table public.chat_reads enable row level security;
create policy "chat_reads_select_party" on public.chat_reads for select to authenticated
  using (request_id in (select private.my_request_ids()));
revoke all on public.chat_reads from anon, authenticated;
grant select on public.chat_reads to authenticated;

create function public.send_photo(p_request bigint, p_data text, p_w int, p_h int, p_caption text default '')
  returns bigint language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); v_id bigint;
  begin
    if not exists (select 1 from private.my_chat_ids() c(id) where c.id = p_request) then
      raise exception 'This chat is closed.';
    end if;
    -- Two phones sending at once must not both pass the limit.
    perform 1 from public.seat_requests where id = p_request for update;
    if (select count(*) from public.message_photos where request_id = p_request) >= 60 then
      raise exception 'This chat already has 60 pictures, which is the most it can hold.';
    end if;
    insert into public.messages (request_id, sender_id, body, photo, photo_w, photo_h)
      values (p_request, v_uid, btrim(coalesce(p_caption, '')), true, p_w, p_h) returning id into v_id;
    insert into public.message_photos (message_id, request_id, data) values (v_id, p_request, p_data);
    return v_id;
  end $$;

-- Marks a chat as read up to a message. It only ever moves forward.
create function public.read_chat(p_request bigint, p_last bigint) returns void
  language plpgsql security definer set search_path = '' as $$
  declare v_uid text := private.require_user(); v_last bigint;
  begin
    if not exists (select 1 from private.my_request_ids() c(id) where c.id = p_request) then
      raise exception 'That chat was not found.';
    end if;
    select max(id) into v_last from public.messages where request_id = p_request and id <= p_last;
    if v_last is null then return; end if;
    insert into public.chat_reads as c (request_id, user_id, last_id) values (p_request, v_uid, v_last)
      on conflict (request_id, user_id) do update set last_id = greatest(c.last_id, excluded.last_id);
  end $$;

-- The chat list in one call: who, which trip, the last message and what is new.
create function public.my_chats()
  returns table (request_id bigint, trip_id bigint, name text, driving boolean, status text, seats int,
    trip_status text, origin text, destination text, departs_at timestamptz,
    last_id bigint, last_body text, last_photo boolean, last_mine boolean, last_at timestamptz, last_seen boolean, unread int)
  language sql stable security definer set search_path = '' as $$
    select r.id, t.id, case when t.driver_id = me.id then r.rider_name else t.driver_name end, t.driver_id = me.id,
      r.status, r.seats, t.status, t.origin, t.destination, t.departs_at,
      l.id, l.body, l.photo, l.sender_id = me.id, l.created_at, coalesce(theirs.last_id >= l.id, false),
      (select count(*)::int from public.messages m
        where m.request_id = r.id and m.sender_id <> me.id and m.id > coalesce(mine.last_id, 0))
    from (select auth.uid() as id) me
      join public.seat_requests r on r.id in (select private.my_request_ids())
      join public.trips t on t.id = r.trip_id
      left join lateral (select m.id, m.body, m.photo, m.sender_id, m.created_at from public.messages m
        where m.request_id = r.id order by m.id desc limit 1) l on true
      left join public.chat_reads mine on mine.request_id = r.id and mine.user_id = me.id
      left join public.chat_reads theirs on theirs.request_id = r.id and theirs.user_id <> me.id
    where me.id is not null and (r.status in ('asked','accepted') or l.id is not null)
    order by coalesce(l.created_at, r.created_at) desc
    limit 100
  $$;

do $$
declare f text;
begin
  foreach f in array array['send_photo(bigint,text,int,int,text)', 'read_chat(bigint,bigint)', 'my_chats()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
