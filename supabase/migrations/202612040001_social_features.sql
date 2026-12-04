-- Comentários e reações em temas, duelos, queridômetro e novas ações entre convidados.

------------------------------------------------------------------ Comentários e reações
create table awards_private.theme_comments (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references awards_private.themes (id) on delete cascade,
  author_id uuid not null references awards_private.participants (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default clock_timestamp()
);
create index theme_comments_theme on awards_private.theme_comments (theme_id, created_at);

create table awards_private.theme_reactions (
  theme_id uuid not null references awards_private.themes (id) on delete cascade,
  participant_id uuid not null references awards_private.participants (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 20 and emoji !~ '[[:alnum:][:space:]]'),
  primary key (theme_id, participant_id, emoji)
);

alter table awards_private.theme_comments enable row level security;
alter table awards_private.theme_reactions enable row level security;

create function public.awards_theme_social(p_session_hash text)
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
      )
    )), '{}'::jsonb)
    from awards_private.themes t
  ));
end;
$$;

create function public.awards_add_theme_comment(p_session_hash text, p_theme uuid, p_body text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;
  if char_length(v_body) not between 1 and 300 then
    return 'invalid';
  end if;
  if (select reveal_at from awards_private.schedule) <= clock_timestamp() then
    return 'closed';
  end if;
  if not exists (select 1 from awards_private.themes where id = p_theme) then
    return 'not_found';
  end if;
  if exists (
    select 1 from awards_private.theme_comments
    where author_id = v_viewer and created_at > clock_timestamp() - interval '3 seconds'
  ) then
    return 'limited';
  end if;
  if (select count(*) from awards_private.theme_comments
      where theme_id = p_theme and author_id = v_viewer) >= 20 then
    return 'limited';
  end if;

  insert into awards_private.theme_comments (theme_id, author_id, body) values (p_theme, v_viewer, v_body);
  return 'ok';
end;
$$;

create function public.awards_delete_theme_comment(p_session_hash text, p_comment uuid)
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
  delete from awards_private.theme_comments where id = p_comment and author_id = v_viewer;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

create function public.awards_toggle_theme_reaction(p_session_hash text, p_theme uuid, p_emoji text)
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
  if p_emoji is null or char_length(p_emoji) not between 1 and 20 or p_emoji ~ '[[:alnum:][:space:]]' then
    return 'invalid';
  end if;
  if (select reveal_at from awards_private.schedule) <= clock_timestamp() then
    return 'closed';
  end if;
  if not exists (select 1 from awards_private.themes where id = p_theme) then
    return 'not_found';
  end if;

  delete from awards_private.theme_reactions
  where theme_id = p_theme and participant_id = v_viewer and emoji = p_emoji;
  if not found then
    if (select count(*) from awards_private.theme_reactions
        where theme_id = p_theme and participant_id = v_viewer) >= 10 then
      return 'limited';
    end if;
    insert into awards_private.theme_reactions (theme_id, participant_id, emoji)
    values (p_theme, v_viewer, p_emoji) on conflict do nothing;
  end if;
  return 'ok';
end;
$$;

------------------------------------------------------------------ Duelos
create table awards_private.duels (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 100),
  author_id uuid references awards_private.participants (id) on delete set null,
  auto boolean not null default false,
  option_a text not null check (char_length(option_a) between 1 and 40),
  option_b text not null check (char_length(option_b) between 1 and 40),
  participant_a uuid references awards_private.participants (id) on delete set null,
  participant_b uuid references awards_private.participants (id) on delete set null,
  -- Nulo significa que o duelo termina na revelação dos resultados.
  ends_on date check (ends_on <= date '2026-12-31'),
  created_on date not null,
  created_at timestamptz not null default clock_timestamp(),
  check (lower(option_a) <> lower(option_b))
);
create index duels_created_on on awards_private.duels (created_on);

create table awards_private.duel_votes (
  duel_id uuid not null references awards_private.duels (id) on delete cascade,
  voter_id uuid not null references awards_private.participants (id) on delete cascade,
  side text not null check (side in ('a', 'b')),
  primary key (duel_id, voter_id)
);

