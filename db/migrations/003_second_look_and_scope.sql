-- Second look, athletics-only scope, sprint mode and hourly figures. Run once, after 001 and 002.
begin;

alter table private.settings
  add column if not exists sprint boolean not null default false,
  add column if not exists categories text[] not null default array['Athlete','Coach','Broadcaster'];

alter table private.candidates
  add column if not exists round int not null default 1,
  add column if not exists parent_id bigint references private.candidates(id),
  add column if not exists response text,
  add column if not exists flags text[] not null default '{}';
alter table private.candidates drop constraint if exists candidates_status_check;
alter table private.candidates add constraint candidates_status_check check (status in
  ('pending','in_review','published','rejected','needs_research','returned','withdrawn','superseded','undone'));
alter table private.review_items drop constraint if exists review_items_status_check;
alter table private.review_items add constraint review_items_status_check check (status in
  ('open','approved','edited','rejected','needs_research','returned','undone'));

-- false = July 2026 text nobody has checked yet; a sourced, audited correction may replace it once
alter table public.charities add column if not exists verified boolean not null default false;

create table if not exists private.figures_status (one boolean primary key default true check (one), last_run timestamptz, last_ok timestamptz, last_error text);
insert into private.figures_status default values on conflict do nothing;
create table if not exists private.figure_mismatches (charity_id bigint primary key references public.charities(id) on delete cascade, note text not null, found_at timestamptz not null default now());

create or replace function private.concerns_ok(c text[]) returns boolean language sql immutable as
$$ select c <@ array['sources_conflict','identity_uncertain','charity_status','ein_uncertain','unverified'] $$;

create or replace function private.upsert_charity(p jsonb, inout log jsonb, out cid bigint) language plpgsql set search_path = '' as $$
declare old jsonb; c text; sid bigint;
begin
  cid := private.find_charity(p);
  if cid is null then
    insert into public.charities (name, ein, mission_statement, description, website, donation_url, country, verified)
    values (p->>'name', p->>'ein', p->>'mission_statement', p->>'description', p->>'website', p->>'donation_url', coalesce(p->>'country','US'), true)
    returning id into cid;
    if p->>'ein' is not null then
      update public.charities set propublica_url = 'https://projects.propublica.org/nonprofits/organizations/' || ltrim(ein,'0') where id = cid;
    end if;
    log := log || jsonb_build_object('t','charities','id',cid,'op','insert');
  else
    select to_jsonb(x) into old from public.charities x where id = cid;
    foreach c in array array['ein','mission_statement','description','website','donation_url'] loop
      if old->>c is null and p->>c is not null then
        perform private.set_col('charities', cid, c, p->c);
        log := log || jsonb_build_object('t','charities','id',cid,'op','update','c',c,'v',old->c);
      end if;
    end loop;
  end if;
  if p ? 'fiscal_sponsor' and jsonb_typeof(p->'fiscal_sponsor') = 'object' then
    select x.log, x.cid into log, sid from private.upsert_charity(p->'fiscal_sponsor', log) x;
    log := log || jsonb_build_object('t','charities','id',cid,'op','update','c','fiscal_sponsor_id','v',
      (select to_jsonb(fiscal_sponsor_id) from public.charities where id = cid));
    update public.charities set fiscal_sponsor_id = sid where id = cid;
  end if;
end $$;

