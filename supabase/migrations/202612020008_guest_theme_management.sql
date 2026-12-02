create function awards_private.save_theme(
  p_session_hash text, p_theme uuid, p_title text, p_description text,
  p_nominee_count integer, p_nominee_ids uuid[], p_free_options text[]
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_author uuid := awards_private.session_participant(p_session_hash);
  v_theme uuid;
  v_close_at timestamptz;
  v_title text := regexp_replace(p_title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_description text := nullif(regexp_replace(p_description, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  v_free_options text[];
  v_edit_options boolean := p_theme is null or p_nominee_count is not null
    or p_nominee_ids is not null or p_free_options is not null;
begin
  if v_author is null then
    return 'unauthorized';
  end if;

  if v_title is null or char_length(v_title) not between 1 and 100 or char_length(v_description) > 500 then
    return 'invalid';
  end if;

  if v_edit_options then
    if p_nominee_count is null or p_nominee_count not between 0 and 17
      or p_nominee_ids is null or cardinality(p_nominee_ids) <> p_nominee_count
      or (select count(*) from awards_private.participants where id = any(p_nominee_ids))
        <> p_nominee_count then
      return 'nominees';
    end if;

    if p_free_options is null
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
  end if;

  if p_theme is null then
    if not awards_private.voting_open() then
      return 'closed';
    end if;

    insert into awards_private.themes (title, description, author_id)
    values (v_title, v_description, v_author) returning id into v_theme;
  else
    -- Writers of ballots take a shared schedule lock. Holding its exclusive lock
    -- keeps the options and any existing votes consistent during an edit.
    select close_at into strict v_close_at from awards_private.schedule where singleton for update;
    if clock_timestamp() >= v_close_at then
      return 'closed';
    end if;

    select id into v_theme from awards_private.themes where id = p_theme and author_id = v_author;
    if not found then
      return 'not_found';
    end if;
    if v_edit_options and (
      exists (select 1 from awards_private.votes where theme_id = v_theme)
      or exists (select 1 from awards_private.relevance_votes where theme_id = v_theme)
    ) then
      return 'options_locked';
    end if;

    update awards_private.themes set title = v_title, description = v_description where id = v_theme;
    if not v_edit_options then
      return 'ok';
    end if;
    delete from awards_private.options where theme_id = v_theme;
  end if;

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

create or replace function public.awards_create_theme_by_ids(
  p_session_hash text, p_title text, p_description text,
  p_nominee_count integer, p_nominee_ids uuid[], p_free_options text[]
)
returns text
language sql security definer
set search_path = ''
as $$
  select awards_private.save_theme(
    p_session_hash, null, p_title, p_description, p_nominee_count, p_nominee_ids, p_free_options
  )
$$;

create function public.awards_update_own_theme(
  p_session_hash text, p_theme uuid, p_title text, p_description text,
  p_nominee_count integer, p_nominee_ids uuid[], p_free_options text[]
)
returns text
language sql security definer
set search_path = ''
as $$
  select case when p_theme is null then 'invalid' else awards_private.save_theme(
    p_session_hash, p_theme, p_title, p_description, p_nominee_count, p_nominee_ids, p_free_options
  ) end
$$;

create function public.awards_delete_own_theme(p_session_hash text, p_theme uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_author uuid := awards_private.session_participant(p_session_hash);
  v_close_at timestamptz;
begin
  if v_author is null then
    return 'unauthorized';
  end if;

  select close_at into strict v_close_at from awards_private.schedule where singleton for update;
  if clock_timestamp() >= v_close_at then
    return 'closed';
  end if;
  if not exists (select 1 from awards_private.themes where id = p_theme and author_id = v_author) then
    return 'not_found';
  end if;

  delete from awards_private.votes where theme_id = p_theme;
  delete from awards_private.options where theme_id = p_theme;
  delete from awards_private.themes where id = p_theme;

  return 'ok';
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

  if v_now >= v_schedule.reveal_at then
    return v_common || jsonb_build_object('phase', 'revealed')
      || awards_private.results(v_schedule.ceremony_date, false);
  end if;

  return v_common || jsonb_build_object(
    'phase', case when v_now < v_schedule.close_at then 'open' else 'waiting' end,
    'nominees', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]'::jsonb)
      from awards_private.participants
    ),
    'themes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'description', t.description, 'selectedOptionId', v.option_id,
        'relevanceScore', coalesce(scores.score, 0), 'myRelevanceVote', coalesce(r.value, 0),
        'options', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', o.id, 'label', o.label, 'freeNameCollision', o.free_name_collision,
            'nomineeId', o.nominee_id, 'photoId', photo.id
          ) order by o.position), '[]'::jsonb)
          from awards_private.current_options o
          left join awards_private.participant_photos photo on photo.participant_id = o.nominee_id
          where o.theme_id = t.id
        )
      ) || case when v_now < v_schedule.close_at and t.author_id = v_viewer then jsonb_build_object(
          'editOptions', not exists (select 1 from awards_private.votes v_all where v_all.theme_id = t.id)
            and not exists (select 1 from awards_private.relevance_votes r_all where r_all.theme_id = t.id)
        ) else '{}'::jsonb end order by t.created_at desc, t.id), '[]'::jsonb)
      from awards_private.themes t
      left join awards_private.votes v on v.theme_id = t.id and v.voter_id = v_viewer
      left join awards_private.relevance_votes r on r.theme_id = t.id and r.voter_id = v_viewer
      left join (
        select theme_id, sum(value) as score from awards_private.relevance_votes group by theme_id
      ) scores on scores.theme_id = t.id
    )
  );
end;
$$;

revoke execute on function awards_private.save_theme(text, uuid, text, text, integer, uuid[], text[])
from public, anon, authenticated, service_role;

revoke execute on function
  public.awards_update_own_theme(text, uuid, text, text, integer, uuid[], text[]),
  public.awards_delete_own_theme(text, uuid)
from public, anon, authenticated;

grant execute on function
  public.awards_update_own_theme(text, uuid, text, text, integer, uuid[], text[]),
  public.awards_delete_own_theme(text, uuid)
to service_role;
