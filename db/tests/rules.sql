-- Behaviour tests for the pipeline rules. Run against a disposable local copy only: it writes test rows.
\set ON_ERROR_STOP 1
\set QUIET 1
create schema t;
create table t.keys(a text, k text);
insert into t.keys select x, private.create_agent_key(x) from unnest(array['claude','gemini']) x;
insert into private.reviewers values ('owner@example.com');
grant usage on schema t to anon, authenticated; grant select on t.keys to anon, authenticated;
create table t.log(name text, ok boolean, detail text); grant all on t.log to anon, authenticated;
create function t.as_agent(a text) returns void language plpgsql as $$ begin
  perform set_config('request.headers', json_build_object('x-agent-key',(select k from t.keys where keys.a=as_agent.a))::text, false); end $$;
create function t.ok(n text, c boolean, d text default null) returns void language sql as $$ insert into t.log values (n, coalesce(c,false), d) $$;
create function t.fails(n text, q text, want text default null) returns void language plpgsql as $$ begin
  begin execute q; exception when others then insert into t.log values (n, want is null or sqlerrm ~* want, sqlerrm); return; end;
  insert into t.log values (n, false, 'was allowed'); end $$;
create function t.ev(variadic u text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('url',split_part(x,'|',1),'source_class',split_part(x,'|',2),'quote','A long enough supporting quote.','publisher','P')) from unnest(u) x $$;
create function t.link(who text, org text, rel text, sig text default null, extra jsonb default '{}', wd text default 'Q1') returns jsonb language sql as $$
  select jsonb_build_object('icon',jsonb_build_object('name',who,'category','Coach','wikidata_id',wd),'charity',jsonb_build_object('name',org)||extra,'relationship_type',rel,'significance',sig) $$;
create view t.evs as select * from private.evidence; grant select on t.evs to anon;
create view t.cand as select * from private.candidates; grant select on t.cand to anon, authenticated;
create view t.items as select * from private.review_items; grant select on t.items to anon, authenticated;
-- audits a waiting claim: verdict and per-source result as given
create function t.audit(run bigint, cand bigint, v text, res text, conc text[] default '{}', sug jsonb default null) returns text language sql as $$
  select ff_audit(run,cand,v,(select jsonb_agg(jsonb_build_object('evidence_id',id,'result',case when res='mixed' then case when rn=1 then 'supported' else 'not_supported' end else res end)) from (select id,row_number() over(order by id) rn from t.evs where candidate_id=cand) z),null,sug,conc)->>'result' $$;

set role anon;
select t.fails('no key refused','select ff_next_job()','key');
select set_config('request.headers','{"x-agent-key":"nope"}',false);
select t.fails('bad key refused','select ff_next_job()','not recognised');
select t.as_agent('claude');
select t.ok('off by default', ff_next_job()->>'why' = 'pipeline is switched off');
select t.fails('agent cannot read private tables','select * from private.candidates');
select t.fails('agent cannot delete','delete from public.icons');
select t.fails('agent cannot insert','insert into public.icons(name) values (''x'')');
select t.fails('agent cannot update','update public.charities set annual_revenue=1');
select t.fails('agent cannot call publish directly','select private.publish(1,true)');
select t.fails('agent cannot review','select ff_review_list()');
select t.fails('agent cannot change settings','select ff_settings(''{}'')');
reset role;
update private.settings set crawl_enabled=true, publish_enabled=true where true;
update public.icon_charities set relationship_type='Ambassador' where icon_id=(select id from public.icons where name='Lionel Messi');
insert into private.funnel(name,name_key,category,reason,source) select 'Seed '||g||c, private.key('Seed '||g||c), c, 'test reason', 'award' from generate_series(1,20) g, unnest(array['Athlete','Coach']) c;
insert into private.funnel(name,name_key,category,reason,source,icon_id) select name,private.key(name),'Athlete','backfill','backfill',id from public.icons on conflict do nothing;

