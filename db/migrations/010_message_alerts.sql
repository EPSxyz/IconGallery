-- Alerts on the reviewer's phone when a message arrives through the site's forms.
-- Run once, after 007. It works before or after 008 and 009, and running it again keeps the devices already set up.
begin;

create extension if not exists pg_net with schema extensions;  -- sends web requests in the background, so the forms never wait for an alert

-- The key pair that identifies this site to Apple, Google and Mozilla. Made in the reviewer's browser the first time
-- alerts are turned on. The private half can't be read back through the site.
create table if not exists private.alert_key (
  one boolean primary key default true check (one),
  public_key text not null,
  private_key text not null,
  last_request bigint
);
-- Each device that asked for alerts
create table if not exists private.alert_devices (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  saved_at timestamptz not null default now()
);
revoke all on private.alert_key, private.alert_devices from public, anon, authenticated;

-- Hands an alert to the website, which signs it and passes it on. It never carries what the visitor wrote.
create or replace function private.send_alert(p_title text, p_body text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare k private.alert_key; d jsonb; r bigint;
begin
  select * into k from private.alert_key;
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))) into d from private.alert_devices;
  if k.public_key is null or d is null then return false; end if;
  r := net.http_post(
    url := 'https://www.fanfunds.org/api/alerts',
    body := jsonb_build_object('publicKey', k.public_key, 'privateKey', k.private_key, 'devices', d, 'title', p_title, 'body', p_body,
      'waiting', (select count(*) from private.messages where not done)),
    timeout_milliseconds := 15000);
  update private.alert_key set last_request = r where one;
  return true;
end $$;

create or replace function private.alert_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- a flood of spam shouldn't ring all day
  if (select count(*) from private.messages where created_at > now() - interval '1 hour') <= 20 then
    perform private.send_alert(
      case new.kind when 'donation' then 'New "I donated" note' when 'claim' then 'New profile claim' else 'New message' end,
      'Tap to read it on the review page.');
  end if;
  return null;
exception when others then
  raise warning 'alert not sent: %', sqlerrm;  -- the message itself must always be saved
  return null;
end $$;
revoke all on function private.send_alert(text, text), private.alert_on_message() from public, anon, authenticated;

drop trigger if exists alert_on_message on private.messages;
create trigger alert_on_message after insert on private.messages for each row execute function private.alert_on_message();

-- Gives the site's public key. The first call stores the new pair it was given; later calls ignore theirs.
create or replace function public.ff_alert_key(p_public text, p_private text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  if coalesce(p_public,'') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p_private,'') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad key'; end if;
  insert into private.alert_key (public_key, private_key) values (p_public, p_private) on conflict (one) do nothing;
  return (select public_key from private.alert_key);
end $$;

create or replace function public.ff_alert_on(p_endpoint text, p_p256dh text, p_auth text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  insert into private.alert_devices as a (endpoint, p256dh, auth) values (p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  -- old installs never say goodbye, so keep the five devices used most recently
  delete from private.alert_devices where endpoint not in (select endpoint from private.alert_devices order by saved_at desc limit 5);
  return 'on';
end $$;

create or replace function public.ff_alert_off(p_endpoint text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  delete from private.alert_devices where endpoint = p_endpoint;
  return 'off';
end $$;

create or replace function public.ff_alert_test() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return private.send_alert('Test alert', 'Alerts are working. New messages will look like this.');
end $$;

-- What came of the last alert; null while it is still on its way
create or replace function public.ff_alert_result() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return (select jsonb_build_object('status', r.status_code, 'error', r.error_msg, 'answer', left(r.content, 500))
          from net._http_response r join private.alert_key k on k.last_request = r.id);
end $$;

revoke all on function public.ff_alert_key(text, text), public.ff_alert_on(text, text, text), public.ff_alert_off(text),
  public.ff_alert_test(), public.ff_alert_result() from public, anon, authenticated;
grant execute on function public.ff_alert_key(text, text), public.ff_alert_on(text, text, text), public.ff_alert_off(text),
  public.ff_alert_test(), public.ff_alert_result() to authenticated;

commit;
notify pgrst, 'reload schema';
select 'All set: now turn on alerts from the Messages tab' as result;