alter table awards_private.duels enable row level security;
alter table awards_private.duel_votes enable row level security;

create function awards_private.today()
returns date
language sql stable
set search_path = ''
as $$ select (clock_timestamp() at time zone 'America/Fortaleza')::date $$;

create function awards_private.duel_ends_at(p_ends_on date)
returns timestamptz
language sql stable
set search_path = ''
as $$
  select case when p_ends_on is null then (select reveal_at from awards_private.schedule)
    else ((p_ends_on + 1)::timestamp at time zone 'America/Fortaleza') end
$$;

create function awards_private.ensure_daily_duel()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_today date := awards_private.today();
  v_prompts text[] := array[
    'Quem aguenta mais tempo sem celular?',
    'Quem ganharia numa briga?',
    'Quem é mais provável de dormir no meio da festa?',
    'Quem tem o melhor gosto musical?',
    'Quem é mais enrolado?',
    'Quem gasta mais dinheiro com besteira?',
    'Quem faria o melhor discurso de premiação?',
    'Quem chegaria atrasado no próprio aniversário?',
    'Quem é mais dramático?',
    'Quem sobreviveria mais tempo num reality show?',
    'Quem manda os áudios mais longos?',
    'Quem seria o melhor apresentador do Awards?',
    'Quem tem a risada mais engraçada?',
    'Quem é mais competitivo?',
    'Quem some mais do grupo?'
  ];
  v_a record;
  v_b record;
begin
  if v_today > date '2026-12-31' then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('awards_daily_duel'));
  if exists (select 1 from awards_private.duels where created_on = v_today) then
    return;
  end if;

  select id, name into v_a from awards_private.participants order by random() limit 1;
  select id, name into v_b from awards_private.participants where id <> v_a.id order by random() limit 1;
  if v_a.id is null or v_b.id is null then
    return;
  end if;

  insert into awards_private.duels (title, auto, option_a, option_b, participant_a, participant_b, ends_on, created_on)
  values (
    v_prompts[1 + floor(random() * array_length(v_prompts, 1))::integer], true,
    v_a.name, v_b.name, v_a.id, v_b.id, least(v_today + 1, date '2026-12-31'), v_today
  );
end;
$$;

create function public.awards_duels(p_session_hash text)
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
  perform awards_private.ensure_daily_duel();

  return jsonb_build_object(
    'viewer', (select jsonb_build_object('id', id, 'name', name, 'isOrganizer', slug = 'robert')
      from awards_private.participants where id = v_viewer),
    'now', clock_timestamp(),
    'today', awards_private.today(),
    'revealAt', (select reveal_at from awards_private.schedule),
    'guests', (select coalesce(jsonb_agg(name order by name), '[]'::jsonb) from awards_private.participants),
    'duels', (
      select coalesce(jsonb_agg(item order by (item->>'closed')::boolean, item->>'createdAt' desc), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'id', d.id, 'title', d.title, 'auto', d.auto, 'mine', d.author_id = v_viewer,
          'endsOn', d.ends_on, 'endsAt', awards_private.duel_ends_at(d.ends_on),
          'closed', awards_private.duel_ends_at(d.ends_on) <= clock_timestamp(),
          'createdAt', d.created_at, 'myVote', mine.side,
          'a', jsonb_build_object('label', d.option_a, 'participantId', d.participant_a,
            'photoId', pa.id, 'votes', coalesce(tally.a, 0)),
          'b', jsonb_build_object('label', d.option_b, 'participantId', d.participant_b,
            'photoId', pb.id, 'votes', coalesce(tally.b, 0))
        ) as item
        from awards_private.duels d
        left join awards_private.participant_photos pa on pa.participant_id = d.participant_a
        left join awards_private.participant_photos pb on pb.participant_id = d.participant_b
        left join awards_private.duel_votes mine on mine.duel_id = d.id and mine.voter_id = v_viewer
        left join lateral (
          select count(*) filter (where side = 'a') as a, count(*) filter (where side = 'b') as b
          from awards_private.duel_votes where duel_id = d.id
        ) tally on true
      ) rows
    )
  );
end;
$$;

