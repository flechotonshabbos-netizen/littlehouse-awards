alter table awards_private.highlight_votes rename to relevance_votes;

-- Every existing highlight becomes a positive vote for the same theme.
alter table awards_private.relevance_votes
  add column value smallint not null default 1 check (value in (-1, 1)),
  drop constraint highlight_votes_pkey,
  add primary key (voter_id, theme_id),
  drop constraint highlight_votes_theme_id_fkey,
  add foreign key (theme_id) references awards_private.themes (id) on delete cascade;

alter table awards_private.relevance_votes alter column value drop default;
create index relevance_votes_theme on awards_private.relevance_votes (theme_id);

drop function public.awards_vote_highlight(text, uuid);

create or replace function public.awards_vote(p_session_hash text, p_theme uuid, p_option uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_voter uuid := awards_private.session_participant(p_session_hash);
begin
  if v_voter is null then
    return 'unauthorized';
  end if;
  if not awards_private.voting_open() then
    return 'closed';
  end if;
  if not exists (
    select 1 from awards_private.options where theme_id = p_theme and id = p_option
  ) then
    return 'invalid';
  end if;

  insert into awards_private.votes (voter_id, theme_id, option_id)
  values (v_voter, p_theme, p_option)
  on conflict (voter_id, theme_id) do update set option_id = excluded.option_id;

  return 'ok';
end;
$$;

create function public.awards_set_relevance_vote(p_session_hash text, p_theme uuid, p_value integer)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_voter uuid := awards_private.session_participant(p_session_hash);
begin
  if v_voter is null then
    return 'unauthorized';
  end if;
  if not awards_private.voting_open() then
    return 'closed';
  end if;
  if p_value is null or p_value not in (-1, 0, 1)
    or not exists (select 1 from awards_private.themes where id = p_theme) then
    return 'invalid';
  end if;

  if p_value = 0 then
    delete from awards_private.relevance_votes where voter_id = v_voter and theme_id = p_theme;
  else
    insert into awards_private.relevance_votes (voter_id, theme_id, value)
    values (v_voter, p_theme, p_value)
    on conflict (voter_id, theme_id) do update set value = excluded.value;
  end if;

  return 'ok';
end;
$$;

create function awards_private.results(p_ceremony_date date, p_simulated boolean)
returns jsonb
language sql stable
set search_path = ''
as $$
  with simulated_category_ballots as (
    select distinct on (o.theme_id, p.id) o.theme_id, o.id as option_id
    from awards_private.options o
    cross join awards_private.participants p
    where p_simulated
    order by o.theme_id, p.id, md5(concat('category:', p.id, ':', o.id)), o.id
  ), category_ballots as (
    select theme_id, option_id from awards_private.votes where not p_simulated
    union all
    select theme_id, option_id from simulated_category_ballots
  ), option_votes as (
    select o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position,
      photo.id as photo_id, count(b.option_id) as votes
    from awards_private.current_options o
    left join awards_private.participant_photos photo on photo.participant_id = o.nominee_id
    left join category_ballots b on b.theme_id = o.theme_id and b.option_id = o.id
    group by o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position, photo.id
  ), option_scores as (
    select *, max(votes) over (partition by theme_id) as top_votes
    from option_votes
  ), theme_outcomes as (
    select theme_id, sum(votes) as total_votes, coalesce(
      jsonb_agg(jsonb_build_object(
        'id', id, 'label', label, 'freeNameCollision', free_name_collision,
        'nomineeId', nominee_id, 'photoId', photo_id, 'votes', votes
      ) order by position) filter (where votes > 0 and votes = top_votes), '[]'::jsonb
    ) as winners
    from option_scores group by theme_id
  ), participant_wins as (
    select nominee_id, count(distinct theme_id) as wins
    from option_scores
    where nominee_id is not null and votes > 0 and votes = top_votes
    group by nominee_id
  ), ranked_participants as (
    select p.id, p.name, w.wins, rank() over (order by w.wins desc) as position
    from participant_wins w
    join awards_private.participants p on p.id = w.nominee_id
  ), simulated_relevance_draws as (
    select t.id as theme_id, get_byte(decode(md5(concat('relevance:', p.id, ':', t.id)), 'hex'), 0) % 5 as draw
    from awards_private.themes t
    cross join awards_private.participants p
    where p_simulated
  ), relevance_ballots as (
    select theme_id, value from awards_private.relevance_votes where not p_simulated
    union all
    select theme_id, case when draw < 2 then 1 else -1 end
    from simulated_relevance_draws where draw < 3
  ), relevance_totals as (
    select theme_id, sum(value) as score from relevance_ballots group by theme_id
  ), ranked_themes as (
    select t.id, t.title, t.description, coalesce(o.winners, '[]'::jsonb) as winners,
      coalesce(o.total_votes, 0) as total_votes, coalesce(r.score, 0) as relevance_score,
      case when r.score > 0 then rank() over (order by coalesce(r.score, 0) desc) end as relevance_position
    from awards_private.themes t
    left join theme_outcomes o on o.theme_id = t.id
    left join relevance_totals r on r.theme_id = t.id
  )
  select jsonb_build_object(
    'ceremonyDate', p_ceremony_date,
    'ranking', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'wins', wins, 'position', position
      ) order by position, name, id), '[]'::jsonb)
      from ranked_participants
    ),
    'results', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'title', title, 'description', description, 'winners', winners,
        'totalVotes', total_votes, 'relevanceScore', relevance_score, 'relevancePosition', relevance_position
      ) order by relevance_score desc, title, id), '[]'::jsonb)
      from ranked_themes
    )
  )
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
      ) order by t.created_at desc, t.id), '[]'::jsonb)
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

