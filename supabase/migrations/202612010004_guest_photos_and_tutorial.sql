alter table awards_private.participants
  add column avatar_claimed boolean not null default false,
  add column tutorial_seen_at timestamptz;

create table awards_private.participant_photos (
  id uuid primary key,
  participant_id uuid not null unique references awards_private.participants (id)
);

create table awards_private.photo_likes (
  photo_id uuid not null references awards_private.participant_photos (id) on delete cascade,
  liker_id uuid not null references awards_private.participants (id),
  primary key (photo_id, liker_id)
);

alter table awards_private.participant_photos enable row level security;
alter table awards_private.photo_likes enable row level security;

create function public.awards_guest_list(p_session_hash text, p_admin boolean, p_unlock_hash text)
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
    'likeCount', coalesce(likes.total, 0),
    'liked', coalesce(likes.mine, false),
    'canSeed', p_admin is true and not p.avatar_claimed
  ) order by (p.id = v_viewer) desc, p.name), '[]'::jsonb)
  into v_guests
  from awards_private.participants p
  left join awards_private.participant_photos photo on photo.participant_id = p.id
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

create function public.awards_avatar_visible(p_session_hash text, p_photo_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select awards_private.session_participant(p_session_hash) is not null
    and exists (select 1 from awards_private.participant_photos where id = p_photo_id)
$$;

create function public.awards_set_avatar(
  p_session_hash text, p_target uuid, p_unlock_hash text, p_photo_id uuid
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_target uuid := coalesce(p_target, v_viewer);
  v_claimed boolean;
  v_previous uuid;
begin
  if v_viewer is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  if p_target is not null and (
    p_photo_id is null or awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null
  ) then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  select avatar_claimed into v_claimed
  from awards_private.participants where id = v_target for no key update;
  if not found then
    return jsonb_build_object('status', 'missing');
  end if;

  if p_target is not null then
    if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
      return jsonb_build_object('status', 'unauthorized');
    end if;
    if v_claimed then
      return jsonb_build_object('status', 'claimed');
    end if;
  else
    update awards_private.participants set avatar_claimed = true where id = v_target;
  end if;

  delete from awards_private.participant_photos where participant_id = v_target
  returning id into v_previous;

  if p_photo_id is not null then
    insert into awards_private.participant_photos (id, participant_id) values (p_photo_id, v_target);
  end if;

  return jsonb_build_object('status', 'ok', 'previousPhotoId', v_previous);
end;
$$;

create function public.awards_set_photo_like(p_session_hash text, p_photo_id uuid, p_liked boolean)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_owner uuid;
begin
  if v_viewer is null then return 'unauthorized'; end if;

  select participant_id into v_owner from awards_private.participant_photos where id = p_photo_id for share;
  if not found then return 'stale'; end if;
  if v_owner = v_viewer or p_liked is null then return 'invalid'; end if;

  if p_liked then
    insert into awards_private.photo_likes (photo_id, liker_id) values (p_photo_id, v_viewer)
    on conflict (photo_id, liker_id) do nothing;
  else
    delete from awards_private.photo_likes where photo_id = p_photo_id and liker_id = v_viewer;
  end if;
  return 'ok';
end;
$$;

create function public.awards_tutorial_seen(p_session_hash text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select tutorial_seen_at is not null from awards_private.participants
  where id = awards_private.session_participant(p_session_hash)
$$;

create function public.awards_mark_tutorial_seen(p_session_hash text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
begin
  if v_viewer is null then return false; end if;
  update awards_private.participants
  set tutorial_seen_at = coalesce(tutorial_seen_at, clock_timestamp()) where id = v_viewer;
  return found;
end;
$$;

revoke execute on function
  public.awards_guest_list(text, boolean, text),
  public.awards_avatar_visible(text, uuid),
  public.awards_set_avatar(text, uuid, text, uuid),
  public.awards_set_photo_like(text, uuid, boolean),
  public.awards_tutorial_seen(text),
  public.awards_mark_tutorial_seen(text)
from public, anon, authenticated;

grant execute on function
  public.awards_guest_list(text, boolean, text),
  public.awards_avatar_visible(text, uuid),
  public.awards_set_avatar(text, uuid, text, uuid),
  public.awards_set_photo_like(text, uuid, boolean),
  public.awards_tutorial_seen(text),
  public.awards_mark_tutorial_seen(text)
to service_role;
