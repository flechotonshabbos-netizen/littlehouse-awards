create function public.awards_guest_results(p_session_hash text, p_preview boolean)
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
    'now', v_now, 'revealAt', v_schedule.reveal_at
  ) into v_common from awards_private.participants where id = v_viewer;

  if v_now >= v_schedule.reveal_at then
    return v_common || jsonb_build_object('mode', 'revealed')
      || awards_private.results(v_schedule.ceremony_date, false);
  end if;

  if p_preview then
    return v_common || jsonb_build_object('mode', 'simulated')
      || (awards_private.results(null::date, true) - 'ceremonyDate');
  end if;

  return v_common || jsonb_build_object('mode', 'locked');
end;
$$;

revoke execute on function public.awards_guest_results(text, boolean) from public, anon, authenticated;
grant execute on function public.awards_guest_results(text, boolean) to service_role;
