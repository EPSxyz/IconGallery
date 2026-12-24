-- Tests for 007_source_pages.sql. Run after rules.sql on the same disposable local copy, where extensions.http is a stand-in
-- that answers by address: .../slow raises an error, .../blocked answers 403, .../pdf is a PDF, anything else is a page.
\set ON_ERROR_STOP 1
\set QUIET 1
truncate t.log;
delete from private.pages where true;
update private.settings set sprint=false, crawl_enabled=true, publish_enabled=true where true;
update private.runs set status='done', started_at=now()-interval '9 days' where true;
update private.candidates set status='rejected' where status in ('pending','returned');

set role anon; select t.as_agent('claude'); select ff_next_job()->>'run_id' r \gset
select t.ok('claims submitted', ff_submit(:r,'link',t.link('Page Coach','Page Org','Supporter',null,'{"ein":"012345678"}','Q901'),
  t.ev('https://good.example.org/a#top|primary','https://slow.example.org/slow|news','https://x.example.org/blocked|news','https://x.example.org/pdf|other','http://10.0.0.5.nip/x|other','http://127.0.0.1/admin|other','http://db.internal/x|other'))->>'result'='submitted');
select t.fails('claude cannot read pages','select ff_page(''https://good.example.org/a#top'')','only gemini');
select ff_finish(:r);
select t.as_agent('gemini');
select t.fails('needs an open run','select ff_page(''https://good.example.org/a#top'')','open a run');
select t.fails('agent cannot start fetches','select private.fetch_pages()');
select t.fails('agent cannot read the page table','select * from private.pages');
select ff_next_job()->>'run_id' g \gset
select t.ok('waiting before the fetch', ff_page('https://good.example.org/a#top')->>'state'='waiting');
select t.fails('uncited address refused','select ff_page(''https://evil.example.com/'')','only pages cited');
select t.fails('IP address refused','select ff_page(''http://127.0.0.1/admin'')','only pages cited');
select t.fails('internal name refused','select ff_page(''http://db.internal/x'')','only pages cited');
reset role;
select t.ok('fetches cited pages and the tax record, nothing else', private.fetch_pages(50)=6, (select string_agg(url,' ') from private.pages));
select t.ok('no private address stored', not exists(select 1 from private.pages where url ~ '127|internal'));
select t.ok('nothing to refetch straight away', private.fetch_pages(50)=0);
set role anon;
select t.ok('page text returned', x->>'state'='ok' and x->>'content' like '%hello%') from (select ff_page('https://good.example.org/a#top') x) z;
select t.ok('tax record returned', ff_page('https://projects.propublica.org/nonprofits/api/v2/organizations/12345678.json')->>'state'='ok');
select t.ok('error reported', x->>'state'='failed' and x->>'error' like '%timed out%') from (select ff_page('https://slow.example.org/slow') x) z;
select t.ok('block reported', x->>'state'='failed' and x->>'status'='403' and x->>'content' is null) from (select ff_page('https://x.example.org/blocked') x) z;
select t.ok('pdf reported', x->>'state'='failed' and x->>'error' like 'not a text page%') from (select ff_page('https://x.example.org/pdf') x) z;
reset role;
update private.pages set fetched_at=now()-interval '1 hour' where true;
select t.ok('only failures are retried', private.fetch_pages(50)=2, (select string_agg(url||attempts,' ') from private.pages));
update private.pages set fetched_at=now()-interval '1 hour', attempts=4 where status is distinct from 200;
select t.ok('retries stop', private.fetch_pages(50)=0);
update private.pages set fetched_at=now()-interval '3 days' where true;
update private.candidates set status='rejected' where status='pending';
select private.fetch_pages(50);
select t.ok('old pages removed', not exists(select 1 from private.pages));
\pset tuples_only on
select case when ok then 'pass ' else 'FAIL ' end || name || case when ok then '' else '  -> '||coalesce(detail,'') end from t.log;
select count(*) filter (where ok)||' passed, '||count(*) filter (where not ok)||' failed' from t.log;
