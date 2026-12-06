-- Quantas pessoas ainda faltam votar em cada tema (apenas a contagem).
create or replace function public.awards_theme_social(p_session_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
begin
  if v_viewer is null then
    return null;
  end if;

  return jsonb_build_object('viewerId', v_viewer, 'themes', (
    select coalesce(jsonb_object_agg(t.id::text, jsonb_build_object(
      'comments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', c.id, 'body', c.body,
          'createdAt', c.created_at, 'mine', c.author_id = v_viewer
        ) order by c.created_at), '[]'::jsonb)
        from awards_private.theme_comments c
        where c.theme_id = t.id
      ),
      'reactions', (
        select coalesce(jsonb_object_agg(r.emoji, r.total), '{}'::jsonb)
        from (
          select emoji, count(*) as total from awards_private.theme_reactions
          where theme_id = t.id group by emoji
        ) r
      ),
      'myReactions', (
        select coalesce(jsonb_agg(emoji), '[]'::jsonb)
        from awards_private.theme_reactions where theme_id = t.id and participant_id = v_viewer
      ),
      'pending', (select count(*) from awards_private.participants)
        - (select count(*) from awards_private.votes where theme_id = t.id)
    )), '{}'::jsonb)
    from awards_private.themes t
  ));
end;
$$;
