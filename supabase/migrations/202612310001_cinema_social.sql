-- Dados sociais da apresentação: histórico diário do Queridômetro e ações recebidas por convidado.
-- Tudo agregado: nunca expõe quem deu cada emoji ou ação.
create function public.awards_cinema_social(p_session_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  if awards_private.session_participant(p_session_hash) is null then
    return null;
  end if;

  return jsonb_build_object(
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
  );
end;
$$;

revoke execute on function public.awards_cinema_social(text) from public, anon, authenticated;
grant execute on function public.awards_cinema_social(text) to service_role;