set role anon; select t.as_agent('claude');
create temp table j as select ff_next_job() x;
select x->>'run_id' as r from j \gset
select t.ok('crawl batch of 12', jsonb_array_length(x->'items')=12 and x->>'job'='crawl') from j;
select t.ok('daily batch: existing entries first, room for two new', (select count(*)=10 from jsonb_array_elements(x->'items') i where i->>'source'='backfill')) from j;
select t.ok('items carry the live text', x#>>'{items,0,known_ties,0,link_id}' is not null) from j;
select t.fails('out-of-scope category refused',format('select ff_submit(%s,''link'',jsonb_set(t.link(''Pop Star'',''Good Org'',''Supporter''),''{icon,category}'',''"Musician"''),t.ev(''https://a.org/1|primary''))',(select x->>'run_id' from j)),'category');
select t.ok('second run blocked while open', ff_next_job()->>'job'='none');
select t.fails('no evidence refused',format('select ff_submit(%s,''link'',t.link(''A'||'B'',''Org'',''Supporter''),''[]'')',:r),'evidence');
select t.fails('slash-joined charity refused',format('select ff_submit(%s,''link'',t.link(''Ann B'',''X / Y'',''Supporter''),t.ev(''https://a.org/1|primary''))',:r),'one charity');
select t.fails('old relationship refused',format('select ff_submit(%s,''link'',t.link(''Ann B'',''Some Org'',''Affiliated''),t.ev(''https://a.org/1|primary''))',:r),'relationship');
select t.fails('financials cannot be edited',format('select ff_submit(%s,''update'',''{"table":"charities","id":1,"changes":{"annual_revenue":5}}'',t.ev(''https://a.org/1|primary''))',:r),'cannot be changed');
select t.fails('unverified needs a live tie',format('select ff_submit(%s,''link'',t.link(''Ann B'',''Some Org'',''Supporter''),''[]'',''{unverified}'')',:r),'unverified');
select ff_submit(:r,'update',jsonb_build_object('table','icon_charities','id',(select l.id from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='Nick Bosa'),'label','Nick Bosa','changes','{"status":"ended"}'::jsonb),'[]','{unverified}')->>'candidate_id' c15 \gset
select t.fails('claude cannot audit',format('select ff_audit(%s,1,''agree'',''[]'')',:r),'only gemini');
create function pg_temp.s(k text, p jsonb, e jsonb, c text[] default '{}') returns text language sql as $$ select ff_submit((select (x->>'run_id')::bigint from j),k,p,e,c)->>'candidate_id' $$;
select pg_temp.s('link',t.link('Clean Pass','Good Org','Ambassador','Named role','{"ein":"111111111"}','Q10'),t.ev('https://good.org/a|primary')) c1 \gset
select pg_temp.s('link',t.link('Two News','News Org','Supporter',null,'{}','Q11'),t.ev('https://a.com/1|news','https://www.b.com/2|news')) c2 \gset
select pg_temp.s('link',t.link('Same Outlet','News Org','Supporter',null,'{}','Q12'),t.ev('https://a.com/1|news','https://www.a.com/2|news')) c3 \gset
select pg_temp.s('link',t.link('Disagree Me','Good Org','Ambassador',null,'{}','Q13'),t.ev('https://good.org/b|primary')) c4 \gset
select pg_temp.s('link',t.link('Conflict Me','Good Org','Ambassador',null,'{}','Q14'),t.ev('https://good.org/c|primary','https://a.com/9|news')) c5 \gset
select pg_temp.s('link',t.link('No Wikidata','Good Org','Supporter',null,'{}',null),t.ev('https://good.org/d|primary')) c6 \gset
select pg_temp.s('link',t.link('Big Money','Good Org','Supporter','Gave $2 million','{}','Q16'),t.ev('https://a.com/3|news','https://b.com/3|news')) c7 \gset
select pg_temp.s('link',t.link('Closed Org','Gone Org','Supporter',null,'{}','Q17'),t.ev('https://gone.org/d|primary'),'{charity_status}') c8 \gset
select pg_temp.s('link',jsonb_set(t.link('LeBron James','LeBron James Family Foundation','Supporter',null,'{}','Q36159'),'{icon,category}','"Athlete"'),t.ev('https://lebron.org/d|primary')) c9 \gset
select pg_temp.s('link',t.link('Ein Unsure','Mystery Org','Supporter',null,'{"ein":"222222222"}','Q18'),t.ev('https://m.org/d|primary'),'{ein_uncertain}') c10 \gset
select pg_temp.s('link',t.link('No Sponsor','Program X','Fiscally sponsored program',null,'{}','Q19'),t.ev('https://x.org/d|primary')) c11 \gset
select pg_temp.s('link',t.link('False Claim','Good Org','Founder',null,'{}','Q20'),t.ev('https://good.org/z|primary')) c12 \gset
select pg_temp.s('recognition','{"icon":{"name":"Clean Pass","category":"Coach","wikidata_id":"Q10"},"recognition":{"name":"Test Award"},"year":2025,"level":"winner"}',t.ev('https://league.com/a|primary')) c13 \gset
select pg_temp.s('link',jsonb_set(t.link('Lionel Messi','UNICEF','Affil','Goodwill Ambassador','{}','Q615'),'{relationship_type}','"Ambassador"'),t.ev('https://unicef.org/m|primary')) c14 \gset
select t.ok('same claim twice is a duplicate', ff_submit(:r,'link',t.link('Clean Pass','Good Org','Ambassador',null,'{"ein":"111111111"}','Q10'),t.ev('https://good.org/a|primary'))->>'result'='duplicate');
select ff_finish(:r,'done');
select t.ok('claude rests next day', ff_next_job()->>'why'='rest day');
select t.as_agent('gemini');
create temp table g as select ff_next_job() x; select x->>'run_id' as gr from g \gset
select t.ok('gemini gets the audit with quotes', x->>'job'='audit' and jsonb_array_length(x->'items')=15 and exists(select 1 from jsonb_array_elements(x->'items') i where i#>>'{evidence,0,quote}' is not null)) from g;
select t.fails('gemini cannot submit',format('select ff_submit(%s,''link'',t.link(''Z Z'',''Q'',''Supporter''),t.ev(''https://a.org/1|primary''))',:gr),'only claude');
select t.fails('audit must cover every source',format('select ff_audit(%s,%s,''agree'',''[]'')',:gr,:c1),'not checked');
select t.ok('clean primary publishes', t.audit(:gr,:c1,'agree','supported')='published');
select t.ok('two news outlets publish', t.audit(:gr,:c2,'agree','supported')='published');
create function pg_temp.why(c bigint) returns text[] language sql as $$ select flags from t.cand where id=c and status='returned' $$;
select t.audit(:gr,:c3,'agree','supported'); select t.ok('same outlet twice = few_sources', pg_temp.why(:c3)='{few_sources}', pg_temp.why(:c3)::text);
select t.audit(:gr,:c4,'disagree','supported','{}','{"relationship_type":"Supporter"}'); select t.ok('models_disagree', pg_temp.why(:c4)='{models_disagree}', pg_temp.why(:c4)::text);
select t.audit(:gr,:c5,'agree','mixed'); select t.ok('sources_conflict', pg_temp.why(:c5)='{sources_conflict}', pg_temp.why(:c5)::text);
select t.audit(:gr,:c6,'agree','supported'); select t.ok('identity_uncertain', pg_temp.why(:c6)='{identity_uncertain}', pg_temp.why(:c6)::text);
select t.audit(:gr,:c7,'agree','supported'); select t.ok('needs_primary', pg_temp.why(:c7)='{needs_primary}', pg_temp.why(:c7)::text);
select t.audit(:gr,:c8,'agree','supported'); select t.ok('charity_status', pg_temp.why(:c8)='{charity_status}', pg_temp.why(:c8)::text);
select t.ok('agreed correction to an unsourced live entry publishes', t.audit(:gr,:c9,'agree','supported')='published');
select t.audit(:gr,:c10,'agree','supported'); select t.ok('ein_uncertain', pg_temp.why(:c10)='{ein_uncertain}', pg_temp.why(:c10)::text);
select t.audit(:gr,:c11,'agree','supported'); select t.ok('unnamed sponsor held', pg_temp.why(:c11)='{needs_primary}', pg_temp.why(:c11)::text);
select t.audit(:gr,:c12,'disagree','not_supported'); select t.ok('false claim goes back to Claude', pg_temp.why(:c12) is not null);
select t.ok('unverifiable live tie goes to the owner', t.audit(:gr,:c15,'agree','supported')='in_review');
select t.ok('and stays live', (select l.status='live' from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='Nick Bosa'));
select t.ok('returned claims are not in the owner''s log', (select count(*) from t.items where status='open')=1, (select count(*)::text from t.items where status='open'));
select t.ok('award publishes', t.audit(:gr,:c13,'agree','supported')='published');
select t.ok('existing tie gets its source', t.audit(:gr,:c14,'agree','supported') = 'published', pg_temp.why(:c14)::text);
select t.ok('suggestion added', ff_suggest(:gr,'Brand New Person','Broadcaster',null,'known for giving')->>'result'='added');
select t.ok('known name not re-added', ff_suggest(:gr,'Kylian Mbappe','Athlete',null,'known for giving')->>'result'='already_known');
select ff_finish(:gr);
reset role;
update private.runs set started_at=now()-interval '3 days' where true;
set role anon; select t.as_agent('claude'); create temp table j2 as select ff_next_job() x; select x->>'run_id' as r2 from j2 \gset
select t.ok('claude gets returned claims with the reasons', jsonb_array_length(x->'follow_ups')=9 and x#>>'{follow_ups,0,sent_back_by}'='gemini' and x#>>'{follow_ups,0,evidence,0,result}' is not null, x->>'follow_ups') from j2;
select t.fails('resubmission needs an answer',format('select ff_submit(%s,''link'',t.link(''Same Outlet'',''News Org'',''Supporter'',null,''{}'',''Q12''),t.ev(''https://a.com/1|news''),''{}'',%s)',:r2,:c3),'what you changed');
create function pg_temp.re(old bigint, p jsonb, e jsonb) returns text language sql as $$ select ff_submit((select (x->>'run_id')::bigint from j2),'link',p,e,'{}',old,'I stand by this claim.')->>'candidate_id' $$;
select pg_temp.re(:c3,t.link('Same Outlet','News Org','Supporter',null,'{}','Q12'),t.ev('https://a.com/1|news')) c3 \gset
select pg_temp.re(:c4,t.link('Disagree Me','Good Org','Ambassador',null,'{}','Q13'),t.ev('https://good.org/b|primary')) c4 \gset
select pg_temp.re(:c5,t.link('Conflict Me','Good Org','Supporter',null,'{}','Q14'),t.ev('https://good.org/c|primary')) c5 \gset
select pg_temp.re(:c6,t.link('No Wikidata','Good Org','Supporter',null,'{}',null),t.ev('https://good.org/d|primary')) c6 \gset
select pg_temp.re(:c11,t.link('No Sponsor','Program X','Fiscally sponsored program',null,'{}','Q19'),t.ev('https://x.org/d|primary')) c11 \gset
select pg_temp.re(:c12,t.link('False Claim','Good Org','Founder',null,'{}','Q20'),t.ev('https://good.org/z|primary')) c12 \gset
select t.ok('claude can drop a claim', ff_withdraw(:r2,:c7,'No official source for the amount.')->>'result'='withdrawn');
select t.fails('only returned claims can be dropped',format('select ff_withdraw(%s,%s,''long enough reason'')',:r2,:c1),'not sent back');
select t.ok('dropped claim stays dropped', ff_submit(:r2,'link',t.link('Big Money','Good Org','Supporter',null,'{}','Q16'),t.ev('https://a.com/3|news'))->>'result'='already_decided');
select pg_temp.re(:c8,t.link('Closed Org','Gone Org','Supporter',null,'{}','Q17'),t.ev('https://gone.org/d|primary')) c8 \gset
select ff_submit(:r2,'link',jsonb_set(t.link('LeBron James','LeBron James Family Foundation','Founder','Changed text','{}','Q36159'),'{icon,category}','"Athlete"'),t.ev('https://lebron.org/e|primary'))->>'candidate_id' c9 \gset
select ff_finish(:r2);
select t.as_agent('gemini'); create temp table g2 as select ff_next_job() x; select x->>'run_id' as gr from g2 \gset
select t.ok('gemini sees claude''s answer and its own last note', exists(select 1 from g2, jsonb_array_elements(x->'items') i where i->>'claude_response' like 'I stand%' and i#>>'{last_round,your_verdict}'='disagree'));
select t.ok('fixed claim publishes without the owner', t.audit(:gr,:c5,'agree','supported')='published');
select t.audit(:gr,:c8,'agree','supported');
select t.ok('second failure goes to the owner, not back to claude', t.audit(:gr,:c3,'agree','supported')='in_review' and t.audit(:gr,:c4,'disagree','supported','{}','{"relationship_type":"Supporter"}')='in_review'
  and t.audit(:gr,:c6,'agree','supported')='in_review' and t.audit(:gr,:c11,'agree','supported')='in_review' and t.audit(:gr,:c12,'disagree','not_supported')='in_review');
select t.audit(:gr,:c9,'agree','supported');
select t.ok('sourced live entry cannot change without the owner', (select reasons from t.items where candidate_id=:c9)='{changes_live}');
select t.ok('unsupported claim recommends reject', (select recommendation='Reject' from t.items where candidate_id=:c12));
select t.ok('script can report figures', ff_report_figures(:gr,'[{"charity_id":1,"note":"stored 1, filed 2"}]')->>'recorded'='1');
select ff_finish(:gr);
reset role;
select t.ok('published icon is live with source', (select l.sources#>>'{0,url}'='https://good.org/a' from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='Clean Pass'));
select t.ok('nothing held is live', not exists(select 1 from public.icons where name in ('False Claim','Same Outlet','No Wikidata','Big Money')));

set role authenticated;
select set_config('request.jwt.claims','{"email":"stranger@example.com"}',false);
select t.fails('stranger cannot open review','select ff_review_list()','not a reviewer');
select t.fails('stranger cannot approve','select ff_review_decide(1,''approved'')','not a reviewer');
select set_config('request.jwt.claims','{"email":"Owner@example.com"}',false);
select t.ok('owner sees open items', jsonb_array_length(ff_review_list()->'open')=(select count(*) from t.items where status='open'));
select id i4 from t.items where candidate_id=:c4 and status='open' \gset
select id i3 from t.items where candidate_id=:c3 and status='open' \gset
select id i12 from t.items where candidate_id=:c12 and status='open' \gset
select id i6 from t.items where candidate_id=:c6 and status='open' \gset
select id i11 from t.items where candidate_id=:c11 and status='open' \gset
select id i9 from t.items where candidate_id=:c9 and status='open' \gset
select ff_review_decide(:i3,'approved');
select ff_review_decide(:i4,'edited',null,'{"relationship_type":"Supporter"}');
select ff_review_decide(:i12,'rejected','no');
select ff_review_decide(:i6,'needs_research','which one?');
select ff_review_decide(:i9,'approved');
select t.fails('sponsor needed before approval',format('select ff_review_decide(%s,''approved'')',:i11),'sponsor');
select t.ok('approve publishes', exists(select 1 from public.icons where name='Same Outlet'));
select t.ok('edit applied', (select relationship_type='Supporter' from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='Disagree Me'));
select t.ok('owner sees both rounds', exists(select 1 from jsonb_array_elements(ff_review_list()->'open') o where o#>>'{previous,verdict}' is not null and o->>'response' is not null));
select t.ok('live change applied', (select relationship_type='Founder' and significance='Changed text' from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='LeBron James'));
select ff_review_undo(:i9); select ff_review_undo(:i3);
select t.ok('undo restores the old value', (select relationship_type from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='LeBron James')='Supporter');
select t.ok('undo removes the new icon', not exists(select 1 from public.icons where name='Same Outlet'));
select t.ok('undo keeps shared charity', exists(select 1 from public.charities where name='News Org'));
select ff_spot(:c2,false); select t.ok('spot check wrong removes it', not exists(select 1 from public.icons where name='Two News'));
reset role;

update private.runs set started_at=now()-interval '3 days' where true;
set role anon; select t.as_agent('claude'); drop table j; create temp table j as select ff_next_job() x; select x->>'run_id' as r from j \gset
select t.ok('needs-research comes back with the note', exists(select 1 from jsonb_array_elements(x->'follow_ups') i where i->>'reviewer_note'='which one?' and i->>'sent_back_by'='owner')) from j;
select t.ok('rejected claim is not re-raised', ff_submit(:r,'link',t.link('False Claim','Good Org','Founder',null,'{}','Q20'),t.ev('https://good.org/z|primary'))->>'result'='already_decided');
select t.ok('new source reopens it', ff_submit(:r,'link',t.link('False Claim','Good Org','Founder',null,'{}','Q20'),t.ev('https://other.org/z|primary'))->>'result'='submitted');
select t.ok('follow-up can be resubmitted', ff_submit(:r,'link',t.link('No Wikidata','Good Org','Supporter',null,'{}','Q15'),t.ev('https://good.org/d|primary'),'{}',:c6,'Added the Wikidata ID.')->>'result'='submitted');
select ff_finish(:r);
reset role;
select private.apply_financials(1,'{"filings_with_data":[{"tax_prd":202312,"formtype":0,"totrevenue":1},{"tax_prd":202412,"tax_prd_yr":2024,"formtype":2,"totrevenue":100,"totfuncexpns":50,"totassetsend":900,"totliabend":100,"contrpdpbks":25}]}');
select t.ok('financials from filing', (select net_assets=800 and entity_type='990-PF' and annual_revenue=100 and financials_year=2024 and grant_expense_ratio=0.5 from public.charities where id=1));
update private.settings set refresh_enabled=true where true;
update private.runs set started_at=now()-interval '30 hours' where true;
set role anon; select t.as_agent('claude'); drop table j; create temp table j as select ff_next_job() x;
select t.ok('monthly refresh on or after the 15th', case when extract(day from now())>=15 then x->>'job'='refresh' and jsonb_array_length(x->'items')=35 else x->>'why'='rest day' end, x->>'job') from j;
reset role;
update private.runs set status='done' where status='running';
update private.settings set sprint=true, refresh_enabled=false where true;
select count(*) bf from private.funnel where source='backfill' and status='pending' \gset
set role anon; drop table j; create temp table j as select ff_next_job() x; select x->>'run_id' as r from j \gset
select t.ok('sprint: 15 existing entries, nothing new', jsonb_array_length(x->'items')=15 and not exists(select 1 from jsonb_array_elements(x->'items') i where i->>'source'<>'backfill')) from j;
select ff_finish(:r,null,(select jsonb_agg(jsonb_build_object('funnel_id',i->'funnel_id','outcome','researched')) from j, jsonb_array_elements(x->'items') with ordinality z(i,n) where n<=10));
reset role; select t.ok('interrupted work returns to the queue', (select count(*) from private.funnel where source='backfill' and status='pending')=:bf-10); set role anon;
drop table j; create temp table j as select ff_next_job() x; select x->>'run_id' as r from j \gset
select t.ok('sprint runs back to back', x->>'job'='crawl' and jsonb_array_length(x->'items')=15) from j;
select ff_submit(:r,'link',t.link('Clean Coach','Good Org','Supporter',null,'{}','Q77'),t.ev('https://good.org/cc|primary'))->>'candidate_id' cc \gset
select ff_submit(:r,'link',t.link('Flagged Coach','Good Org','Founder',null,'{}','Q78'),t.ev('https://a.com/fc|news'))->>'candidate_id' cf \gset
select ff_finish(:r); reset role;
update private.settings set publish_enabled=false where true;
set role anon; select t.as_agent('gemini'); drop table g; create temp table g as select ff_next_job() x; select x->>'run_id' gr from g \gset
select t.ok('no suggestions during the sprint', x->>'suggest_cap'='0') from g;
select t.ok('dry run: clean waits, flagged returns', t.audit(:gr,:cc,'agree','supported')='in_review' and t.audit(:gr,:cf,'agree','supported')='returned');
select ff_finish(:gr); reset role;
set role authenticated; select ff_settings('{"publish_enabled":true}');
select t.ok('switching publishing on releases only clean claims', exists(select 1 from public.icons where name='Clean Coach') and not exists(select 1 from public.icons where name='Flagged Coach') and not exists(select 1 from t.items where candidate_id=:cc and status='open'));
reset role;
select t.ok('summary record used when no filing', private.apply_financials(2,'{"organization":{"revenue_amount":500,"asset_amount":90,"tax_period":"2025-12-01","pf_filing_requirement_code":0}}')='summary only');

-- the owner's notes (012): every button, only for Claude
set role anon; select t.as_agent('claude'); drop table if exists j; create temp table j as select ff_owner_notes() x;
select t.ok('a note left with Reject is read', exists(select 1 from jsonb_array_elements(x) n where n->>'note'='no' and n->>'decision'='rejected')) from j;
select t.ok('a note left with Needs more research is read', exists(select 1 from jsonb_array_elements(x) n where n->>'note'='which one?')) from j;
select t.ok('decisions with no note are left out', not exists(select 1 from jsonb_array_elements(x) n where coalesce(n->>'note','')='')) from j;
select t.ok('only newer notes when asked', ff_owner_notes(now()+interval '1 day')='[]');
select t.as_agent('gemini'); select t.fails('only Claude reads the notes','select ff_owner_notes()','only claude');
reset role;

-- wording-only updates (011): publish once Gemini agrees, but only when nothing but the words changes
update public.charities set verified=true, description='The foundation has run 12 camps since 2010.', mission_statement='Helps children.' where id=3;
update public.icon_charities set status='live', significance='Founded the foundation in 2010.', sources='[{"url":"https://a.org"}]' where id=3;
create function t.reword(tb text, rid bigint, ch jsonb, flag jsonb default 'true', verdict text default 'agree', res text default 'supported', conc text[] default '{}') returns text language plpgsql as $$
declare c bigint; begin
  insert into private.candidates (run_id, kind, payload, dedupe_key, status, audit_verdict, concerns, round)
    values ((select max(id) from private.runs), 'update', jsonb_build_object('table',tb,'id',rid,'label','x','changes',ch,'wording_only',flag), 'reword|'||gen_random_uuid(), 'pending', verdict, conc, 1) returning id into c;
  insert into private.evidence (candidate_id, url, publisher, source_class, quote, domain, audit_result)
    values (c, 'https://a.org/1', 'P', 'primary', 'A long enough supporting quote.', 'a.org', res);
  return private.decide(c); end $$;
select t.ok('reworded charity text publishes', t.reword('charities',3,'{"description":"The charity has run 12 camps since 2010."}')='published');
select t.ok('and the live text is the new one', (select description='The charity has run 12 camps since 2010.' from public.charities where id=3));
select t.ok('reworded tie text publishes', t.reword('icon_charities',3,'{"significance":"Founded the charity in 2010."}')='published');
select t.ok('without the mark it goes to the owner', t.reword('charities',3,'{"description":"The group has run 12 camps since 2010."}','null')='in_review');
select t.ok('a new number goes to the owner', t.reword('charities',3,'{"description":"The charity has run 15 camps since 2010."}')='in_review');
select t.ok('a changed role goes to the owner', t.reword('icon_charities',3,'{"significance":"Founded the group in 2010.","relationship_type":"Supporter"}')='in_review');
select t.ok('ending a tie goes to the owner', t.reword('icon_charities',3,'{"status":"ended"}')='in_review');
select t.ok('a new name goes to the owner', t.reword('charities',3,'{"name":"Other"}')='in_review');
select t.ok('a person''s row goes to the owner', t.reword('icons',3,'{"name":"Other"}')='in_review');
select t.ok('clearing text goes to the owner', t.reword('charities',3,'{"description":null}')='in_review');
select t.ok('a rewording Gemini disputes does not publish', t.reword('charities',3,'{"description":"The body has run 12 camps since 2010."}','true','disagree')='returned');
select t.ok('a rewording with a concern does not publish', t.reword('charities',3,'{"description":"The body has run 12 camps since 2010."}','true','agree','supported','{charity_status}')='returned');

-- fuller text (013): longer descriptions publish once Gemini agrees, if every number is sourced
update public.charities set verified=true, description='It has run 12 camps since 2010.', mission_statement='Helps children.' where id=3;
update public.icon_charities set status='live', significance='Founded it in 2010.', sources='[{"url":"https://a.org"}]' where id=3;
select t.ok('amounts are read', (select count(*) from private.amounts('$2.7 million in 2024, 1,020 schools, $312,000') where (n,step,money) in ((1020,0,false),(2024,0,false),(312000,1000,true),(2700000,100000,true)))=4);
create function t.fuller(tb text, ch jsonb, q text default 'Tax year 2024: revenue 2683343, grants_paid 312288. It reached 1,020 schools.', cls text default 'primary', res text default 'supported',
  verdict text default 'agree', conc text[] default '{}', flag jsonb default 'true', rid bigint default 3) returns text language plpgsql as $$
declare c bigint; begin
  insert into private.candidates (run_id, kind, payload, dedupe_key, status, audit_verdict, concerns, round)
    values ((select max(id) from private.runs), 'update', jsonb_build_object('table',tb,'id',rid,'label','x','changes',ch,'fuller_text',flag), 'fuller|'||gen_random_uuid(), 'pending', verdict, conc, 1) returning id into c;
  insert into private.evidence (candidate_id, url, publisher, source_class, quote, domain, audit_result)
    values (c, 'https://a.org/1', 'P', 'primary', 'A quote that is long enough and has no number.', 'a.org', 'supported'), (c, 'https://b.org/1', 'P', cls, q, 'b.org', res);
  return private.decide(c); end $$;
select t.ok('a number with no source goes to the owner', t.fuller('charities','{"description":"The charity has run 12 camps since 2010 and has reached 1,500 schools."}')='in_review');
select t.ok('a wrong rounding goes to the owner', t.fuller('charities','{"description":"The charity runs camps. In 2024 it took in $2.9 million and paid grants."}')='in_review');
select t.ok('a near year is not a match', t.fuller('charities','{"description":"The charity runs camps. In 2023 it took in $2.7 million and paid grants."}')='in_review');
select t.ok('money needs a primary source', t.fuller('charities','{"description":"The charity runs camps. In 2024 it took in $2.7 million and paid grants."}',cls=>'news')='in_review');
select t.ok('without the mark fuller text goes to the owner', t.fuller('charities','{"description":"The charity runs camps for children every summer."}',flag=>'null')='in_review');
select t.ok('lost status goes to the owner', t.fuller('charities','{"description":"The charity ran camps. The IRS revoked its exemption in 2024."}')='in_review');
select t.ok('shorter text goes to the owner', t.fuller('charities','{"description":"It runs camps."}')='in_review');
select t.ok('a link in the text goes to the owner', t.fuller('charities','{"description":"The charity runs camps for children. See www.a.org."}')='in_review');
select t.ok('another column along with it goes to the owner', t.fuller('charities','{"description":"The charity runs camps for children every summer.","donation_url":"https://a.org/x"}')='in_review');
select t.ok('a person''s row goes to the owner', t.fuller('icons','{"name":"A much longer name"}')='in_review');
select t.ok('a refused source sends it back', t.fuller('charities','{"description":"The charity runs camps for children every summer."}',res=>'not_supported')='returned');
select t.ok('a dispute sends it back', t.fuller('charities','{"description":"The charity runs camps for children every summer."}',verdict=>'disagree')='returned');
select t.ok('a concern sends it back', t.fuller('charities','{"description":"The charity runs camps for children every summer."}',conc=>'{charity_status}')='returned');
select t.ok('fuller charity text publishes', t.fuller('charities','{"description":"The charity has run 12 camps since 2010 and reached 1,020 schools. In 2024 it took in $2.7 million and gave about $312,000 in grants."}')='published');
select t.ok('and it is live', (select description like '%$312,000 in grants.' from public.charities where id=3));
select t.ok('fuller tie text publishes', t.fuller('icon_charities','{"significance":"Started it in 2010 and still speaks at its camps."}')='published');
update public.charities set verified=true, description=null where id=4;
select t.ok('a first description publishes', t.fuller('charities','{"description":"The charity reached 1,020 schools."}',rid=>4)='published');
select t.ok('a second, longer text publishes', t.fuller('charities','{"description":"The charity reached 1,020 schools and runs camps for children."}',rid=>4)='published');
insert into private.review_items (candidate_id, reasons, question, recommendation, status) select max(id), '{x}', 'q', 'r', 'edited' from private.candidates;
select t.ok('wording the owner edited goes to the owner', t.fuller('charities','{"description":"The charity reached 1,020 schools and runs camps for children every single summer."}',rid=>4)='in_review');
update private.candidates set spot_result='wrong' where id=(select max(id) from private.candidates where status='published' and payload->>'table'='icon_charities');
select t.ok('after Wrong, remove it, the next one goes to the owner', t.fuller('icon_charities','{"significance":"Started it in 2010 and still speaks at its camps each year."}')='in_review');
-- spoken answers (014): Claude can read the open list and save answers, but only the owner can apply one
select (select r.id from private.review_items r join private.candidates c on c.id=r.candidate_id where r.status='open' and c.kind='update' order by 1 limit 1) up \gset
insert into private.candidates (run_id, kind, payload, dedupe_key, status, audit_verdict) select max(id), 'link', t.link('Spoken Coach','Spoken Org','Supporter','Gives.','{}','Q777'), 'spoken|1', 'in_review', 'agree' from private.runs returning id ca \gset
insert into private.review_items (candidate_id, reasons, question, recommendation) values (:ca, '{x}', 'Is Spoken Coach a supporter of Spoken Org?', 'Approve') returning id as it \gset
set role anon; select t.as_agent('claude');
select t.ok('Claude reads the open list', exists(select 1 from jsonb_array_elements(ff_review_open()) x where (x->>'id')::bigint=:it and x->'answer'='null'));
select t.ok('and it holds every open item', jsonb_array_length(ff_review_open())=(select count(*) from t.items where status='open'));
select t.ok('an answer is saved', ff_review_propose(:it,'rejected','no, drop that')='rejected');
select t.ok('a new answer replaces it', ff_review_propose(:it,'edited','yes but call them an ambassador','Use the title the charity uses.','{"relationship_type":"Ambassador"}')='edited');
select t.ok('the list shows the newest answer', (select x#>>'{answer,decision}' from jsonb_array_elements(ff_review_open()) x where (x->>'id')::bigint=:it)='edited');
select t.ok('a saved answer publishes nothing', (select status from t.items where id=:it)='open' and not exists(select 1 from public.icons where name='Spoken Coach'));
select t.ok('and is not a note yet', not exists(select 1 from jsonb_array_elements(ff_owner_notes()) n where n->>'note'='Use the title the charity uses.'));
select t.fails('Claude cannot decide',format('select ff_review_decide(%s,''approved'')',:it),'permission denied');
select t.fails('Claude cannot read answers as the owner','select ff_review_proposals()','permission denied');
select t.fails('Claude cannot write the table directly','select * from private.spoken_answers','permission denied');
select t.fails('an answer needs the owner''s words',format('select ff_review_propose(%s,''approved'','' '')',:it),'own words');
select t.fails('an unknown decision is refused',format('select ff_review_propose(%s,''publish'',''yes'')',:it),'bad decision');
select t.fails('an unknown item is refused','select ff_review_propose(0,''approved'',''yes'')','not open');
select t.fails('changes need the decision edited',format('select ff_review_propose(%s,''approved'',''yes'',null,''{"significance":"x"}'')',:it),'only the decision edited');
select t.fails('edited needs changes',format('select ff_review_propose(%s,''edited'',''yes'')',:it),'say what to change');
select t.fails('other fields cannot be edited',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"icon":"x"}'')',:it),'cannot edit');
select t.fails('a made-up relationship is refused',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"relationship_type":"Friend"}'')',:it),'bad relationship_type');
select t.fails('a null relationship is refused',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"relationship_type":null}'')',:it),'bad relationship_type');
select t.fails('a donate link must be a web address',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"donation_url":"javascript:x"}'')',:it),'bad donation_url');
select t.fails('a sponsored program needs its sponsor',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"relationship_type":"Fiscally sponsored program"}'')',:it),'name the sponsor');
select t.fails('an update cannot be edited',format('select ff_review_propose(%s,''edited'',''yes'',null,''{"significance":"x"}'')',:up),'needs_research');
select t.ok('an answer can be taken back', ff_review_propose(:up,'rejected','no')='rejected' and ff_review_propose(:up,'clear')='cleared');
select t.as_agent('gemini');
select t.fails('Gemini cannot read the open list','select ff_review_open()','only claude');
select t.fails('Gemini cannot save answers',format('select ff_review_propose(%s,''approved'',''yes'')',:it),'only claude');
reset role; set role authenticated;
select set_config('request.jwt.claims','{"email":"stranger@example.com"}',false);
select t.fails('a stranger cannot read answers','select ff_review_proposals()','not a reviewer');
select t.fails('a signed-in account cannot save answers',format('select ff_review_propose(%s,''approved'',''yes'')',:it),'permission denied');
select set_config('request.jwt.claims','{"email":"Owner@example.com"}',false);
select t.ok('the owner sees the one answer left', (select jsonb_array_length(x)=1 and (x#>>'{0,item_id}')::bigint=:it and x#>>'{0,said}'='yes but call them an ambassador' from ff_review_proposals() x));
select t.ok('the owner applies it', (select ff_review_decide((x#>>'{0,item_id}')::bigint, x#>>'{0,decision}', x#>>'{0,note}', x#>'{0,changes}') from ff_review_proposals() x)='edited');
select t.ok('an applied answer is no longer waiting', ff_review_proposals()='[]');
reset role;
select t.ok('and it is live as edited', exists(select 1 from public.icon_charities l join public.icons i on i.id=l.icon_id where i.name='Spoken Coach' and l.relationship_type='Ambassador'));
set role anon; select t.as_agent('claude');
select t.ok('the spoken comment reaches the daily run', exists(select 1 from jsonb_array_elements(ff_owner_notes()) n where n->>'note'='Use the title the charity uses.'));
select t.fails('a decided item takes no answer',format('select ff_review_propose(%s,''approved'',''yes'')',:it),'not open');
reset role;

\pset tuples_only on
select case when ok then 'pass ' else 'FAIL ' end || name || case when ok then '' else '  -> '||coalesce(detail,'') end from t.log;
select count(*) filter (where ok)||' passed, '||count(*) filter (where not ok)||' failed' from t.log;