create function public.awards_create_duel(
  p_session_hash text, p_title text, p_option_a text, p_option_b text, p_ends_on date, p_at_reveal boolean
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  v_a text := btrim(regexp_replace(coalesce(p_option_a, ''), '\s+', ' ', 'g'));
  v_b text := btrim(regexp_replace(coalesce(p_option_b, ''), '\s+', ' ', 'g'));
  v_today date := awards_private.today();
  v_ends date;
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;
  if char_length(v_title) not between 3 and 100 or char_length(v_a) not between 1 and 40
    or char_length(v_b) not between 1 and 40 or lower(v_a) = lower(v_b) then
    return 'invalid';
  end if;

  if p_at_reveal is true then
    v_ends := null;
    if (select reveal_at from awards_private.schedule) <= clock_timestamp() then
      return 'date';
    end if;
  else
    v_ends := p_ends_on;
    if v_ends is null or v_ends < v_today or v_ends > date '2026-12-31' then
      return 'date';
    end if;
  end if;

  if (select count(*) from awards_private.duels
      where author_id = v_viewer and created_at > clock_timestamp() - interval '24 hours') >= 5 then
    return 'limited';
  end if;

  insert into awards_private.duels (title, author_id, option_a, option_b, participant_a, participant_b, ends_on, created_on)
  values (
    v_title, v_viewer, v_a, v_b,
    (select id from awards_private.participants where lower(name) = lower(v_a)),
    (select id from awards_private.participants where lower(name) = lower(v_b)),
    v_ends, v_today
  );
  return 'ok';
end;
$$;

create function public.awards_vote_duel(p_session_hash text, p_duel uuid, p_side text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_ends date;
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;
  if p_side not in ('a', 'b') then
    return 'invalid';
  end if;
  select ends_on into v_ends from awards_private.duels where id = p_duel;
  if not found then
    return 'not_found';
  end if;
  if awards_private.duel_ends_at(v_ends) <= clock_timestamp() then
    return 'closed';
  end if;

  insert into awards_private.duel_votes (duel_id, voter_id, side) values (p_duel, v_viewer, p_side)
  on conflict (duel_id, voter_id) do update set side = excluded.side;
  return 'ok';
end;
$$;

create function public.awards_delete_duel(p_session_hash text, p_duel uuid)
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
  delete from awards_private.duels where id = p_duel and author_id = v_viewer;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

------------------------------------------------------------------ Queridômetro
create table awards_private.queridometro_votes (
  day date not null,
  giver_id uuid not null references awards_private.participants (id) on delete cascade,
  receiver_id uuid not null references awards_private.participants (id) on delete cascade,
  emoji text not null check (emoji in
    ('heart', 'plant', 'snake', 'bag', 'vomit', 'bomb', 'cookie', 'broken')),
  primary key (day, giver_id, receiver_id),
  check (giver_id <> receiver_id)
);
create index queridometro_receiver on awards_private.queridometro_votes (day, receiver_id);
alter table awards_private.queridometro_votes enable row level security;

create function public.awards_queridometro(p_session_hash text, p_day date)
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
          'negative', coalesce(stats.negative, 0),
          'givers', coalesce(stats.givers, '{}'::jsonb)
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
              where day = v_day and receiver_id = p.id and emoji <> 'heart') as negative,
            (select jsonb_object_agg(emoji, names) from (
              select v.emoji, jsonb_agg(g.name order by g.name) as names
              from awards_private.queridometro_votes v
              join awards_private.participants g on g.id = v.giver_id
              where v.day = v_day and v.receiver_id = p.id group by v.emoji
            ) n) as givers
        ) stats on true
      ) rows
    )
  );
end;
$$;

create function public.awards_set_queridometro(p_session_hash text, p_votes jsonb)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_today date := awards_private.today();
  v_count integer;
