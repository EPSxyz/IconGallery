-- Lets wording-only fixes publish once Gemini agrees, instead of waiting on /review.
-- Ethan approved this on 2026-12-31. Run once, in Supabase's SQL Editor. Safe to run twice.
-- To go back: run the private.decide function from 003_second_look_and_scope.sql again.
begin;

-- True only for an update that Claude marks as wording_only, changes nothing but descriptive text that is
-- already there, and brings in no number that the live text doesn't have. Anything else still goes to the owner.
create or replace function private.wording_only(p jsonb) returns boolean language plpgsql stable set search_path = '' as $$
declare t text := p->>'table'; old jsonb; k text; was text; new text;
begin
  if p->'wording_only' is distinct from 'true'::jsonb or coalesce(p->'changes','{}') = '{}' then return false; end if;
  if t = 'charities' then select to_jsonb(x) into old from public.charities x where id = (p->>'id')::bigint;
  elsif t = 'icon_charities' then select to_jsonb(x) into old from public.icon_charities x where id = (p->>'id')::bigint and status = 'live';
  else return false; end if;
  if old is null then return false; end if;
  for k in select jsonb_object_keys(p->'changes') loop
    if not (t = 'charities' and k in ('description','mission_statement') or t = 'icon_charities' and k = 'significance') then return false; end if;
    was := old->>k; new := p->'changes'->>k;
    if coalesce(was,'') = '' or coalesce(new,'') = '' then return false; end if;
    if exists (select m[1] from regexp_matches(new,'[0-9][0-9,.]*[0-9]|[0-9]','g') m
               except select m[1] from regexp_matches(was,'[0-9][0-9,.]*[0-9]|[0-9]','g') m) then return false; end if;
  end loop;
  return true;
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
       -- routine since 010: rewording that changes no facts
       and not private.wording_only(p)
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

revoke all on function private.wording_only(jsonb) from public, anon, authenticated;
commit;

select 'Done: wording-only fixes now publish once Gemini agrees' as result;
