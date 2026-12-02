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
          'authorPhotoId', author_photo.id, 'selectedOptionId', v.option_id,
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', o.id, 'label', o.label, 'freeNameCollision', o.free_name_collision,
              'nomineeId', o.nominee_id, 'photoId', nominee_photo.id)
              order by o.position), '[]'::jsonb)
            from awards_private.current_options o
            left join awards_private.participant_photos nominee_photo on nominee_photo.participant_id = o.nominee_id
            where o.theme_id = t.id
          )
        ) order by t.created_at desc, t.id), '[]'::jsonb)
        from awards_private.themes t
        join awards_private.participants p on p.id = t.author_id
        left join awards_private.participant_photos author_photo on author_photo.participant_id = p.id
        left join awards_private.votes v on v.theme_id = t.id and v.voter_id = v_viewer
      )
    );
  end if;

  with option_votes as (
    select o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position,
      nominee_photo.id as photo_id, count(v.voter_id) as votes
    from awards_private.current_options o
    left join awards_private.participant_photos nominee_photo on nominee_photo.participant_id = o.nominee_id
    left join awards_private.votes v on v.theme_id = o.theme_id and v.option_id = o.id
    group by o.id, o.theme_id, o.nominee_id, o.label, o.free_name_collision, o.position, nominee_photo.id
  ), option_scores as (
    select *, max(votes) over (partition by theme_id) as top_votes
    from option_votes
  ), theme_outcomes as (
    select theme_id, sum(votes) as total_votes, coalesce(
      jsonb_agg(jsonb_build_object(
        'id', id, 'label', label, 'freeNameCollision', free_name_collision,
        'nomineeId', nominee_id, 'photoId', photo_id, 'votes', votes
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
    select t.id, t.title, t.description, p.name as author, author_photo.id as author_photo_id, o.winners, o.total_votes,
      coalesce(h.votes, 0) as highlight_votes,
      case when h.votes > 0 then rank() over (order by h.votes desc nulls last) end
        as highlight_position
    from awards_private.themes t
    join awards_private.participants p on p.id = t.author_id
    left join awards_private.participant_photos author_photo on author_photo.participant_id = p.id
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
        'id', id, 'title', title, 'description', description, 'author', author, 'authorPhotoId', author_photo_id,
        'winners', winners, 'totalVotes', total_votes,
        'highlightVotes', highlight_votes, 'highlightPosition', highlight_position
      ) order by highlight_votes desc, title, id), '[]'::jsonb) from ranked_themes
    )
  ) into v_content;

  return v_common || v_content;
end;
$$;
