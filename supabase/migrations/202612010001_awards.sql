create schema awards_private;
revoke all on schema awards_private from public, anon, authenticated;

create table awards_private.participants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z]{2,}$'),
  name text not null,
  invite_hash text unique check (invite_hash ~ '^[0-9a-f]{64}$')
);

insert into awards_private.participants (slug, name) values
  ('robert', 'Robert'), ('myllena', 'Myllena'), ('ricardo', 'Ricardo'),
  ('beluga', 'Beluga'), ('daniel', 'Daniel'), ('fefe', 'Fefe'),
  ('gaybriel', 'Gaybriel'), ('kayo', 'Kayo'), ('luiz', 'Luiz'),
  ('lore', 'Lore'), ('meris', 'Meris'), ('matheus', 'Matheus'),
  ('baula', 'Baula'), ('paulin', 'Paulin'), ('sara', 'Sara'),
  ('vi', 'Vi'), ('sherman', 'Sherman');

create table awards_private.schedule (
  singleton boolean primary key default true check (singleton),
  close_at timestamptz not null,
  reveal_at timestamptz not null check (reveal_at > close_at)
);

insert into awards_private.schedule (close_at, reveal_at)
values ('2026-12-19 10:00:00-03', '2026-12-19 11:00:00-03');

create table awards_private.sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  participant_id uuid not null references awards_private.participants (id),
  expires_at timestamptz not null
);

create index sessions_participant on awards_private.sessions (participant_id);

create table awards_private.login_limits (
  bucket text primary key,
  failures integer not null,
  expires_at timestamptz not null
);

create table awards_private.themes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  author_id uuid not null references awards_private.participants (id),
  created_at timestamptz not null default clock_timestamp()
);

create table awards_private.options (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references awards_private.themes (id),
  position integer not null,
  label text not null check (char_length(label) between 1 and 80),
  nominee_id uuid references awards_private.participants (id),
  unique (theme_id, position),
  unique (theme_id, id)
);

create table awards_private.votes (
  voter_id uuid not null references awards_private.participants (id),
  theme_id uuid not null,
  option_id uuid not null,
  primary key (voter_id, theme_id),
  foreign key (theme_id, option_id) references awards_private.options (theme_id, id)
);

create index votes_option on awards_private.votes (theme_id, option_id);

create table awards_private.highlight_votes (
  voter_id uuid primary key references awards_private.participants (id),
  theme_id uuid not null references awards_private.themes (id)
);

alter table awards_private.participants enable row level security;
alter table awards_private.schedule enable row level security;
alter table awards_private.sessions enable row level security;
alter table awards_private.login_limits enable row level security;
alter table awards_private.themes enable row level security;
alter table awards_private.options enable row level security;
alter table awards_private.votes enable row level security;
alter table awards_private.highlight_votes enable row level security;

create function awards_private.session_participant(p_session_hash text)
returns uuid
language sql stable
set search_path = ''
as $$
  select participant_id
  from awards_private.sessions
  where token_hash = p_session_hash and expires_at > statement_timestamp()
$$;

create function awards_private.voting_open()
returns boolean
language sql volatile
set search_path = ''
as $$
  select clock_timestamp() < close_at from awards_private.schedule
$$;

create function public.awards_invite_roster()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', slug, 'name', name, 'issued', invite_hash is not null
  ) order by slug), '[]'::jsonb)
  from awards_private.participants
$$;

create function public.awards_provision_invites(p_entries jsonb)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(p_entries) is distinct from 'object' then
    return 'invalid';
  end if;

  perform id from awards_private.participants order by slug for update;

  if (select count(*) from jsonb_object_keys(p_entries))
      <> (select count(*) from awards_private.participants)
    or exists (
      select 1 from awards_private.participants
      where coalesce(p_entries ->> slug, '') !~ '^[0-9a-f]{64}$'
    ) then
    return 'invalid';
  end if;

  if exists (
    select 1 from awards_private.participants
    where invite_hash is not null and invite_hash <> (p_entries ->> slug)
  ) then
    return 'mismatch';
  end if;

  update awards_private.participants
  set invite_hash = p_entries ->> slug
  where invite_hash is null;

  return 'ok';
end;
$$;

