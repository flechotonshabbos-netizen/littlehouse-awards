create table awards_private.guest_slap_totals (
  guest_id uuid primary key references awards_private.participants (id) on delete cascade,
  total bigint not null check (total >= 0)
);

create table awards_private.guest_slap_limits (
  participant_id uuid primary key references awards_private.participants (id) on delete cascade,
  next_batch_at timestamptz not null
);

create table awards_private.guest_slap_receipts (
  batch_id uuid primary key,
  expires_on date not null
);

create index guest_slap_receipts_expiration on awards_private.guest_slap_receipts (expires_on);

alter table awards_private.guest_slap_totals enable row level security;
alter table awards_private.guest_slap_limits enable row level security;
alter table awards_private.guest_slap_receipts enable row level security;

create or replace function public.awards_guest_list(p_session_hash text, p_admin boolean, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_guests jsonb;
begin
  if v_viewer is null or (p_admin is true
    and awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null) then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'photoId', photo.id,
    'slapCount', coalesce(slaps.total, 0),
    'likeCount', coalesce(likes.total, 0),
    'liked', coalesce(likes.mine, false),
    'canSeed', p_admin is true and not p.avatar_claimed
  ) order by (p.id = v_viewer) desc, p.name), '[]'::jsonb)
  into v_guests
  from awards_private.participants p
  left join awards_private.participant_photos photo on photo.participant_id = p.id
  left join awards_private.guest_slap_totals slaps on slaps.guest_id = p.id
  left join lateral (
    select count(*) as total, bool_or(l.liker_id = v_viewer) as mine
    from awards_private.photo_likes l where l.photo_id = photo.id
  ) likes on true;

  return jsonb_build_object(
    'viewer', (select jsonb_build_object('id', id, 'name', name, 'isOrganizer', slug = 'robert')
      from awards_private.participants where id = v_viewer),
    'guests', v_guests
  );
end;
$$;

create function public.awards_send_guest_slaps(
  p_session_hash text, p_viewer_id uuid, p_batch_id uuid, p_taps jsonb
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_now timestamptz;
  v_today date;
  v_wait_ms integer;
  v_status text := 'ok';
  v_guest_ids uuid[];
  v_counts integer[];
  v_total integer;
begin
  if v_viewer is null or v_viewer is distinct from p_viewer_id then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  if p_batch_id is null or jsonb_typeof(p_taps) is distinct from 'array' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if jsonb_array_length(p_taps) not between 1 and 16 or exists (
    select 1 from jsonb_array_elements(p_taps) entry
    where jsonb_typeof(entry) <> 'object'
      or coalesce(entry->>'guestId', '') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or jsonb_typeof(entry->'count') is distinct from 'number'
      or coalesce(entry->>'count', '') !~ '^([1-9]|1[0-9]|20)$'
  ) then
    return jsonb_build_object('status', 'invalid');
  end if;

  select array_agg(tap.guest_id order by tap.guest_id),
    array_agg(tap.count order by tap.guest_id), sum(tap.count)::integer
  into v_guest_ids, v_counts, v_total
  from (
    select (entry->>'guestId')::uuid as guest_id, (entry->>'count')::integer as count
    from jsonb_array_elements(p_taps) entry
  ) tap;

  if v_total > 20 or v_viewer = any(v_guest_ids) or cardinality(v_guest_ids) <> (
    select count(*) from awards_private.participants where id = any(v_guest_ids)
  ) then
    return jsonb_build_object('status', 'invalid');
  end if;

  -- Receipt IDs have no participant or recipient columns.
  if exists (select 1 from awards_private.guest_slap_receipts where batch_id = p_batch_id) then
    v_status := 'duplicate';
  else
    v_now := clock_timestamp();
    insert into awards_private.guest_slap_limits as limits (participant_id, next_batch_at)
      values (v_viewer, v_now + interval '3 seconds')
      on conflict (participant_id) do update set next_batch_at = excluded.next_batch_at
      where limits.next_batch_at <= v_now;

    if not found then
      if exists (select 1 from awards_private.guest_slap_receipts where batch_id = p_batch_id) then
        v_status := 'duplicate';
      else
        select greatest(1, ceil(extract(epoch from (next_batch_at - clock_timestamp())) * 1000)::integer)
          into v_wait_ms from awards_private.guest_slap_limits where participant_id = v_viewer;
        return jsonb_build_object('status', 'limited', 'retryAfterMs', v_wait_ms);
      end if;
    end if;

    if v_status = 'ok' then
      v_today := (v_now at time zone 'UTC')::date;
      insert into awards_private.guest_slap_receipts (batch_id, expires_on)
        values (p_batch_id, v_today + 3) on conflict do nothing;

      if found then
        insert into awards_private.guest_slap_totals as totals (guest_id, total)
          select guest_id, count from unnest(v_guest_ids, v_counts) as tap(guest_id, count)
          order by guest_id
          on conflict (guest_id) do update set total = totals.total + excluded.total;

        delete from awards_private.guest_slap_receipts where batch_id in (
          select batch_id from awards_private.guest_slap_receipts
          where expires_on <= v_today order by expires_on limit 32 for update skip locked
        );
      else
        v_status := 'duplicate';
      end if;
    end if;
  end if;

  return jsonb_build_object('status', v_status, 'totals', (
    select jsonb_agg(jsonb_build_object('guestId', tap.guest_id, 'count', coalesce(totals.total, 0)))
    from unnest(v_guest_ids) as tap(guest_id)
    left join awards_private.guest_slap_totals totals on totals.guest_id = tap.guest_id
  ));
end;
$$;

revoke execute on function public.awards_send_guest_slaps(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.awards_send_guest_slaps(text, uuid, uuid, jsonb) to service_role;
