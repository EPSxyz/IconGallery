-- Lets fuller descriptions of entries already on the site publish once Gemini agrees, instead of waiting on /review.
-- Ethan agreed to this on 2027-01-01. Run once, in Supabase's SQL Editor, after 011. Safe to run twice.
-- To go back: run 011_wording_only_updates.sql again. It puts back the private.decide function without this rule.
begin;

-- The numbers in a text: "$2.7 million" is n 2700000, step 100000 (how finely it was written), money true.
-- Years and small counts have step 0, which means they must match exactly.
create or replace function private.amounts(txt text) returns table (n numeric, step numeric, money boolean) language sql immutable set search_path = '' as $$
  select v.num * v.mult,
         case when v.mult > 1 then v.mult / (10 ^ v.decimals)::numeric
              when v.decimals = 0 and v.num >= 10000 then (10 ^ length(substring(v.num::text from '0*$')))::numeric
              else 0 end,
         v.cur is not null
  from (select m[1] cur, replace(m[2],',','')::numeric num, length(split_part(m[2],'.',2)) decimals,
               case lower(m[3]) when 'thousand' then 1000 when 'k' then 1000 when 'million' then 1000000 when 'm' then 1000000
                                when 'billion' then 1000000000 when 'bn' then 1000000000 else 1 end::numeric mult
        from regexp_matches(coalesce(txt,''), '([$€£])?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)(?:\s*(thousand|million|billion|bn|k|m)\M)?', 'gi') m) v
$$;

-- True only for an update that Claude marks as fuller_text and that only lengthens descriptive text. At least one primary
-- source must be confirmed and none refused. Every number has to be in the live text or a confirmed quote, and a new
-- amount of money in a primary one. Rounding is fine. Anything else still goes to the owner.
create or replace function private.fuller_text(p_cand bigint) returns boolean language plpgsql stable set search_path = '' as $$
declare c private.candidates; p jsonb; t text; rid bigint; old jsonb; k text; was text; new text; quotes text; prim text;
  -- whether a charity is exempt, files or still exists is for the owner
  standing constant text := 'revo(k|cation)|withdr[ae]w|no longer|(lost|losing) (its|the) (tax|exempt|status)|stopped (filing|operating)|no (tax |irs )?(filings?|returns?|postcards?)\M|dissol|shut(ting)? down|\mclosed\M|ceased|inactive|dormant|defunct|not (tax.)?exempt|fiscal(ly)? sponsor';
begin
  select * into c from private.candidates where id = p_cand; p := c.payload; t := p->>'table';
  if c.kind is distinct from 'update' or p->'fuller_text' is distinct from 'true'::jsonb or coalesce(p->'changes','{}') = '{}' then return false; end if;
  rid := (p->>'id')::bigint;
  if t = 'charities' then select to_jsonb(x) into old from public.charities x where id = rid;
  elsif t = 'icon_charities' then select to_jsonb(x) into old from public.icon_charities x where id = rid and status = 'live';
  else return false; end if;
  if old is null then return false; end if;

  select string_agg(quote, E'\n'), string_agg(quote, E'\n') filter (where coalesce(audit_class,source_class) = 'primary')
    into quotes, prim from private.evidence where candidate_id = c.id and audit_result = 'supported';
  if prim is null or exists (select 1 from private.evidence where candidate_id = c.id and audit_result = 'not_supported') then return false; end if;

  -- once the owner has turned down a change to this entry's text, the next one is theirs too
  if exists (select 1 from private.candidates x where x.id <> c.id and x.kind = 'update' and x.payload->>'table' = t and x.payload->>'id' = p->>'id'
             and x.payload->'changes' ?| array['description','mission_statement','significance']
             and (x.spot_result = 'wrong' or exists (select 1 from private.review_items r where r.candidate_id = x.id and r.status = 'rejected'))) then return false; end if;

  for k in select jsonb_object_keys(p->'changes') loop
    if not (t = 'charities' and k in ('description','mission_statement') or t = 'icon_charities' and k = 'significance') then return false; end if;
    was := coalesce(old->>k,''); new := coalesce(p->'changes'->>k,'');
    if length(new) <= length(was) or length(new) > 2000 or new ~* 'https?:|www\.|<[a-z/]' then return false; end if;
    if new ~* standing and not was ~* standing then return false; end if;
    -- wording the owner edited or asked for in a note stays until they say otherwise
    if was <> '' and exists (select 1 from private.candidates x join private.review_items r on r.candidate_id in (x.id, x.parent_id)
        where x.status = 'published' and position(to_jsonb(was)::text in x.payload::text) > 0
          and (r.status = 'edited' or r.status <> 'undone' and btrim(coalesce(r.note,'')) <> '')) then return false; end if;
    if exists (select 1 from private.amounts(new) a where not exists (
        select 1 from private.amounts(was || E'\n' || case when a.money then prim else quotes end) b
        where b.n = a.n or abs(b.n - a.n) <= least(a.step / 2, b.n * 0.05))) then return false; end if;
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
       -- routine since 011: rewording that changes no facts
       and not private.wording_only(p)
       -- routine since 013: fuller text, every number of it sourced
       and not private.fuller_text(c.id)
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

revoke all on function private.amounts(text) from public, anon, authenticated;
revoke all on function private.fuller_text(bigint) from public, anon, authenticated;
commit;

select 'Done: fuller descriptions now publish once Gemini agrees' as result;
