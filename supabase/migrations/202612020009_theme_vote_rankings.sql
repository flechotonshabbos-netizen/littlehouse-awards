create or replace function awards_private.results(p_ceremony_date date, p_simulated boolean)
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
    ) as winners, coalesce(
      jsonb_agg(jsonb_build_object(
        'id', id, 'label', label, 'freeNameCollision', free_name_collision,
        'nomineeId', nominee_id, 'photoId', photo_id, 'votes', votes
      ) order by votes desc, position, id) filter (where votes > 0), '[]'::jsonb
    ) as option_results
    from option_scores group by theme_id
  ), participant_totals as (
    select nominee_id, sum(votes) as votes,
      count(distinct theme_id) filter (where votes > 0 and votes = top_votes) as wins
    from option_scores
    where nominee_id is not null
    group by nominee_id
  ), ranked_participants as (
    select p.id, p.name, photo.id as photo_id,
      coalesce(t.wins, 0) as wins, coalesce(t.votes, 0) as votes,
      rank() over (order by coalesce(t.wins, 0) desc) as position,
      rank() over (order by coalesce(t.votes, 0) desc) as vote_position
    from awards_private.participants p
    left join participant_totals t on t.nominee_id = p.id
    left join awards_private.participant_photos photo on photo.participant_id = p.id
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
      coalesce(o.option_results, '[]'::jsonb) as option_results,
      coalesce(o.total_votes, 0) as total_votes, coalesce(r.score, 0) as relevance_score,
      rank() over (order by coalesce(r.score, 0) desc) as relevance_position
    from awards_private.themes t
    left join theme_outcomes o on o.theme_id = t.id
    left join relevance_totals r on r.theme_id = t.id
  )
  select jsonb_build_object(
    'ceremonyDate', p_ceremony_date,
    'ranking', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'photoId', photo_id, 'wins', wins, 'position', position
      ) order by position, name, id), '[]'::jsonb)
      from ranked_participants
    ),
    'mostVoted', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'photoId', photo_id, 'votes', votes, 'position', vote_position
      ) order by vote_position, name, id), '[]'::jsonb)
      from ranked_participants
    ),
    'results', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'title', title, 'description', description, 'winners', winners,
        'optionResults', option_results, 'totalVotes', total_votes, 'relevanceScore', relevance_score, 'relevancePosition', relevance_position
      ) order by relevance_score desc, title, id), '[]'::jsonb)
      from ranked_themes
    )
  )
$$;
