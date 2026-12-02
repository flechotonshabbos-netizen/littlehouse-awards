alter table awards_private.schedule
  add column ceremony_date date not null default '2026-12-19'
    check (isfinite(ceremony_date));

create table awards_private.organizer_unlocks (
  session_hash text primary key references awards_private.sessions (token_hash) on delete cascade,
  unlock_hash text not null check (unlock_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);

alter table awards_private.organizer_unlocks enable row level security;

create function awards_private.is_organizer(p_session_hash text)
returns boolean
language sql volatile
set search_path = ''
as $$
  select exists (
    select 1
    from awards_private.sessions s
    join awards_private.participants p on p.id = s.participant_id
    where s.token_hash = p_session_hash and s.expires_at > clock_timestamp() and p.slug = 'robert'
  )
$$;

create function awards_private.organizer_expiration(p_session_hash text, p_unlock_hash text)
returns timestamptz
language sql volatile
set search_path = ''
as $$
  select expires_at
  from awards_private.organizer_unlocks
  where session_hash = p_session_hash and unlock_hash = p_unlock_hash
    and expires_at > clock_timestamp() and awards_private.is_organizer(p_session_hash)
$$;

create or replace function awards_private.voting_open()
returns boolean
language plpgsql volatile
set search_path = ''
as $$
declare
  v_close timestamptz;
begin
  select close_at into strict v_close from awards_private.schedule for share;
  return clock_timestamp() < v_close;
end;
$$;

create function public.awards_public_schedule()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('closeAt', close_at, 'revealAt', reveal_at)
  from awards_private.schedule
$$;

create function public.awards_unlock_organizer(p_session_hash text, p_unlock_hash text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not awards_private.is_organizer(p_session_hash) then
    return false;
  end if;

  insert into awards_private.organizer_unlocks (session_hash, unlock_hash, expires_at)
  values (p_session_hash, p_unlock_hash, clock_timestamp() + interval '15 minutes')
  on conflict (session_hash) do update
    set unlock_hash = excluded.unlock_hash, expires_at = excluded.expires_at;

  return true;
end;
$$;

create function public.awards_organizer_schedule(p_session_hash text, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_schedule awards_private.schedule%rowtype;
  v_expires timestamptz;
begin
  if not awards_private.is_organizer(p_session_hash) then
    return null;
  end if;

  v_expires := awards_private.organizer_expiration(p_session_hash, p_unlock_hash);
  if v_expires is null then
    return jsonb_build_object('status', 'locked');
  end if;

  select * into strict v_schedule from awards_private.schedule;

  return jsonb_build_object(
    'status', 'unlocked',
    'now', clock_timestamp(),
    'expiresAt', v_expires,
    'ceremonyDate', v_schedule.ceremony_date,
    'closeAt', v_schedule.close_at,
    'revealAt', v_schedule.reveal_at
  );
end;
$$;

create function public.awards_update_schedule(
  p_session_hash text, p_unlock_hash text, p_ceremony_date date,
  p_close_local timestamp without time zone, p_reveal_local timestamp without time zone
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_schedule awards_private.schedule%rowtype;
  v_now timestamptz;
  v_close timestamptz;
  v_reveal timestamptz;
begin
  if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
    return 'unauthorized';
  end if;

  select * into strict v_schedule from awards_private.schedule for update;

  if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
    return 'unauthorized';
  end if;

  v_now := clock_timestamp();
  v_close := coalesce(p_close_local at time zone 'America/Fortaleza', v_schedule.close_at);
  v_reveal := coalesce(p_reveal_local at time zone 'America/Fortaleza', v_schedule.reveal_at);

  if p_ceremony_date is null or not isfinite(p_ceremony_date)
    or not isfinite(v_close) or not isfinite(v_reveal) then
    return 'invalid';
  end if;

  if (v_close <> v_schedule.close_at and v_schedule.close_at <= v_now)
    or (v_reveal <> v_schedule.reveal_at and v_schedule.reveal_at <= v_now) then
    return 'fixed';
  end if;

  if (v_close <> v_schedule.close_at and v_close <= v_now)
    or (v_reveal <> v_schedule.reveal_at and v_reveal <= v_now) then
    return 'past';
  end if;

  if v_reveal <= v_close then
    return 'order';
  end if;

  update awards_private.schedule
  set ceremony_date = p_ceremony_date, close_at = v_close, reveal_at = v_reveal;

  return 'ok';
end;
$$;

revoke execute on function
  public.awards_public_schedule(),
  public.awards_unlock_organizer(text, text),
  public.awards_organizer_schedule(text, text),
  public.awards_update_schedule(text, text, date, timestamp without time zone, timestamp without time zone)
from public, anon, authenticated;

grant execute on function
  public.awards_public_schedule(),
  public.awards_unlock_organizer(text, text),
  public.awards_organizer_schedule(text, text),
  public.awards_update_schedule(text, text, date, timestamp without time zone, timestamp without time zone)
to service_role;

create or replace function public.awards_dashboard(p_session_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_schedule awards_private.schedule%rowtype;
  v_now timestamptz;
  v_common jsonb;
  v_content jsonb;
begin
  if v_viewer is null then
    return null;
  end if;

  select * into strict v_schedule from awards_private.schedule for share;
  v_now := clock_timestamp();
  select jsonb_build_object(
    'viewer', jsonb_build_object('id', id, 'name', name, 'isOrganizer', slug = 'robert'),
    'now', v_now, 'closeAt', v_schedule.close_at, 'revealAt', v_schedule.reveal_at
  ) into v_common from awards_private.participants where id = v_viewer;

  if v_now < v_schedule.reveal_at then
    return v_common || jsonb_build_object(
      'phase', case when v_now < v_schedule.close_at then 'open' else 'waiting' end,
      'participants', (
        select coalesce(jsonb_agg(name order by name), '[]'::jsonb)
        from awards_private.participants
      ),
      'highlightThemeId', (
        select theme_id from awards_private.highlight_votes where voter_id = v_viewer
      ),
      'themes', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', t.id, 'title', t.title, 'description', t.description, 'author', p.name,
          'selectedOptionId', v.option_id,
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label)
              order by o.position), '[]'::jsonb)
            from awards_private.options o where o.theme_id = t.id
          )
        ) order by t.created_at desc, t.id), '[]'::jsonb)
        from awards_private.themes t
        join awards_private.participants p on p.id = t.author_id
        left join awards_private.votes v on v.theme_id = t.id and v.voter_id = v_viewer
      )
    );
  end if;

  with option_votes as (
    select o.id, o.theme_id, o.nominee_id, o.label, o.position, count(v.voter_id) as votes
    from awards_private.options o
    left join awards_private.votes v on v.theme_id = o.theme_id and v.option_id = o.id
    group by o.id
  ), option_scores as (
    select *, max(votes) over (partition by theme_id) as top_votes
    from option_votes
  ), theme_outcomes as (
    select theme_id, sum(votes) as total_votes, coalesce(
      jsonb_agg(jsonb_build_object('label', label, 'votes', votes) order by position)
        filter (where votes > 0 and votes = top_votes), '[]'::jsonb
    ) as winners
    from option_scores group by theme_id
  ), participant_wins as (
    select nominee_id, count(distinct theme_id) as wins
    from option_scores
    where nominee_id is not null and votes > 0 and votes = top_votes
    group by nominee_id
  ), ranked_participants as (
    select p.name, w.wins, rank() over (order by w.wins desc) as position
    from participant_wins w join awards_private.participants p on p.id = w.nominee_id
  ), highlight_totals as (
    select theme_id, count(*) as votes
    from awards_private.highlight_votes group by theme_id
  ), ranked_themes as (
    select t.id, t.title, t.description, p.name as author, o.winners, o.total_votes,
      coalesce(h.votes, 0) as highlight_votes,
      case when h.votes > 0 then rank() over (order by h.votes desc nulls last) end
        as highlight_position
    from awards_private.themes t
    join awards_private.participants p on p.id = t.author_id
    join theme_outcomes o on o.theme_id = t.id
    left join highlight_totals h on h.theme_id = t.id
  )
  select jsonb_build_object(
    'phase', 'revealed',
    'ceremonyDate', v_schedule.ceremony_date,
    'ranking', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'wins', wins, 'position', position
      ) order by position, name), '[]'::jsonb) from ranked_participants
    ),
    'results', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'title', title, 'description', description, 'author', author, 'winners', winners, 'totalVotes', total_votes,
        'highlightVotes', highlight_votes, 'highlightPosition', highlight_position
      ) order by highlight_votes desc, title, id), '[]'::jsonb) from ranked_themes
    )
  ) into v_content;

  return v_common || v_content;
end;
$$;
