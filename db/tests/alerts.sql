-- Behaviour tests for message alerts (010), with a stand-in for pg_net. Run against a disposable, empty local database only,
-- from the repository's root: it creates what it needs, loads 005, 007's message function and 010, and writes test rows.
\set ON_ERROR_STOP 1
\set QUIET 1
do $$ declare r text; begin foreach r in array array['anon','authenticated'] loop
  if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if; end loop; end $$;
create schema private; create schema auth; create schema net;
create function private.need_reviewer() returns void language plpgsql as $$ begin
  if coalesce(current_setting('t.reviewer', true),'') <> 'yes' then raise exception 'not a reviewer' using errcode = '42501'; end if; end $$;
create table net.sent (id bigserial, url text, body jsonb);
create table net._http_response (id bigint, status_code int, error_msg text, content text);
create function net.http_post(url text, body jsonb, timeout_milliseconds int) returns bigint language plpgsql as $$ declare i bigint; begin
  if current_setting('t.broken', true) = 'yes' then raise exception 'network down'; end if;
  insert into net.sent (url, body) values (url, body) returning id into i; return i; end $$;
\i db/migrations/005_messages.sql
\! sed '/create extension/d' db/migrations/010_message_alerts.sql > /tmp/010_without_extension.sql
\i /tmp/010_without_extension.sql
\i /tmp/010_without_extension.sql

create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', n; end if; raise notice 'ok: %', n; end $$;
create function pg_temp.fails(n text, q text, want text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then perform pg_temp.ok(n, sqlerrm ~ want); return; end; raise exception 'FAILED, was allowed: %', n; end $$;
create function pg_temp.say(t text) returns text language sql as $$ select public.ff_message_send('contact', jsonb_build_object('name','Visitor','email','v@example.com','message',t)) $$;

select pg_temp.say('before any device');
select pg_temp.ok('no device, no alert', (select count(*) = 0 from net.sent));
set role anon;
select pg_temp.fails('visitors cannot add a device', $$select public.ff_alert_on('https://x','a','b')$$, 'permission denied');
select pg_temp.fails('visitors cannot read the key', 'select * from private.alert_key', 'permission denied');
reset role; set role authenticated;
select pg_temp.fails('only the reviewer', $$select public.ff_alert_on('https://x','a','b')$$, 'not a reviewer');
select pg_temp.fails('only the reviewer can test', 'select public.ff_alert_test()', 'not a reviewer');
set t.reviewer = 'yes';
select pg_temp.fails('bad key refused', $$select public.ff_alert_key('x','y')$$, 'bad key');
select pg_temp.ok('key kept', public.ff_alert_key(repeat('A',87), repeat('B',43)) = repeat('A',87));
select pg_temp.ok('first key stays', public.ff_alert_key(repeat('C',87), repeat('D',43)) = repeat('A',87));
select public.ff_alert_on('https://push/' || g, 'p', 'a') from generate_series(1,3) g;
select public.ff_alert_on('https://push/1', 'p2', 'a');
select public.ff_alert_off('https://push/3');
reset role;
select pg_temp.ok('devices saved, renewed and removed', (select count(*) = 2 from private.alert_devices));
set role anon; select pg_temp.say('secret words'); reset role;
select pg_temp.ok('one alert, to both devices', (select count(*) = 1 and bool_and(jsonb_array_length(body->'devices') = 2 and (body->>'waiting')::int = 2) from net.sent));
select pg_temp.ok('nothing the visitor wrote', (select bool_and(body::text !~ 'secret|Visitor|example.com') from net.sent));
insert into net._http_response values (1, 200, null, '{"sent":2,"problems":[]}');
select pg_temp.ok('result readable', (public.ff_alert_result()->>'status') = '200');
set t.broken = 'yes'; select pg_temp.say('while alerts are broken'); set t.broken = 'no';
select pg_temp.ok('message saved anyway', (select count(*) = 3 from private.messages));
select pg_temp.say('flood ' || g) from generate_series(1,40) g;
select pg_temp.ok('a flood stops ringing', (select count(*) = 18 from net.sent));
select pg_temp.ok('test alert', public.ff_alert_test());
