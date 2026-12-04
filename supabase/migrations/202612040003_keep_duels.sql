-- Duelos com votos ficam guardados para os resultados: só dá para excluir duelos sem votos.
create or replace function public.awards_delete_duel(p_session_hash text, p_duel uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;
  if exists (select 1 from awards_private.duel_votes where duel_id = p_duel) then
    return 'has_votes';
  end if;
  delete from awards_private.duels where id = p_duel and author_id = v_viewer;
  return case when found then 'ok' else 'not_found' end;
end;
$$;
