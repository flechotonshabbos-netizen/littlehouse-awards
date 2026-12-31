-- Apresentação pública: depois da revelação, qualquer pessoa com o link pode assistir sem login.
-- Só dados agregados (os mesmos da apresentação dos convidados), nunca quem votou em quê.

create function awards_private.revealed()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select clock_timestamp() >= reveal_at from awards_private.schedule
$$;

create function public.awards_public_cinema()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_schedule awards_private.schedule%rowtype;
begin
  select * into strict v_schedule from awards_private.schedule;
  if clock_timestamp() < v_schedule.reveal_at then
    return null;
  end if;

  return jsonb_build_object(
    'revealAt', v_schedule.reveal_at,
    'results', awards_private.results(v_schedule.ceremony_date, false),
    'duels', (
      select coalesce(jsonb_agg(item order by (item->>'closed')::boolean, item->>'createdAt' desc), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'id', d.id, 'title', d.title, 'auto', d.auto, 'mine', false,
          'endsOn', d.ends_on, 'endsAt', awards_private.duel_ends_at(d.ends_on),
          'closed', awards_private.duel_ends_at(d.ends_on) <= clock_timestamp(),
          'createdAt', d.created_at, 'myVote', null,
          'a', jsonb_build_object('label', d.option_a, 'participantId', d.participant_a,
            'photoId', pa.id, 'votes', coalesce(tally.a, 0)),
          'b', jsonb_build_object('label', d.option_b, 'participantId', d.participant_b,
            'photoId', pb.id, 'votes', coalesce(tally.b, 0))
        ) as item
        from awards_private.duels d
        left join awards_private.participant_photos pa on pa.participant_id = d.participant_a
        left join awards_private.participant_photos pb on pb.participant_id = d.participant_b
        left join lateral (
          select count(*) filter (where side = 'a') as a, count(*) filter (where side = 'b') as b
          from awards_private.duel_votes where duel_id = d.id
        ) tally on true
      ) rows
    ),
    'queridometro', (
      select coalesce(jsonb_agg(entry order by
        (entry->'counts'->>'heart')::integer desc,
        ((entry->>'negative')::integer) asc, entry->>'name'), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'id', p.id, 'name', p.name, 'photoId', photo.id,
          'counts', coalesce(stats.counts, '{}'::jsonb) || jsonb_build_object('heart', coalesce(stats.hearts, 0)),
          'negative', coalesce(stats.negative, 0)
        ) as entry
        from awards_private.participants p
        left join awards_private.participant_photos photo on photo.participant_id = p.id
        left join lateral (
          select
            (select jsonb_object_agg(emoji, total) from (
              select emoji, count(*) as total from awards_private.queridometro_votes
              where receiver_id = p.id group by emoji
            ) c) as counts,
            (select count(*) from awards_private.queridometro_votes
              where receiver_id = p.id and emoji = 'heart') as hearts,
            (select count(*) from awards_private.queridometro_votes
              where receiver_id = p.id and emoji <> 'heart') as negative
        ) stats on true
      ) rows
    ),
    'social', jsonb_build_object(
      'days', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'day', d.day, 'givers', d.givers, 'counts', d.counts
        ) order by d.day), '[]'::jsonb)
        from (
          select v.day,
            (select count(distinct giver_id) from awards_private.queridometro_votes where day = v.day) as givers,
            (select jsonb_object_agg(r.receiver_id, r.counts) from (
              select receiver_id, jsonb_object_agg(emoji, total) as counts from (
                select receiver_id, emoji, count(*) as total
                from awards_private.queridometro_votes where day = v.day
                group by receiver_id, emoji
              ) e group by receiver_id
            ) r) as counts
          from (select distinct day from awards_private.queridometro_votes) v
        ) d
      ),
      'guests', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'photoId', photo.id,
          'actionCounts', coalesce(actions.counts, '{}'::jsonb),
          'likeCount', coalesce(likes.total, 0)
        ) order by p.name), '[]'::jsonb)
        from awards_private.participants p
        left join awards_private.participant_photos photo on photo.participant_id = p.id
        left join lateral (
          select jsonb_object_agg(action, total) as counts
          from awards_private.guest_slap_totals where guest_id = p.id and total > 0
        ) actions on true
        left join lateral (
          select count(*) as total from awards_private.photo_likes l where l.photo_id = photo.id
        ) likes on true
      )
    )
  );
end;
$$;

-- Fotos dos convidados visíveis sem login, só depois da revelação.
create function public.awards_public_avatar_visible(p_photo_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select awards_private.revealed()
    and exists (select 1 from awards_private.participant_photos where id = p_photo_id)
$$;

revoke execute on function awards_private.revealed() from public, anon, authenticated;
revoke execute on function public.awards_public_cinema() from public, anon, authenticated;
revoke execute on function public.awards_public_avatar_visible(uuid) from public, anon, authenticated;
grant execute on function public.awards_public_cinema() to service_role;
grant execute on function public.awards_public_avatar_visible(uuid) to service_role;