create function public.awards_sign_in(
  p_invite_hash text, p_prefix text, p_ip_hash text, p_session_hash text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ip_bucket text := 'ip:' || p_ip_hash;
  v_prefix_bucket text := 'prefix:' || p_prefix;
  v_now timestamptz;
  v_participant uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('awards:' || v_ip_bucket, 0));
  perform pg_advisory_xact_lock(21552, hashtext(v_prefix_bucket));
  v_now := clock_timestamp();

  if exists (
    select 1 from awards_private.login_limits
    where expires_at > v_now and (
      (bucket = v_ip_bucket and failures >= 5)
      or (bucket = v_prefix_bucket and failures >= 8)
    )
  ) then
    return 'limited';
  end if;

  select id into v_participant
  from awards_private.participants
  where invite_hash = p_invite_hash and left(slug, 2) = p_prefix;

  if v_participant is null then
    insert into awards_private.login_limits as existing (bucket, failures, expires_at)
    values
      (v_ip_bucket, 1, v_now + interval '15 minutes'),
      (v_prefix_bucket, 1, v_now + interval '24 hours')
    on conflict (bucket) do update
    set failures = case when existing.expires_at <= v_now then 1 else existing.failures + 1 end,
        expires_at = case when existing.expires_at <= v_now
          then excluded.expires_at else existing.expires_at end;
    return 'invalid';
  end if;

  delete from awards_private.sessions
  where participant_id = v_participant and expires_at <= v_now;

  insert into awards_private.sessions (token_hash, participant_id, expires_at)
  values (p_session_hash, v_participant, v_now + interval '7 days');

  return 'ok';
end;
$$;

create function public.awards_sign_out(p_session_hash text)
returns void
language sql security definer
set search_path = ''
as $$
  delete from awards_private.sessions where token_hash = p_session_hash
$$;

create function public.awards_create_theme(p_session_hash text, p_title text, p_options text[])
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_author uuid := awards_private.session_participant(p_session_hash);
  v_theme uuid;
begin
  if v_author is null then
    return 'unauthorized';
  end if;

  if p_title is null or char_length(btrim(p_title)) not between 1 and 100
    or p_options is null or cardinality(p_options) not between 2 and 20
    or exists (
      select 1 from unnest(p_options) as item(label)
      where label is null or char_length(btrim(label)) not between 1 and 80
    )
    or (select count(distinct lower(btrim(label))) from unnest(p_options) as item(label))
      <> cardinality(p_options) then
    return 'invalid';
  end if;

  if not awards_private.voting_open() then
    return 'closed';
  end if;

  insert into awards_private.themes (title, author_id)
  values (btrim(p_title), v_author) returning id into v_theme;

  insert into awards_private.options (theme_id, position, label, nominee_id)
  select v_theme, item.position, coalesce(p.name, btrim(item.label)), p.id
  from unnest(p_options) with ordinality as item(label, position)
  left join awards_private.participants as p on p.slug = lower(btrim(item.label));

  return 'ok';
end;
$$;