begin
  if v_viewer is null then
    return 'unauthorized';
  end if;
  if jsonb_typeof(p_votes) is distinct from 'array' or jsonb_array_length(p_votes) not between 1 and 40 or exists (
    select 1 from jsonb_array_elements(p_votes) entry
    where jsonb_typeof(entry) <> 'object'
      or coalesce(entry->>'guestId', '') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or coalesce(entry->>'emoji', '') not in ('heart', 'plant', 'snake', 'bag', 'vomit', 'bomb', 'cookie', 'broken')
  ) then
    return 'invalid';
  end if;

  select count(distinct (entry->>'guestId')::uuid) into v_count from jsonb_array_elements(p_votes) entry;
  if v_count <> jsonb_array_length(p_votes) or exists (
    select 1 from jsonb_array_elements(p_votes) entry
    where (entry->>'guestId')::uuid = v_viewer
      or not exists (select 1 from awards_private.participants where id = (entry->>'guestId')::uuid)
  ) then
    return 'invalid';
  end if;

  insert into awards_private.queridometro_votes (day, giver_id, receiver_id, emoji)
  select v_today, v_viewer, (entry->>'guestId')::uuid, entry->>'emoji'
  from jsonb_array_elements(p_votes) entry
  on conflict (day, giver_id, receiver_id) do update set emoji = excluded.emoji;
  return 'ok';
end;
$$;

------------------------------------------------------------------ Ações entre convidados
alter table awards_private.guest_slap_totals
  add column action text not null default 'slap' check (action in ('slap', 'finger', 'kiss', 'kick', 'hug'));
alter table awards_private.guest_slap_totals drop constraint guest_slap_totals_pkey;
alter table awards_private.guest_slap_totals add primary key (guest_id, action);

create or replace function public.awards_guest_list(p_session_hash text, p_admin boolean, p_unlock_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_guests jsonb;
begin
  if v_viewer is null or (p_admin is true
    and awards_private.organizer_expiration(p_session_hash, p_unlock_hash) is null) then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'name', p.name, 'photoId', photo.id,
    'actionCounts', coalesce(actions.counts, '{}'::jsonb),
    'likeCount', coalesce(likes.total, 0),
    'liked', coalesce(likes.mine, false),
    'canSeed', p_admin is true and not p.avatar_claimed
  ) order by (p.id = v_viewer) desc, p.name), '[]'::jsonb)
  into v_guests
  from awards_private.participants p
  left join awards_private.participant_photos photo on photo.participant_id = p.id
  left join lateral (
    select jsonb_object_agg(action, total) as counts
    from awards_private.guest_slap_totals where guest_id = p.id
  ) actions on true
  left join lateral (
    select count(*) as total, bool_or(l.liker_id = v_viewer) as mine
    from awards_private.photo_likes l where l.photo_id = photo.id
  ) likes on true;

  return jsonb_build_object(
    'viewer', (select jsonb_build_object('id', id, 'name', name, 'isOrganizer', slug = 'robert')
      from awards_private.participants where id = v_viewer),
    'guests', v_guests
  );
end;
$$;