create function public.awards_organizer_preview(p_session_hash text, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_access jsonb := public.awards_organizer_schedule(p_session_hash, p_unlock_hash);
begin
  if v_access ->> 'status' is distinct from 'unlocked' then
    return null;
  end if;

  return jsonb_build_object(
    'name', v_access -> 'name', 'now', v_access -> 'now',
    'expiresAt', v_access -> 'expiresAt', 'revealAt', v_access -> 'revealAt'
  ) || awards_private.results((v_access ->> 'ceremonyDate')::date, true);
end;
$$;

create or replace function public.awards_organizer_themes(p_session_hash text, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_themes jsonb;
begin
  if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'title', t.title,
    'voteCount', (select count(*) from awards_private.votes v where v.theme_id = t.id),
    'relevanceScore', coalesce((select sum(r.value) from awards_private.relevance_votes r where r.theme_id = t.id), 0)
  ) order by t.created_at desc, t.id), '[]'::jsonb)
  into v_themes
  from awards_private.themes t;

  return v_themes;
end;
$$;

create or replace function public.awards_delete_theme(p_session_hash text, p_unlock_hash text, p_theme uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_close_at timestamptz;
  v_theme uuid;
begin
  if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
    return 'unauthorized';
  end if;

  select close_at into strict v_close_at
  from awards_private.schedule
  where singleton
  for update;

  if awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null then
    return 'unauthorized';
  end if;
  if clock_timestamp() >= v_close_at then
    return 'closed';
  end if;

  select id into v_theme
  from awards_private.themes
  where id = p_theme
  for update;

  if not found then
    return 'not_found';
  end if;

  delete from awards_private.votes where theme_id = v_theme;
  delete from awards_private.options where theme_id = v_theme;
  delete from awards_private.themes where id = v_theme;

  return 'ok';
end;
$$;

revoke execute on function awards_private.results(date, boolean) from public, anon, authenticated, service_role;

revoke execute on function
  public.awards_set_relevance_vote(text, uuid, integer),
  public.awards_organizer_preview(text, text)
from public, anon, authenticated;

grant execute on function
  public.awards_set_relevance_vote(text, uuid, integer),
  public.awards_organizer_preview(text, text)
to service_role;
