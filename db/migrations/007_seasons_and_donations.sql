-- One script for two features: the home page's featured seasons, and the "I donated" form.
-- Run once, after 006, when the site update that goes with it is live. Running it again does no harm.
begin;

-- ─── Featured seasons: who is in each lineup, and changes to the calendar's dates ───

create table if not exists public.season_picks (
  season text not null check (season ~ '^[a-z0-9-]{3,60}$'),
  icon_id bigint not null references public.icons(id) on delete cascade,
  grp text not null check (grp ~ '^[a-z-]{2,20}$'),
  pos int not null,
  primary key (season, icon_id)
);
create table if not exists public.season_changes (
  season text primary key check (season ~ '^[a-z0-9-]{3,60}$'),
  cancelled boolean not null default false,
  shown jsonb,
  lead jsonb
);
-- working notes: sources, who set what, and what the auditor said. Never public.
create table if not exists private.season_log (
  id bigint generated always as identity primary key,
  season text not null,
  icon_id bigint references public.icons(id) on delete cascade,
  what text not null check (what in ('set','ok','removed','dates')),
  agent text not null,
  source_url text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists season_log_season on private.season_log (season, created_at);

alter table public.season_picks enable row level security;
alter table public.season_changes enable row level security;
drop policy if exists "public read season_picks" on public.season_picks;
drop policy if exists "public read season_changes" on public.season_changes;
create policy "public read season_picks" on public.season_picks for select using (true);
create policy "public read season_changes" on public.season_changes for select using (true);
revoke all on public.season_picks, public.season_changes from anon, authenticated;
grant select on public.season_picks, public.season_changes to anon, authenticated;
revoke all on private.season_log from public, anon, authenticated;

-- What each agent needs to keep a lineup right
create or replace function public.ff_season_state(p_season text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.agent();
  return jsonb_build_object(
    'set_at', (select max(created_at) from private.season_log where season = p_season and what = 'set'),
    'picks', (select coalesce(jsonb_agg(jsonb_build_object('icon_id', p.icon_id, 'name', i.name, 'group', p.grp,
        'source', (select l.source_url from private.season_log l where l.season = p.season and l.icon_id = p.icon_id and l.what = 'set' order by l.id desc limit 1),
        'checked', exists (select 1 from private.season_log l where l.season = p.season and l.icon_id = p.icon_id and l.what = 'ok')) order by p.pos), '[]')
      from public.season_picks p join public.icons i on i.id = p.icon_id where p.season = p_season),
    'removed', (select coalesce(jsonb_agg(jsonb_build_object('icon_id', l.icon_id, 'name', i.name, 'why', l.note) order by l.id), '[]')
      from private.season_log l join public.icons i on i.id = l.icon_id where l.season = p_season and l.what = 'removed'));
end $$;

-- Claude: replace a season's whole lineup. People the auditor removed stay out.
create or replace function public.ff_season_set(p_season text, p_picks jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e jsonb; n int := 0; blocked text[] := '{}'; iid bigint; nm text;
begin
  perform private.need('claude');
  if jsonb_typeof(p_picks) is distinct from 'array' or jsonb_array_length(p_picks) > 60 then raise exception 'expected a list of at most 60 people'; end if;
  delete from public.season_picks where season = p_season;
  for e in select * from jsonb_array_elements(p_picks) loop
    iid := (e->>'icon_id')::bigint;
    if coalesce(e->>'source','') !~ '^https?://' then raise exception 'every person needs a source address'; end if;
    select i.name into nm from public.icons i where i.id = iid
      and exists (select 1 from public.icon_charities c where c.icon_id = i.id and c.status = 'live');
    if nm is null then raise exception 'person % is not on the site', iid; end if;
    if exists (select 1 from private.season_log where season = p_season and icon_id = iid and what = 'removed') then
      blocked := blocked || nm; continue; end if;
    n := n + 1;
    insert into public.season_picks (season, icon_id, grp, pos) values (p_season, iid, e->>'group', n)
      on conflict (season, icon_id) do nothing;
    -- one log entry per person and source, so a check still counts when nothing has changed
    if not exists (select 1 from private.season_log where season = p_season and icon_id = iid and what = 'set' and source_url = e->>'source') then
      insert into private.season_log (season, icon_id, what, agent, source_url) values (p_season, iid, 'set', 'claude', e->>'source');
    end if;
  end loop;
  insert into private.season_log (season, what, agent) values (p_season, 'set', 'claude');
  return jsonb_build_object('set', n, 'kept_out', blocked);
end $$;

-- Gemini: confirm people, or remove them. Claude may remove too, for example after a death or an arrest.
create or replace function public.ff_season_check(p_season text, p_icon_id bigint, p_ok boolean, p_note text default null) returns text language plpgsql security definer set search_path = '' as $$
declare a text := private.agent();
begin
  if p_ok is null then raise exception 'say whether it is right'; end if;
  if p_ok and a <> 'gemini' then raise exception 'only the auditor can confirm' using errcode = '42501'; end if;
  if not p_ok and length(coalesce(p_note,'')) < 5 then raise exception 'say why'; end if;
  if not exists (select 1 from public.season_picks where season = p_season and icon_id = p_icon_id) then raise exception 'not in this lineup'; end if;
  insert into private.season_log (season, icon_id, what, agent, note)
    values (p_season, p_icon_id, case when p_ok then 'ok' else 'removed' end, a, left(p_note,400));
  if not p_ok then delete from public.season_picks where season = p_season and icon_id = p_icon_id; end if;
  return case when p_ok then 'ok' else 'removed' end;
end $$;

-- Claude: record that an event moved or was cancelled. Nulls keep the calendar's own dates.
create or replace function public.ff_season_dates(p_season text, p_cancelled boolean, p_shown jsonb, p_lead jsonb, p_source text) returns text language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.need('claude');
  if coalesce(p_source,'') !~ '^https?://' then raise exception 'a source address is needed'; end if;
  if p_lead is not null and jsonb_typeof(p_lead) <> 'array' then raise exception 'lead must be a list of date ranges'; end if;
  for r in select p_shown where p_shown is not null union all select value from jsonb_array_elements(coalesce(p_lead,'[]')) loop
    if jsonb_typeof(r) <> 'array' or jsonb_array_length(r) <> 2 or (r->>0) !~ '^\d{4}-\d\d-\d\d$' or (r->>1) !~ '^\d{4}-\d\d-\d\d$'
       or (r->>0)::date > (r->>1)::date or (r->>1)::date - (r->>0)::date > 90 then raise exception 'bad date range %', r; end if;
  end loop;
  insert into public.season_changes (season, cancelled, shown, lead) values (p_season, coalesce(p_cancelled,false), p_shown, p_lead)
    on conflict (season) do update set cancelled = excluded.cancelled, shown = excluded.shown, lead = excluded.lead;
  insert into private.season_log (season, what, agent, source_url) values (p_season, 'dates', 'claude', p_source);
  return 'saved';
end $$;

revoke all on function public.ff_season_state(text), public.ff_season_set(text, jsonb), public.ff_season_check(text, bigint, boolean, text),
  public.ff_season_dates(text, boolean, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.ff_season_state(text), public.ff_season_set(text, jsonb), public.ff_season_check(text, bigint, boolean, text),
  public.ff_season_dates(text, boolean, jsonb, jsonb, text) to anon;

-- ─── "I donated" notes: saved with the site's other messages, readable only by the reviewer ───

alter table private.messages drop constraint if exists messages_kind_check;
alter table private.messages add constraint messages_kind_check check (kind in ('contact','claim','donation'));

create or replace function public.ff_message_send(p_kind text, p_fields jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare k text; clean jsonb := '{}'; allowed text[];
begin
  if p_kind is null or p_kind not in ('contact','claim','donation') or p_fields is null or jsonb_typeof(p_fields) <> 'object' then
    raise exception 'bad message'; end if;
  allowed := case when p_kind = 'donation'
    then array['icon_name','charity_name','donated_on','amount','message','email','email_ok']
    else array['name','email','message','icon_name','relationship','phone','verification_url'] end;
  foreach k in array allowed loop
    if length(coalesce(p_fields->>k,'')) > (case when k='message' then 4000 else 300 end) then raise exception '% is too long', k; end if;
    if btrim(coalesce(p_fields->>k,'')) <> '' then clean := clean || jsonb_build_object(k, btrim(p_fields->>k)); end if;
  end loop;
  if (p_kind <> 'donation' or clean ? 'email') and coalesce(clean->>'email','') !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'email needed'; end if;
  if p_kind='contact' and not clean ? 'message' then raise exception 'message needed'; end if;
  if p_kind='claim' and not (clean ?& array['icon_name','relationship']) then raise exception 'name and relationship needed'; end if;
  if p_kind='donation' then
    if not (clean ?& array['icon_name','charity_name','donated_on','amount']) then raise exception 'person, charity, date and amount needed'; end if;
    if clean->>'donated_on' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'bad date'; end if;
    -- a day's grace, because the visitor's date can be ahead of the database's
    if (clean->>'donated_on')::date not between date '1950-01-01' and current_date + 1 then raise exception 'bad date'; end if;
    if clean->>'amount' !~ '^\d{1,9}(\.\d{1,2})?$' or (clean->>'amount')::numeric <= 0 then raise exception 'bad amount'; end if;
    -- an address is kept only with permission to use it
    if clean ? 'email' and clean->>'email_ok' = 'yes' then clean := clean || '{"email_ok":"yes"}';
    else clean := (clean - 'email') || '{"email_ok":"no"}'; end if;
  end if;
  -- a ceiling on spam that doesn't involve tracking who sent what; donation notes can't use up the room for other messages
  if (select count(*) from private.messages where created_at > now() - interval '1 day' and (kind='donation') = (p_kind='donation')) >= 200 then
    raise exception 'too many messages today'; end if;
  insert into private.messages (kind, fields) values (p_kind, clean);
  return 'sent';
end $$;

create or replace function public.ff_messages() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return (select coalesce(jsonb_agg(to_jsonb(m) order by m.done, m.created_at desc), '[]')
          from (select * from private.messages order by done, created_at desc limit 1000) m);
end $$;

-- Tells the site that donation notes can be saved.
create or replace function public.ff_donations_ready() returns boolean
language sql immutable set search_path = '' as $$ select true $$;

revoke all on function public.ff_message_send(text, jsonb), public.ff_messages(), public.ff_donations_ready() from public, anon, authenticated;
grant execute on function public.ff_message_send(text, jsonb), public.ff_donations_ready() to anon;
grant execute on function public.ff_messages() to authenticated;

commit;
notify pgrst, 'reload schema';
select 'All set: featured seasons and the "I donated" form are ready' as result;