create or replace function private.publish(p_cand bigint, p_auto boolean) returns void language plpgsql set search_path = '' as $$
declare c private.candidates; p jsonb; log jsonb := '[]'; iid bigint; cid bigint; rid bigint; lid bigint; src jsonb; old jsonb; k text; t text;
begin
  select * into c from private.candidates where id = p_cand for update;
  if c.status = 'published' then return; end if;
  p := c.payload;
  select coalesce(jsonb_agg(jsonb_build_object('url',url,'publisher',coalesce(publisher,domain)) order by id),'[]') into src
    from private.evidence where candidate_id = c.id and audit_result is distinct from 'not_supported';

  if c.kind in ('link','recognition') then
    iid := private.find_icon(p->'icon');
    if iid is null then
      insert into public.icons (name, category, subcategory, wikidata_id, claimed, prominence)
      values (p#>>'{icon,name}', p#>>'{icon,category}', p#>>'{icon,subcategory}', p#>>'{icon,wikidata_id}', false,
              coalesce((select score from private.funnel where name_key = private.key(p#>>'{icon,name}')),50))
      returning id into iid;
      log := log || jsonb_build_object('t','icons','id',iid,'op','insert');
    else
      select to_jsonb(x) into old from public.icons x where id = iid;
      foreach k in array array['subcategory','wikidata_id'] loop
        if old->>k is null and p->'icon'->>k is not null then
          perform private.set_col('icons', iid, k, p->'icon'->k);
          log := log || jsonb_build_object('t','icons','id',iid,'op','update','c',k,'v',old->k);
        end if;
      end loop;
    end if;
    update private.funnel set icon_id = iid where name_key = private.key(p#>>'{icon,name}');
  end if;

  if p ? 'charity' and jsonb_typeof(p->'charity') = 'object' then
    select x.log, x.cid into log, cid from private.upsert_charity(p->'charity', log) x;
  end if;

  if c.kind = 'link' then
    select id, to_jsonb(x) into lid, old from public.icon_charities x where icon_id = iid and charity_id = cid;
    if lid is null then
      insert into public.icon_charities (icon_id, charity_id, relationship_type, significance, sources, last_checked)
      values (iid, cid, p->>'relationship_type', p->>'significance', src, now()) returning id into lid;
      log := log || jsonb_build_object('t','icon_charities','id',lid,'op','insert');
    else
      foreach k in array array['relationship_type','significance','sources','status','last_checked'] loop
        log := log || jsonb_build_object('t','icon_charities','id',lid,'op','update','c',k,'v',old->k);
      end loop;
      update public.icon_charities x set relationship_type = p->>'relationship_type',
        significance = coalesce(p->>'significance', x.significance), status = 'live', last_checked = now(),
        sources = (select coalesce(jsonb_agg(distinct s),'[]') from jsonb_array_elements(x.sources || src) s)
      where id = lid;
    end if;
  elsif c.kind = 'recognition' then
    select id into rid from public.recognitions where private.key(name) = private.key(p#>>'{recognition,name}');
    if rid is null then
      insert into public.recognitions (name, organization, kind)
      values (p#>>'{recognition,name}', p#>>'{recognition,organization}', coalesce(p#>>'{recognition,kind}','award')) returning id into rid;
      log := log || jsonb_build_object('t','recognitions','id',rid,'op','insert');
    end if;
    select id, to_jsonb(x) into lid, old from public.icon_recognitions x where icon_id = iid and recognition_id = rid and year = (p->>'year')::int;
    if lid is null then
      insert into public.icon_recognitions (icon_id, recognition_id, year, level, charity_id, sources)
      values (iid, rid, (p->>'year')::int, p->>'level', cid, src) returning id into lid;
      log := log || jsonb_build_object('t','icon_recognitions','id',lid,'op','insert');
    else
      foreach k in array array['level','charity_id','sources'] loop
        log := log || jsonb_build_object('t','icon_recognitions','id',lid,'op','update','c',k,'v',old->k);
      end loop;
      update public.icon_recognitions x set level = p->>'level', charity_id = coalesce(cid, x.charity_id), sources = src where id = lid;
    end if;
  else -- update
    t := p->>'table'; lid := (p->>'id')::bigint;
    execute format('select to_jsonb(x) from public.%I x where id = $1', t) into old using lid;
    if old is null then raise exception 'row not found'; end if;
    for k in select jsonb_object_keys(p->'changes') loop
      perform private.set_col(t, lid, k, p->'changes'->k);
      log := log || jsonb_build_object('t',t,'id',lid,'op','update','c',k,'v',old->k);
    end loop;
    if t = 'charities' then update public.charities set verified = true where id = lid; end if;
    if t = 'icon_charities' then
      log := log || jsonb_build_object('t',t,'id',lid,'op','update','c','sources','v',old->'sources');
      update public.icon_charities x set last_checked = now(), sources = (select coalesce(jsonb_agg(distinct s),'[]') from jsonb_array_elements(x.sources || src) s) where id = lid;
    end if;
  end if;

  update private.candidates set status = 'published', auto_published = p_auto, published_at = now(), undo = log where id = c.id;
end $$;

create or replace function private.decide(p_cand bigint) returns text language plpgsql set search_path = '' as $$
declare c private.candidates; p jsonb; f text[] := '{}'; prim int; news int; bad int; iid bigint; cid bigint;
        lk public.icon_charities; strong boolean; ends boolean := false; fix text[]; s private.settings; q text; rec text; who text; org text;
begin
  select * into c from private.candidates where id = p_cand; p := c.payload;
  select * into s from private.settings;
  select count(*) filter (where audit_result='supported' and coalesce(audit_class,source_class)='primary'),
         count(distinct domain) filter (where audit_result='supported' and coalesce(audit_class,source_class)='news'),
         count(*) filter (where audit_result='not_supported')
    into prim, news, bad from private.evidence where candidate_id = c.id;

  ends := c.kind = 'update' and p->'changes' ? 'status';
  if prim = 0 and news < 2 and not ('unverified' = any(c.concerns)) then f := f || 'few_sources'::text; end if;
  if c.audit_verdict <> 'agree' then f := f || 'models_disagree'::text; end if;
  if bad > 0 and prim + news > 0 then f := f || 'sources_conflict'::text; end if;
  f := f || c.concerns;

  if c.kind in ('link','recognition') then
    iid := private.find_icon(p->'icon');
    if iid is null and p#>>'{icon,wikidata_id}' is null then f := f || 'identity_uncertain'::text; end if;
    if iid is null and exists (select 1 from public.icons where private.key(name) = private.key(p#>>'{icon,name}')) then
      f := f || 'identity_uncertain'::text; end if;
  end if;
  if c.kind = 'link' then
    strong := p->>'relationship_type' in ('Founder','Fiscally sponsored program')
              or coalesce(p->>'significance','') ~* '[$€£]\s*[0-9]|[0-9]\s*(k|m|million|billion|thousand)\M';
    if strong and prim = 0 then f := f || 'needs_primary'::text; end if;
    if p->>'relationship_type' = 'Fiscally sponsored program' and p#>>'{charity,fiscal_sponsor,name}' is null then
      f := f || 'needs_primary'::text; end if;
    cid := private.find_charity(p->'charity');
    select * into lk from public.icon_charities where icon_id = iid and charity_id = cid;
    -- an entry with sources is never overwritten without the owner; an unsourced July entry may be corrected
    if found and (lk.status <> 'live' or (lk.sources <> '[]' and (lk.relationship_type is distinct from p->>'relationship_type'
                  or (p->>'significance' is not null and lk.significance is distinct from p->>'significance')))) then
      f := f || 'changes_live'::text; end if;
  elsif c.kind = 'update' then
    -- routine: replacing a dead link with a page on the charity's own site
    if not (p->>'table' = 'charities' and (p->'changes') - 'donation_url' = '{}'
            and exists (select 1 from public.charities where id = (p->>'id')::bigint and website is not null
                        and private.domain(website) = private.domain(p#>>'{changes,donation_url}')))
       and (ends
         or p->>'table' = 'icons'
         or (p->>'table' = 'charities' and exists (select 1 from public.charities where id = (p->>'id')::bigint and verified))
         or (p->>'table' = 'icon_charities' and exists (select 1 from public.icon_charities where id = (p->>'id')::bigint and sources <> '[]'))) then
      f := f || 'changes_live'::text; end if;
  end if;

  -- first failure: back to Claude, unless only the owner can settle it
  select coalesce(array_agg(distinct x),'{}') into fix from unnest(f) x where x not in ('changes_live','unverified');
  if fix <> '{}' and c.round = 1 then
    update private.candidates set status = 'returned', flags = fix where id = c.id; return 'returned';
  end if;

  if f = '{}' and s.publish_enabled then perform private.publish(c.id, true); return 'published'; end if;
  if f = '{}' then f := array['dry_run']; end if;
  select array_agg(distinct x) into f from unnest(f) x;

  who := p#>>'{icon,name}'; org := p#>>'{charity,name}';
  q := case c.kind
    when 'link' then case p->>'relationship_type'
      when 'Founder' then format('Did %s found %s?', who, org)
      when 'Fiscally sponsored program' then format('Is %s a program of %s run through %s?', org, who, coalesce(p#>>'{charity,fiscal_sponsor,name}','an unnamed sponsor'))
      when 'Ambassador' then format('Is %s an ambassador for %s?', who, org)
      else format('Is %s a supporter of %s?', who, org) end
    when 'recognition' then format('Was %s a %s %s of the %s?', who, p->>'year', p->>'level', p#>>'{recognition,name}')
    else case when 'unverified' = any(c.concerns) then format('We couldn''t verify this. Remove it? %s', coalesce(p->>'label','')) else format('Should we change the live entry for %s?', coalesce(p->>'label', p->>'table' || ' #' || (p->>'id'))) end end;
  rec := case when 'unverified' = any(c.concerns) and c.audit_verdict = 'agree' then 'Approve removal, unless you know it to be true'
              when c.audit_verdict = 'agree' and prim + news > 0 then 'Approve'
              when c.audit_suggestion is not null then 'Edit and approve, using Gemini''s version'
              when prim + news = 0 then 'Reject' else 'Needs more research' end;
  insert into private.review_items (candidate_id, reasons, question, recommendation) values (c.id, f, q, rec);
  update private.candidates set status = 'in_review', flags = f where id = c.id;
  return 'in_review';
end $$;

create or replace function public.ff_next_job(p_dry boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a text := private.agent(); s private.settings; r private.runs; waiting int; backlog int; n int; job text; rid bigint; items jsonb; extra jsonb := '[]';
begin
  perform pg_advisory_xact_lock(7001);
  select * into s from private.settings;
  if p_dry and s.publish_enabled then raise exception 'dry runs need publishing switched off'; end if;
  update private.runs set status='failed', finished_at=now(), note='timed out' where status='running' and started_at < now() - interval '6 hours';
  update private.funnel f set status='pending', attempts=attempts+1 from private.runs x where f.run_id=x.id and f.status='assigned' and x.status='failed';
  if exists (select 1 from private.runs where agent=a and status='running') then
    return jsonb_build_object('job','none','why','another run is still open'); end if;
  if not (s.crawl_enabled or p_dry) then return jsonb_build_object('job','none','why','pipeline is switched off'); end if;

  if a = 'gemini' then
    if exists (select 1 from private.candidates where status='pending') then job := 'audit';
    elsif s.sprint then return jsonb_build_object('job','none','why','nothing to audit yet');
    elsif not exists (select 1 from private.runs where agent=a and status='done' and started_at > now() - make_interval(hours => s.gap_hours)) then job := 'suggest';
    else return jsonb_build_object('job','none','why','nothing to audit'); end if;
    insert into private.runs (agent, job) values (a, job) returning id into rid;
    select coalesce(jsonb_agg(x),'[]') into items from (
      select c.id, c.kind, c.payload, c.concerns, c.round, c.response claude_response,
        (select jsonb_build_object('your_verdict',b.audit_verdict,'your_note',b.audit_note,'your_suggestion',b.audit_suggestion) from private.candidates b where b.id=c.parent_id) last_round,
        (select jsonb_agg(jsonb_build_object('evidence_id',e.id,'url',e.url,'publisher',e.publisher,'quote',e.quote,'claimed_class',e.source_class) order by e.id)
           from private.evidence e where e.candidate_id=c.id) evidence
      from private.candidates c where c.status='pending' order by c.id limit 60) x;
    return jsonb_build_object('job',job,'run_id',rid,'items',items,'suggest_cap',case when s.sprint then 0 else s.suggest_cap end,
      'already_known',(select coalesce(jsonb_agg(name order by name),'[]') from (select name from public.icons union select name from private.funnel) k));
  end if;

  select count(distinct run_id) into waiting from private.candidates where status='pending';
  select count(*) into backlog from private.review_items where status='open';
  if p_dry then job := 'crawl';
  elsif s.sprint then
    if not exists (select 1 from private.funnel where source='backfill' and status='pending' and attempts<3)
       and not exists (select 1 from private.candidates where status in ('returned','needs_research')) then
      return jsonb_build_object('job','none','why','sprint finished'); end if;
    job := 'crawl';
  elsif not exists (select 1 from private.runs where agent=a and runs.job='crawl' and status='done' and started_at > now() - make_interval(hours => s.gap_hours)) then
    if waiting >= s.max_waiting then return jsonb_build_object('job','none','why','waiting for the auditor'); end if;
    job := 'crawl';
  elsif s.refresh_enabled and extract(day from now()) >= 15 and not exists
    (select 1 from private.runs where agent=a and runs.job='refresh' and status in ('done','running') and started_at >= date_trunc('month', now())) then job := 'refresh';
  else return jsonb_build_object('job','none','why','rest day'); end if;

  insert into private.runs (agent, job) values (a, job) returning id into rid;
  if job = 'refresh' then
    select coalesce(jsonb_agg(x),'[]') into items from (
      select i.id icon_id, i.name, i.category, i.subcategory, i.wikidata_id, i.last_checked,
        (select jsonb_agg(jsonb_build_object('link_id',l.id,'charity_id',ch.id,'charity',ch.name,'relationship_type',l.relationship_type,'significance',l.significance,'sources',l.sources))
           from public.icon_charities l join public.charities ch on ch.id=l.charity_id where l.icon_id=i.id and l.status='live') known_ties
      from public.icons i where exists (select 1 from public.icon_charities l where l.icon_id=i.id and l.status='live')
      order by coalesce(i.last_checked,'2000-01-01') , i.prominence desc limit s.refresh_size) x;
    return jsonb_build_object('job',job,'run_id',rid,'items',items,
      'links_to_check',(select jsonb_agg(jsonb_build_object('charity_id',id,'name',name,'website',website,'donation_url',donation_url)) from public.charities where status='active' and coalesce(donation_url,website) is not null));
  end if;

  n := case when p_dry then 6 when s.sprint then 15 when backlog > s.slow_at then greatest(s.batch_size/2,1) else s.batch_size end;
  -- sprint: existing entries only. Otherwise unsourced existing entries first, always leaving room for two new icons.
  with ranked as (
    select f.id, f.source='backfill' b, f.score, row_number() over (partition by f.source='backfill' order by f.score desc, f.id) rn
    from private.funnel f where f.status='pending' and f.attempts < 3 and f.category = any(s.categories)),
  pick as (select id from ranked where case when s.sprint and not p_dry then b when p_dry then not b else (not b or rn <= greatest(n-2,1)) end
           order by b desc, score desc, id limit n)
  update private.funnel f set status='assigned', run_id=rid, updated_at=now() from pick where f.id=pick.id;

  select coalesce(jsonb_agg(x),'[]') into items from (
    select f.id funnel_id, f.name, f.category, f.subcategory, f.reason, f.source, f.source_url, i.wikidata_id,
      (select jsonb_agg(jsonb_build_object('link_id',l.id,'charity_id',ch.id,'charity',ch.name,'ein',ch.ein,'country',ch.country,'website',ch.website,'donation_url',ch.donation_url,
           'mission_statement',ch.mission_statement,'description',ch.description,'financials_year',ch.financials_year,'relationship_type',l.relationship_type,'significance',l.significance,'has_sources',l.sources<>'[]'))
         from public.icon_charities l join public.charities ch on ch.id=l.charity_id where l.icon_id=f.icon_id and l.status='live') known_ties
    from private.funnel f left join public.icons i on i.id=f.icon_id where f.run_id=rid and f.status='assigned' order by f.score desc) x;
  select coalesce(jsonb_agg(jsonb_build_object('replaces',c.id,'kind',c.kind,'payload',c.payload,'sent_back_by',case c.status when 'returned' then 'gemini' else 'owner' end,
      'reviewer_note',c.reviewer_note,'problems',c.flags,'verdict',c.audit_verdict,'note',c.audit_note,'suggestion',c.audit_suggestion,
      'evidence',(select jsonb_agg(jsonb_build_object('url',e.url,'publisher',e.publisher,'quote',e.quote,'source_class',e.source_class,'result',e.audit_result,'note',e.audit_note) order by e.id) from private.evidence e where e.candidate_id=c.id)) order by c.id),'[]') into extra
    from private.candidates c where c.status in ('needs_research','returned');
  return jsonb_build_object('job',job,'run_id',rid,'items',items,'follow_ups',extra,
    'funnel_pending',(select jsonb_object_agg(category,c) from (select category,count(*) c from private.funnel where status='pending' group by 1) z));
end $$;

drop function if exists public.ff_submit(bigint,text,jsonb,jsonb,text[],bigint);
create or replace function public.ff_submit(p_run bigint, p_kind text, p_payload jsonb, p_evidence jsonb, p_concerns text[] default '{}', p_replaces bigint default null, p_response text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare k text; cid bigint; e jsonb; prev private.candidates; p jsonb := p_payload; x text;
  cats text[] := (select categories from private.settings); par private.candidates; unv boolean;
begin
  perform private.need('claude'); perform private.running(p_run,'claude');
  if private.concerns_ok(p_concerns) is not true then raise exception 'unknown concern'; end if;
  -- the one claim allowed without evidence: "we couldn't verify this live tie"
  unv := p_kind='update' and p->>'table'='icon_charities' and p->'changes' = '{"status":"ended"}' and 'unverified' = any(p_concerns);
  if 'unverified' = any(p_concerns) and not unv then raise exception 'unverified is only for ending an existing tie'; end if;
  if jsonb_typeof(p_evidence) <> 'array' or jsonb_array_length(p_evidence) not between (case when unv then 0 else 1 end) and 8 then raise exception 'give 1 to 8 pieces of evidence'; end if;
  for e in select * from jsonb_array_elements(p_evidence) loop
    if coalesce(e->>'url','') !~* '^https?://[^/\s]+\.[^/\s]+' then raise exception 'evidence needs a full url'; end if;
    if length(coalesce(e->>'quote','')) not between 15 and 600 then raise exception 'evidence needs a quote of 15 to 600 characters'; end if;
    if coalesce(e->>'source_class','') not in ('primary','news','other') then raise exception 'source_class must be primary, news or other'; end if;
  end loop;

  if p_kind in ('link','recognition') then
    if length(coalesce(p#>>'{icon,name}','')) < 2 then raise exception 'icon.name missing'; end if;
    if not coalesce(p#>>'{icon,category}','') = any(cats) then raise exception 'icon.category must be one of %', cats; end if;
    if p#>>'{icon,wikidata_id}' is not null and p#>>'{icon,wikidata_id}' !~ '^Q[0-9]+$' then raise exception 'bad wikidata_id'; end if;
  end if;
  if jsonb_typeof(p->'charity') = 'object' then
    if length(coalesce(p#>>'{charity,name}','')) < 2 then raise exception 'charity.name missing'; end if;
    if p#>>'{charity,name}' like '% / %' then raise exception 'one charity per claim: submit each separately'; end if;
    foreach x in array array[p#>>'{charity,ein}', p#>>'{charity,fiscal_sponsor,ein}'] loop
      if x is not null and x !~ '^[0-9]{9}$' then raise exception 'ein must be 9 digits, no dash'; end if; end loop;
    foreach x in array array[p#>>'{charity,donation_url}', p#>>'{charity,website}'] loop
      if x is not null and x !~* '^https?://' then raise exception 'urls must start with http'; end if; end loop;
  end if;

  if p_kind = 'link' then
    if coalesce(p#>>'{charity,name}','') = '' then raise exception 'charity missing'; end if;
    if coalesce(p->>'relationship_type','') not in ('Founder','Fiscally sponsored program','Ambassador','Supporter') then raise exception 'bad relationship_type'; end if;
    k := 'link|' || private.key(p#>>'{icon,name}') || '|' || coalesce(p#>>'{charity,ein}', private.key(p#>>'{charity,name}'));
  elsif p_kind = 'recognition' then
    if coalesce(p#>>'{recognition,name}','') = '' or coalesce(p->>'year','') !~ '^(19|20)[0-9]{2}$' or coalesce(p->>'level','') not in ('winner','nominee','participant') then
      raise exception 'recognition needs name, year and level'; end if;
    k := 'rec|' || private.key(p#>>'{icon,name}') || '|' || private.key(p#>>'{recognition,name}') || '|' || (p->>'year');
  elsif p_kind = 'update' then
    if coalesce(p->>'table','') not in ('icons','charities','icon_charities') or coalesce(p->>'id','') !~ '^[0-9]+$'
       or jsonb_typeof(p->'changes') is distinct from 'object' or p->'changes' = '{}' then raise exception 'update needs table, id and changes'; end if;
    for x in select jsonb_object_keys(p->'changes') loop
      if not x = any(private.updatable(p->>'table')) then raise exception 'column % cannot be changed this way', x; end if; end loop;
    k := 'upd|' || (p->>'table') || '|' || (p->>'id') || '|' || md5((p->'changes')::text);
  else raise exception 'kind must be link, recognition or update'; end if;

  if p_replaces is not null then
    select * into par from private.candidates where id=p_replaces and status in ('needs_research','returned') for update;
    if not found then raise exception 'nothing to replace'; end if;
    if length(coalesce(p_response,'')) < 10 then raise exception 'say what you changed, or why the claim stands'; end if;
    update private.candidates set status='superseded' where id=p_replaces;
  else
    select * into prev from private.candidates where dedupe_key=k and status in ('pending','in_review','needs_research','returned') limit 1;
    if found then return jsonb_build_object('result','duplicate','candidate_id',prev.id); end if;
    -- a rejected or already-published claim is only reopened by a source we haven't seen for it
    if exists (select 1 from private.candidates where dedupe_key=k and status in ('rejected','undone','published','withdrawn'))
       and not exists (select 1 from jsonb_array_elements(p_evidence) n where not exists
         (select 1 from private.evidence v join private.candidates c on c.id=v.candidate_id where c.dedupe_key=k and v.url = n->>'url')) then
      return jsonb_build_object('result','already_decided'); end if;
  end if;

  insert into private.candidates (run_id, kind, payload, dedupe_key, concerns, parent_id, round, response) values (p_run, p_kind, p, k, p_concerns, p_replaces, case when p_replaces is null then 1 else 2 end, left(p_response,1000)) returning id into cid;
  insert into private.evidence (candidate_id, url, domain, publisher, quote, source_class, published_on)
    select cid, v->>'url', private.domain(v->>'url'), v->>'publisher', v->>'quote', v->>'source_class', v->>'published_on' from jsonb_array_elements(p_evidence) v;
  return jsonb_build_object('result','submitted','candidate_id',cid);
end $$;

create or replace function public.ff_withdraw(p_run bigint, p_candidate bigint, p_reason text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.need('claude'); perform private.running(p_run,'claude');
  if length(coalesce(p_reason,'')) < 10 then raise exception 'say why it is being dropped'; end if;
  update private.candidates set status='withdrawn', response=left(p_reason,1000) where id=p_candidate and status in ('returned','needs_research');
  if not found then raise exception 'claim % was not sent back to you', p_candidate; end if;
  return jsonb_build_object('result','withdrawn');
end $$;

-- Script check of stored figures against ProPublica. Replaces the previous list; edits nothing.
create or replace function public.ff_report_figures(p_run bigint, p_mismatches jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.running(p_run, private.agent());
  delete from private.figure_mismatches where true;
  insert into private.figure_mismatches (charity_id, note)
    select (m->>'charity_id')::bigint, left(m->>'note',300) from jsonb_array_elements(p_mismatches) m
    where exists (select 1 from public.charities where id=(m->>'charity_id')::bigint) on conflict do nothing;
  return jsonb_build_object('recorded',(select count(*) from private.figure_mismatches));
end $$;

create or replace function public.ff_audit(p_run bigint, p_candidate bigint, p_verdict text, p_evidence jsonb, p_note text default null, p_suggestion jsonb default null, p_concerns text[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e jsonb; n int;
begin
  perform private.need('gemini'); perform private.running(p_run,'gemini');
  if p_verdict not in ('agree','disagree','unsure') then raise exception 'bad verdict'; end if;
  if private.concerns_ok(p_concerns) is not true or 'unverified' = any(p_concerns) then raise exception 'unknown concern'; end if;
  if not exists (select 1 from private.candidates where id=p_candidate and status='pending') then raise exception 'candidate is not waiting for audit'; end if;
  for e in select * from jsonb_array_elements(p_evidence) loop
    update private.evidence set audit_result=e->>'result', audit_class=e->>'source_class', audit_note=e->>'note'
     where id=(e->>'evidence_id')::bigint and candidate_id=p_candidate;
    if not found then raise exception 'evidence % does not belong to this claim', e->>'evidence_id'; end if;
  end loop;
  select count(*) into n from private.evidence where candidate_id=p_candidate and audit_result is null;
  if n > 0 then raise exception '% sources were not checked', n; end if;
  update private.candidates set audit_verdict=p_verdict, audit_note=left(p_note,1000), audit_suggestion=p_suggestion, audit_run_id=p_run,
    concerns=(select coalesce(array_agg(distinct x),'{}') from unnest(concerns||p_concerns) x) where id=p_candidate;
  return jsonb_build_object('result', private.decide(p_candidate));
end $$;

create or replace function public.ff_suggest(p_run bigint, p_name text, p_category text, p_subcategory text, p_reason text, p_score int default 50, p_source_url text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a text := private.agent(); cap int; k text := private.key(p_name);
begin
  perform private.running(p_run,a);
  if not p_category = any((select categories from private.settings)::text[]) then raise exception 'category is out of scope'; end if;
  if length(k) < 3 or length(coalesce(p_reason,'')) < 10 then raise exception 'name and reason required'; end if;
  select case a when 'gemini' then suggest_cap else 200 end into cap from private.settings;
  if (select count(*) from private.funnel where run_id is null and note = 'run '||p_run) >= cap then raise exception 'suggestion limit reached'; end if;
  if exists (select 1 from public.icons where private.key(name)=k) or exists (select 1 from private.funnel where name_key=k) then
    return jsonb_build_object('result','already_known'); end if;
  insert into private.funnel (name,name_key,category,subcategory,reason,source,source_url,score,note)
  values (left(p_name,120),k,p_category,p_subcategory,left(p_reason,400),a,p_source_url,greatest(0,least(100,p_score)),'run '||p_run);
  return jsonb_build_object('result','added');
end $$;

create or replace function public.ff_finish(p_run bigint, p_note text default null, p_results jsonb default '[]', p_checked bigint[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a text := private.agent(); r private.runs; e jsonb; st jsonb;
begin
  r := private.running(p_run,a);
  for e in select * from jsonb_array_elements(p_results) loop
    if e->>'outcome' not in ('researched','no_ties','skipped','retry') then raise exception 'bad outcome'; end if;
    update private.funnel set status=case e->>'outcome' when 'retry' then 'pending' else e->>'outcome' end,
      attempts=attempts+1, updated_at=now(), note=left(e->>'note',400) where id=(e->>'funnel_id')::bigint and run_id=p_run and status='assigned';
  end loop;
  update private.funnel set status='pending', attempts=attempts+1 where run_id=p_run and status='assigned';
  if a='claude' then
    update public.icons set last_checked=now() where (r.job='refresh' and id=any(p_checked))
      or id in (select icon_id from private.funnel where run_id=p_run and status in ('researched','no_ties'));
  end if;
  select jsonb_build_object('submitted',count(*) filter (where run_id=p_run),'published',count(*) filter (where audit_run_id=p_run and status='published'),
    'returned',count(*) filter (where audit_run_id=p_run and status='returned'),
    'to_review',count(*) filter (where audit_run_id=p_run and status='in_review')) into st from private.candidates;
  update private.runs set status='done', finished_at=now(), note=left(p_note,2000), stats=st where id=p_run;
  return st;
end $$;

create or replace function private.show(c private.candidates) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('candidate_id',c.id,'kind',c.kind,'payload',c.payload,'verdict',c.audit_verdict,'audit_note',c.audit_note,'suggestion',c.audit_suggestion,'round',c.round,'response',c.response,
    'previous',(select jsonb_build_object('payload',b.payload,'verdict',b.audit_verdict,'audit_note',b.audit_note) from private.candidates b where b.id=c.parent_id),
    'current', case when c.kind='update' then (case c.payload->>'table'
        when 'icons' then (select to_jsonb(x) from public.icons x where id=(c.payload->>'id')::bigint)
        when 'charities' then (select to_jsonb(x) from public.charities x where id=(c.payload->>'id')::bigint)
        else (select to_jsonb(x) from public.icon_charities x where id=(c.payload->>'id')::bigint) end)
      when c.kind='link' then (select to_jsonb(x) from public.icon_charities x where icon_id=private.find_icon(c.payload->'icon') and charity_id=private.find_charity(c.payload->'charity')) end,
    'evidence',(select coalesce(jsonb_agg(jsonb_build_object('url',e.url,'publisher',coalesce(e.publisher,e.domain),'quote',e.quote,'class',coalesce(e.audit_class,e.source_class),'result',e.audit_result,'note',e.audit_note) order by e.id),'[]') from private.evidence e where e.candidate_id=c.id)) $$;

create or replace function public.ff_review_list() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return jsonb_build_object(
    'open',(select coalesce(jsonb_agg(z.j order by z.pr desc, z.nm, z.id),'[]') from (
       select r.id, coalesce(f.score, 50) pr, coalesce(c.payload#>>'{icon,name}', c.payload->>'label','') nm,
         private.show(c) || jsonb_build_object('id',r.id,'question',r.question,'reasons',r.reasons,'recommendation',r.recommendation,'created_at',r.created_at) j
       from private.review_items r join private.candidates c on c.id=r.candidate_id
       left join private.funnel f on f.name_key=private.key(c.payload#>>'{icon,name}') where r.status='open') z),
    'decided',(select coalesce(jsonb_agg(z.j),'[]') from (
       select jsonb_build_object('id',r.id,'question',r.question,'status',r.status,'note',r.note,'decided_at',r.decided_at,'can_undo',r.status in ('approved','edited','rejected','needs_research') and c.status in ('published','rejected','needs_research')) j
       from private.review_items r join private.candidates c on c.id=r.candidate_id where r.status<>'open' order by r.decided_at desc limit 50) z),
    'spot',(select coalesce(jsonb_agg(z.j),'[]') from (
       select private.show(c) || jsonb_build_object('question', concat_ws(' · ', c.payload#>>'{icon,name}', coalesce(c.payload->>'relationship_type',c.payload#>>'{recognition,name}',c.payload->>'label'), c.payload#>>'{charity,name}'),'spot_result',c.spot_result) j
       from private.candidates c where c.auto_published and c.published_at >= date_trunc('week',now()) - interval '7 days' and (c.status='published' or c.spot_result is not null)
       order by md5(c.id::text||date_trunc('week',now())::text) limit 5) z),
    'runs',(select coalesce(jsonb_agg(to_jsonb(z)),'[]') from (select id,agent,job,status,started_at,note,stats from private.runs order by id desc limit 12) z),
    'with_claude',(select count(*) from private.candidates where status in ('returned','needs_research')),
    'with_gemini',(select count(*) from private.candidates where status='pending'),
    'existing',(select jsonb_build_object('total',count(*),'left',count(*) filter (where status in ('pending','assigned'))) from private.funnel where source='backfill'),
    'figures',(select jsonb_build_object('last_ok',last_ok,'last_error',last_error,
       'missing',(select coalesce(jsonb_agg(name order by name),'[]') from public.charities where country='US' and annual_revenue is null and fiscal_sponsor_id is null),
       'mismatches',(select coalesce(jsonb_agg(jsonb_build_object('charity',c.name,'note',m.note)),'[]') from private.figure_mismatches m join public.charities c on c.id=m.charity_id)) from private.figures_status),
    'settings',(select to_jsonb(s) - 'one' from private.settings s),
    'funnel',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from private.funnel group by 1) z));
end $$;

create or replace function public.ff_settings(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare was boolean; r record;
begin
  perform private.need_reviewer();
  select publish_enabled into was from private.settings;
  update private.settings set crawl_enabled=coalesce((p->>'crawl_enabled')::boolean,crawl_enabled), publish_enabled=coalesce((p->>'publish_enabled')::boolean,publish_enabled),
    sprint=coalesce((p->>'sprint')::boolean,sprint),
    refresh_enabled=coalesce((p->>'refresh_enabled')::boolean,refresh_enabled), batch_size=greatest(1,least(40,coalesce((p->>'batch_size')::int,batch_size))),
    refresh_size=greatest(1,least(200,coalesce((p->>'refresh_size')::int,refresh_size)));
  -- switching publishing on releases claims whose only flag was the dry run
  if not was and (select publish_enabled from private.settings) then
    for r in select id, candidate_id from private.review_items where status='open' and reasons=array['dry_run'] order by id loop
      perform private.publish(r.candidate_id, true);
      update private.review_items set status='approved', note='Published when automatic publishing was switched on', decided_at=now() where id=r.id;
    end loop;
  end if;
  return (select to_jsonb(s)-'one' from private.settings s);
end $$;

create or replace function private.apply_financials(p_charity bigint, j jsonb) returns text language plpgsql set search_path = '' as $$
declare f jsonb; net bigint; exp bigint; pf boolean;
begin
  select x into f from jsonb_array_elements(coalesce(j->'filings_with_data','[]')) x order by (x->>'tax_prd')::int desc limit 1;
  update public.charities set financials_checked=now() where id=p_charity;
  if f is null then
    -- no full filing yet: the IRS summary record still gives revenue for public charities
    if (j#>>'{organization,revenue_amount}') is not null and (j#>>'{organization,tax_period}') is not null and coalesce(j#>>'{organization,pf_filing_requirement_code}','0') = '0' then
      update public.charities set entity_type='990', annual_revenue=(j#>>'{organization,revenue_amount}')::bigint, total_assets=(j#>>'{organization,asset_amount}')::bigint,
        financials_year=left(j#>>'{organization,tax_period}',4)::int where id=p_charity;
      return 'summary only';
    end if;
    return 'no filing data';
  end if;
  pf := (f->>'formtype')='2'; net := (f->>'totassetsend')::bigint - coalesce((f->>'totliabend')::bigint,0); exp := (f->>'totfuncexpns')::bigint;
  update public.charities set
    entity_type = case f->>'formtype' when '0' then '990' when '1' then '990-EZ' else '990-PF' end,
    annual_revenue=(f->>'totrevenue')::bigint, total_expenses=exp, total_assets=(f->>'totassetsend')::bigint, net_assets=net,
    grant_expense_ratio=case when pf and exp > 0 and (f->>'contrpdpbks')::bigint between 0 and exp then round((f->>'contrpdpbks')::numeric/exp,3) end,
    financials_year=(f->>'tax_prd_yr')::int
  where id=p_charity;
  return 'updated';
end $$;

drop function if exists private.refresh_financials(int);
create or replace function private.refresh_financials(n int default 10, p_force boolean default false) returns int language plpgsql set search_path = '' as $$
declare r record; st int; body text; done int := 0; err text;
begin
  for r in select id, ein from public.charities where ein is not null and (p_force or financials_checked is null or financials_checked < now()-interval '25 days')
           order by financials_checked nulls first, id limit n loop
    begin
      execute 'select status, content from extensions.http_get($1)' into st, body
        using 'https://projects.propublica.org/nonprofits/api/v2/organizations/' || ltrim(r.ein,'0') || '.json';
      if st = 200 then perform private.apply_financials(r.id, body::jsonb); done := done + 1; else err := 'ProPublica answered ' || st; end if;
    exception when others then err := sqlerrm; end;
  end loop;
  update private.figures_status set last_run = now(), last_ok = case when done > 0 then now() else last_ok end, last_error = err where true;
  return done;
end $$;


-- ── The dry run: close out-of-scope claims, send flagged ones back to Claude ─
do $$ declare s private.settings; begin
  select * into s from private.settings;
  update private.funnel set status='skipped', note='Out of scope: athletics only' where status='pending' and not category = any(s.categories);
  with x as (select r.id rid, c.id cid from private.review_items r join private.candidates c on c.id=r.candidate_id
             where r.status='open' and c.payload#>>'{icon,category}' is not null and not c.payload#>>'{icon,category}' = any(s.categories)),
       a as (update private.candidates c set status='rejected', reviewer_note='Out of scope: athletics only' from x where c.id=x.cid)
  update private.review_items r set status='rejected', note='Out of scope: athletics only', decided_at=now() from x where r.id=x.rid;
  with x as (select r.id rid, c.id cid, array_remove(array_remove(r.reasons,'dry_run'),'changes_live') fix from private.review_items r join private.candidates c on c.id=r.candidate_id
             where r.status='open' and c.round=1),
       a as (update private.candidates c set status='returned', flags=x.fix from x where c.id=x.cid and x.fix <> '{}')
  update private.review_items r set status='returned', note='Sent back to Claude first', decided_at=now() from x where r.id=x.rid and x.fix <> '{}';
end $$;

do $$ begin
  begin perform cron.schedule('ff-financials','17 * * * *','select private.refresh_financials(10)');
  exception when others then raise notice 'pg_cron unavailable: %', sqlerrm; end;
end $$;


do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'ff\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='private'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
end $$;
grant execute on function public.ff_next_job, public.ff_submit, public.ff_audit, public.ff_suggest, public.ff_finish, public.ff_withdraw, public.ff_report_figures to anon;
grant execute on function public.ff_review_list, public.ff_review_decide, public.ff_review_undo, public.ff_spot, public.ff_settings to authenticated;


commit;
notify pgrst, 'reload schema';

-- Live test of the figures job: re-reads three charities. "last_ok" should be now and "last_error" empty.
select private.refresh_financials(3, true) as charities_refreshed;
select last_run, last_ok, last_error from private.figures_status;
