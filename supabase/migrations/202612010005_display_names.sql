create unique index participants_display_name_key
  on awards_private.participants (lower(name));

create function public.awards_set_display_name(p_session_hash text, p_name text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_name text := normalize(btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g')));
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;

  if v_name is null or char_length(v_name) not between 2 and 40 then
    return 'invalid';
  end if;

  update awards_private.participants set name = v_name where id = v_viewer;
  return 'ok';
exception when unique_violation then
  return 'duplicate';
end;
$$;

-- Resolve current names at read time while retaining the text recorded for free options.
create view awards_private.current_options
with (security_invoker = true)
as
select o.id, o.theme_id, o.nominee_id, o.position,
  coalesce(nominee.name, o.label) as label,
  o.nominee_id is null and exists (
    select 1
    from awards_private.options other
    join awards_private.participants p on p.id = other.nominee_id
    where other.theme_id = o.theme_id and lower(p.name) = lower(normalize(o.label))
  ) as free_name_collision
from awards_private.options o
left join awards_private.participants nominee on nominee.id = o.nominee_id;

create function public.awards_create_theme_by_ids(
  p_session_hash text, p_title text, p_description text,
  p_nominee_count integer, p_nominee_ids uuid[], p_free_options text[]
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_author uuid := awards_private.session_participant(p_session_hash);
  v_theme uuid;
  v_title text := regexp_replace(p_title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_description text := nullif(regexp_replace(p_description, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  v_free_options text[];
begin
  if v_author is null then
    return 'unauthorized';
  end if;

  if p_nominee_count is null or p_nominee_count not between 0 and 17
    or p_nominee_ids is null or cardinality(p_nominee_ids) <> p_nominee_count
    or (select count(*) from awards_private.participants where id = any(p_nominee_ids))
      <> p_nominee_count then
    return 'nominees';
  end if;

  if v_title is null or char_length(v_title) not between 1 and 100
    or char_length(v_description) > 500
    or p_free_options is null
    or p_nominee_count + cardinality(p_free_options) not between 2 and 20 then
    return 'invalid';
  end if;

  select array(
    select regexp_replace(item.label, '^[[:space:]]+|[[:space:]]+$', '', 'g')
    from unnest(p_free_options) with ordinality as item(label, position)
    order by item.position
  ) into v_free_options;

  if exists (
    select 1 from unnest(v_free_options) as item(label)
    where label is null or char_length(label) not between 1 and 80
  ) or (select count(distinct lower(label)) from unnest(v_free_options) as item(label))
    <> cardinality(v_free_options) then
    return 'invalid';
  end if;

  if exists (
    select 1 from unnest(v_free_options) as item(label)
    join awards_private.participants as p
      on lower(normalize(item.label)) in (lower(p.name), p.slug)
  ) then
    return 'guest_option';
  end if;

  if not awards_private.voting_open() then
    return 'closed';
  end if;

  insert into awards_private.themes (title, description, author_id)
  values (v_title, v_description, v_author) returning id into v_theme;

  insert into awards_private.options (theme_id, position, label, nominee_id)
  select v_theme, item.position, p.name, p.id
  from unnest(p_nominee_ids) with ordinality as item(id, position)
  join awards_private.participants as p on p.id = item.id
  union all
  select v_theme, p_nominee_count + item.position, item.label, null::uuid
  from unnest(v_free_options) with ordinality as item(label, position);

  return 'ok';
end;
$$;

-- The deployed version can still submit participant names during the rollout.
create or replace function public.awards_create_theme(
  p_session_hash text, p_title text, p_description text,
  p_nominee_count integer, p_nominees text[], p_free_options text[]
)
returns text
language sql security definer
set search_path = ''
as $$
  select public.awards_create_theme_by_ids(
    p_session_hash, p_title, p_description, p_nominee_count,
    case when p_nominees is null then null else array(
      select p.id
      from unnest(p_nominees) with ordinality as item(name, position)
      left join awards_private.participants p on p.name = item.name
      order by item.position
    ) end,
    p_free_options
  )
$$;

create or replace function public.awards_organizer_schedule(p_session_hash text, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_schedule awards_private.schedule%rowtype;
  v_expires timestamptz;
  v_name text;
begin
  if not awards_private.is_organizer(p_session_hash) then
    return null;
  end if;

  select name into strict v_name from awards_private.participants where slug = 'robert';
  v_expires := awards_private.organizer_expiration(p_session_hash, p_unlock_hash);
  if v_expires is null then
    return jsonb_build_object('status', 'locked', 'name', v_name);
  end if;

  select * into strict v_schedule from awards_private.schedule;

  return jsonb_build_object(
    'status', 'unlocked',
    'name', v_name,
    'now', clock_timestamp(),
    'expiresAt', v_expires,
    'ceremonyDate', v_schedule.ceremony_date,
    'closeAt', v_schedule.close_at,
    'revealAt', v_schedule.reveal_at
  );
end;
$$;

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
      'nominees', (
        select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]'::jsonb)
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
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', o.id, 'label', o.label, 'freeNameCollision', o.free_name_collision)
              order by o.position), '[]'::jsonb)
            from awards_private.current_options o where o.theme_id = t.id
          )
        ) order by t.created_at desc, t.id), '[]'::jsonb)
        from awards_private.themes t
        join awards_private.participants p on p.id = t.author_id
        left join awards_private.votes v on v.theme_id = t.id and v.voter_id = v_viewer
      )
    );
  end if;

  with option_votes as (
    select o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position, count(v.voter_id) as votes
    from awards_private.current_options o
    left join awards_private.votes v on v.theme_id = o.theme_id and v.option_id = o.id
    group by o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position
  ), option_scores as (
    select *, max(votes) over (partition by theme_id) as top_votes
    from option_votes
  ), theme_outcomes as (
    select theme_id, sum(votes) as total_votes, coalesce(
      jsonb_agg(jsonb_build_object(
        'id', id, 'label', label, 'freeNameCollision', free_name_collision, 'votes', votes
      ) order by position)
        filter (where votes > 0 and votes = top_votes), '[]'::jsonb
    ) as winners
    from option_scores group by theme_id
  ), participant_wins as (
    select nominee_id, count(distinct theme_id) as wins
    from option_scores
    where nominee_id is not null and votes > 0 and votes = top_votes
    group by nominee_id
  ), ranked_participants as (
    select p.id, p.name, w.wins, rank() over (order by w.wins desc) as position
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
        'id', id, 'name', name, 'wins', wins, 'position', position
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

revoke execute on function
  public.awards_set_display_name(text, text),
  public.awards_create_theme_by_ids(text, text, text, integer, uuid[], text[])
from public, anon, authenticated;

grant execute on function
  public.awards_set_display_name(text, text),
  public.awards_create_theme_by_ids(text, text, text, integer, uuid[], text[])
to service_role;
