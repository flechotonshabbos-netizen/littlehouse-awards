-- Queridômetro anônimo: o quadro mostra só os emojis recebidos, nunca quem os deu.
create or replace function public.awards_queridometro(p_session_hash text, p_day date)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_today date := awards_private.today();
  v_day date;
begin
  if v_viewer is null then
    return null;
  end if;
  v_day := least(coalesce(p_day, v_today), v_today);

  return jsonb_build_object(
    'viewer', (select jsonb_build_object('id', id, 'name', name, 'isOrganizer', slug = 'robert')
      from awards_private.participants where id = v_viewer),
    'today', v_today,
    'day', v_day,
    'previousDay', (select max(day) from awards_private.queridometro_votes where day < v_day),
    'nextDay', (select min(day) from awards_private.queridometro_votes where day > v_day and day <= v_today),
    'guests', (
      select coalesce(jsonb_agg(entry order by
        (entry->'counts'->>'heart')::integer desc,
        ((entry->>'negative')::integer) asc, entry->>'name'), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'id', p.id, 'name', p.name, 'photoId', photo.id, 'mine', mine.emoji,
          'counts', coalesce(stats.counts, '{}'::jsonb) || jsonb_build_object('heart', coalesce(stats.hearts, 0)),
          'negative', coalesce(stats.negative, 0)
        ) as entry
        from awards_private.participants p
        left join awards_private.participant_photos photo on photo.participant_id = p.id
        left join awards_private.queridometro_votes mine
          on mine.day = v_day and mine.giver_id = v_viewer and mine.receiver_id = p.id
        left join lateral (
          select
            (select jsonb_object_agg(emoji, total) from (
              select emoji, count(*) as total from awards_private.queridometro_votes
              where day = v_day and receiver_id = p.id group by emoji
            ) c) as counts,
            (select count(*) from awards_private.queridometro_votes
              where day = v_day and receiver_id = p.id and emoji = 'heart') as hearts,
            (select count(*) from awards_private.queridometro_votes
              where day = v_day and receiver_id = p.id and emoji <> 'heart') as negative
        ) stats on true
      ) rows
    )
  );
end;
$$;

-- Total de todos os dias, exibido nos resultados.
create function public.awards_queridometro_totals(p_session_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  if awards_private.session_participant(p_session_hash) is null then
    return null;
  end if;

  return (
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
  );
end;
$$;

revoke execute on function public.awards_queridometro_totals(text) from public, anon, authenticated;
grant execute on function public.awards_queridometro_totals(text) to service_role;