create or replace function public.awards_send_guest_slaps(
  p_session_hash text, p_viewer_id uuid, p_batch_id uuid, p_taps jsonb
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_now timestamptz;
  v_today date;
  v_wait_ms integer;
  v_status text := 'ok';
  v_guest_ids uuid[];
  v_actions text[];
  v_counts integer[];
  v_total integer;
begin
  if v_viewer is null or v_viewer is distinct from p_viewer_id then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  if p_batch_id is null or jsonb_typeof(p_taps) is distinct from 'array' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if jsonb_array_length(p_taps) not between 1 and 20 or exists (
    select 1 from jsonb_array_elements(p_taps) entry
    where jsonb_typeof(entry) <> 'object'
      or coalesce(entry->>'guestId', '') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or coalesce(entry->>'action', 'slap') not in ('slap', 'finger', 'kiss', 'kick', 'hug')
      or jsonb_typeof(entry->'count') is distinct from 'number'
      or coalesce(entry->>'count', '') !~ '^([1-9]|1[0-9]|20)$'
  ) then
    return jsonb_build_object('status', 'invalid');
  end if;

  select array_agg(tap.guest_id order by tap.guest_id, tap.action),
    array_agg(tap.action order by tap.guest_id, tap.action),
    array_agg(tap.count order by tap.guest_id, tap.action), sum(tap.count)::integer
  into v_guest_ids, v_actions, v_counts, v_total
  from (
    select (entry->>'guestId')::uuid as guest_id, coalesce(entry->>'action', 'slap') as action,
      (entry->>'count')::integer as count
    from jsonb_array_elements(p_taps) entry
  ) tap;

  if v_total > 20 or v_viewer = any(v_guest_ids) or (
    select count(*) from (select distinct g, a from unnest(v_guest_ids, v_actions) as t(g, a)) d
  ) <> cardinality(v_guest_ids) or (
    select count(distinct g) from unnest(v_guest_ids) as t(g)
  ) <> (select count(*) from awards_private.participants where id = any(v_guest_ids)) then
    return jsonb_build_object('status', 'invalid');
  end if;

  -- Receipt IDs have no participant or recipient columns.
  if exists (select 1 from awards_private.guest_slap_receipts where batch_id = p_batch_id) then
    v_status := 'duplicate';
  else
    v_now := clock_timestamp();
    insert into awards_private.guest_slap_limits as limits (participant_id, next_batch_at)
      values (v_viewer, v_now + interval '3 seconds')
      on conflict (participant_id) do update set next_batch_at = excluded.next_batch_at
      where limits.next_batch_at <= v_now;

    if not found then
      if exists (select 1 from awards_private.guest_slap_receipts where batch_id = p_batch_id) then
        v_status := 'duplicate';
      else
        select greatest(1, ceil(extract(epoch from (next_batch_at - clock_timestamp())) * 1000)::integer)
          into v_wait_ms from awards_private.guest_slap_limits where participant_id = v_viewer;
        return jsonb_build_object('status', 'limited', 'retryAfterMs', v_wait_ms);
      end if;
    end if;

    if v_status = 'ok' then
      v_today := (v_now at time zone 'UTC')::date;
      insert into awards_private.guest_slap_receipts (batch_id, expires_on)
        values (p_batch_id, v_today + 3) on conflict do nothing;

      if found then
        insert into awards_private.guest_slap_totals as totals (guest_id, action, total)
          select guest_id, action, count from unnest(v_guest_ids, v_actions, v_counts) as tap(guest_id, action, count)
          order by guest_id, action
          on conflict (guest_id, action) do update set total = totals.total + excluded.total;

        delete from awards_private.guest_slap_receipts where batch_id in (
          select batch_id from awards_private.guest_slap_receipts
          where expires_on <= v_today order by expires_on limit 32 for update skip locked
        );
      else
        v_status := 'duplicate';
      end if;
    end if;
  end if;

  return jsonb_build_object('status', v_status, 'totals', (
    select jsonb_agg(jsonb_build_object('guestId', totals.guest_id, 'action', totals.action, 'count', totals.total))
    from awards_private.guest_slap_totals totals
    where totals.guest_id = any(v_guest_ids)
  ));
end;
$$;

------------------------------------------------------------------ Permissões
revoke execute on function
  public.awards_theme_social(text),
  public.awards_add_theme_comment(text, uuid, text),
  public.awards_delete_theme_comment(text, uuid),
  public.awards_toggle_theme_reaction(text, uuid, text),
  public.awards_duels(text),
  public.awards_create_duel(text, text, text, text, date, boolean),
  public.awards_vote_duel(text, uuid, text),
  public.awards_delete_duel(text, uuid),
  public.awards_queridometro(text, date),
  public.awards_set_queridometro(text, jsonb)
from public, anon, authenticated;

grant execute on function
  public.awards_theme_social(text),
  public.awards_add_theme_comment(text, uuid, text),
  public.awards_delete_theme_comment(text, uuid),
  public.awards_toggle_theme_reaction(text, uuid, text),
  public.awards_duels(text),
  public.awards_create_duel(text, text, text, text, date, boolean),
  public.awards_vote_duel(text, uuid, text),
  public.awards_delete_duel(text, uuid),
  public.awards_queridometro(text, date),
  public.awards_set_queridometro(text, jsonb)
to service_role;

revoke execute on function
  awards_private.today(),
  awards_private.duel_ends_at(date),
  awards_private.ensure_daily_duel()
from public, anon, authenticated, service_role;