create function public.awards_vote(p_session_hash text, p_theme uuid, p_option uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_voter uuid := awards_private.session_participant(p_session_hash);
begin
  if v_voter is null then
    return 'unauthorized';
  end if;

  if not awards_private.voting_open() then
    return 'closed';
  end if;

  if not exists (
    select 1 from awards_private.options where theme_id = p_theme and id = p_option
  ) then
    return 'invalid';
  end if;

  insert into awards_private.votes (voter_id, theme_id, option_id)
  values (v_voter, p_theme, p_option) on conflict (voter_id, theme_id) do nothing;

  return case when found then 'ok' else 'duplicate' end;
end;
$$;

create function public.awards_vote_highlight(p_session_hash text, p_theme uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_voter uuid := awards_private.session_participant(p_session_hash);
begin
  if v_voter is null then
    return 'unauthorized';
  end if;

  if not awards_private.voting_open() then
    return 'closed';
  end if;

  if not exists (select 1 from awards_private.themes where id = p_theme) then
    return 'invalid';
  end if;

  insert into awards_private.highlight_votes (voter_id, theme_id)
  values (v_voter, p_theme) on conflict (voter_id) do nothing;

  return case when found then 'ok' else 'duplicate' end;
end;
$$;

create function public.awards_dashboard(p_session_hash text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_viewer uuid := awards_private.session_participant(p_session_hash);
  v_schedule awards_private.schedule%rowtype;
  v_now timestamptz := clock_timestamp();
  v_common jsonb;
  v_content jsonb;
begin
  if v_viewer is null then
    return null;
  end if;

  select * into strict v_schedule from awards_private.schedule;
  select jsonb_build_object(
    'viewer', jsonb_build_object('id', id, 'name', name),
    'now', v_now, 'closeAt', v_schedule.close_at, 'revealAt', v_schedule.reveal_at
  ) into v_common from awards_private.participants where id = v_viewer;

  if v_now < v_schedule.reveal_at then
    return v_common || jsonb_build_object(
      'phase', case when v_now < v_schedule.close_at then 'open' else 'waiting' end,
      'participants', (
        select coalesce(jsonb_agg(name order by name), '[]'::jsonb)
        from awards_private.participants
      ),
      'highlightThemeId', (
        select theme_id from awards_private.highlight_votes where voter_id = v_viewer
      ),
      'themes', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', t.id, 'title', t.title, 'author', p.name,
          'selectedOptionId', v.option_id,
          'options', (
            select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label)
              order by o.position), '[]'::jsonb)
            from awards_private.options o where o.theme_id = t.id
          )
        ) order by t.created_at desc, t.id), '[]'::jsonb)
        from awards_private.themes t
        join awards_private.participants p on p.id = t.author_id
        left join awards_private.votes v on v.theme_id = t.id and v.voter_id = v_viewer
      )
    );
  end if;

  with option_votes as (
    select o.id, o.theme_id, o.nominee_id, o.label, o.position, count(v.voter_id) as votes
    from awards_private.options o
    left join awards_private.votes v on v.theme_id = o.theme_id and v.option_id = o.id
    group by o.id
  ), option_scores as (
    select *, max(votes) over (partition by theme_id) as top_votes
    from option_votes
  ), theme_outcomes as (
    select theme_id, sum(votes) as total_votes, coalesce(
      jsonb_agg(jsonb_build_object('label', label, 'votes', votes) order by position)
        filter (where votes > 0 and votes = top_votes), '[]'::jsonb
    ) as winners
    from option_scores group by theme_id
  ), participant_wins as (
    select nominee_id, count(distinct theme_id) as wins
    from option_scores
    where nominee_id is not null and votes > 0 and votes = top_votes
    group by nominee_id
  ), ranked_participants as (
    select p.name, w.wins, rank() over (order by w.wins desc) as position
    from participant_wins w join awards_private.participants p on p.id = w.nominee_id
  ), highlight_totals as (
    select theme_id, count(*) as votes
    from awards_private.highlight_votes group by theme_id
  ), ranked_themes as (
    select t.id, t.title, p.name as author, o.winners, o.total_votes,
      coalesce(h.votes, 0) as highlight_votes,
      case when h.votes > 0 then rank() over (order by h.votes desc nulls last) end
        as highlight_position
    from awards_private.themes t
    join awards_private.participants p on p.id = t.author_id
    join theme_outcomes o on o.theme_id = t.id
    left join highlight_totals h on h.theme_id = t.id
  )
  select jsonb_build_object(
    'phase', 'revealed',
    'ranking', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'wins', wins, 'position', position
      ) order by position, name), '[]'::jsonb) from ranked_participants
    ),
    'results', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'title', title, 'author', author, 'winners', winners, 'totalVotes', total_votes,
        'highlightVotes', highlight_votes, 'highlightPosition', highlight_position
      ) order by highlight_votes desc, title, id), '[]'::jsonb) from ranked_themes
    )
  ) into v_content;

  return v_common || v_content;
end;
$$;

revoke execute on function
  public.awards_invite_roster(), public.awards_provision_invites(jsonb),
  public.awards_sign_in(text, text, text, text), public.awards_sign_out(text),
  public.awards_create_theme(text, text, text[]), public.awards_vote(text, uuid, uuid),
  public.awards_vote_highlight(text, uuid), public.awards_dashboard(text)
from public, anon, authenticated;

grant execute on function
  public.awards_invite_roster(), public.awards_provision_invites(jsonb),
  public.awards_sign_in(text, text, text, text), public.awards_sign_out(text),
  public.awards_create_theme(text, text, text[]), public.awards_vote(text, uuid, uuid),
  public.awards_vote_highlight(text, uuid), public.awards_dashboard(text)
to service_role;
