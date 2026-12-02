create function public.awards_organizer_themes(p_session_hash text, p_unlock_hash text)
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
    'id', t.id,
    'title', t.title,
    'author', p.name,
    'voteCount', (select count(*) from awards_private.votes v where v.theme_id = t.id),
    'highlightVotes', (select count(*) from awards_private.highlight_votes h where h.theme_id = t.id)
  ) order by t.created_at desc, t.id), '[]'::jsonb)
  into v_themes
  from awards_private.themes t
  join awards_private.participants p on p.id = t.author_id;

  return v_themes;
end;
$$;

create function public.awards_delete_theme(
  p_session_hash text, p_unlock_hash text, p_theme uuid
)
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
  delete from awards_private.highlight_votes where theme_id = v_theme;
  delete from awards_private.options where theme_id = v_theme;
  delete from awards_private.themes where id = v_theme;

  return 'ok';
end;
$$;

revoke execute on function
  public.awards_organizer_themes(text, text),
  public.awards_delete_theme(text, text, uuid)
from public, anon, authenticated;

grant execute on function
  public.awards_organizer_themes(text, text),
  public.awards_delete_theme(text, text, uuid)
to service_role;
