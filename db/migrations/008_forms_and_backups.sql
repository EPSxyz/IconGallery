-- One script for two things: only the website can send messages, and a read-only login for the nightly backup.
-- Run once, after 007. It ends by showing two values, each to be pasted where its row says.
-- They are shown only once. Running it again makes new ones, and both must then be pasted again.
begin;

-- ─── Forms: a key only the website has, and a limit for each visitor ───

create table if not exists private.form_key (
  one boolean primary key default true check (one),
  key_hash text not null,
  required boolean not null default false  -- turns itself on the first time the website uses the key, so the forms never stop working
);
-- How many messages each visitor has sent today. The code can't be turned back into an address, and rows go after a day.
create table if not exists private.form_senders (
  sender text primary key,
  sent int not null default 1,
  first_at timestamptz not null default now()
);
revoke all on private.form_key, private.form_senders from public, anon, authenticated;

create or replace function private.check_form_sender() returns void language plpgsql security definer set search_path = '' as $$
declare h jsonb := coalesce(nullif(current_setting('request.headers', true),'')::jsonb, '{}'); f private.form_key; who text; n int;
begin
  select * into f from private.form_key;
  if not found then return; end if;
  if encode(sha256(convert_to(coalesce(h->>'x-form-key',''),'utf8')),'hex') <> f.key_hash then
    if f.required then raise exception 'messages must come from the website' using errcode = '42501'; end if;
    return;
  end if;
  if not f.required then update private.form_key set required = true where one; end if;

  who := h->>'x-form-sender';
  if coalesce(who,'') !~ '^[0-9a-f]{32}$' then return; end if;
  delete from private.form_senders where first_at < now() - interval '1 day';
  insert into private.form_senders as s (sender) values (who) on conflict (sender) do update set sent = s.sent + 1 returning sent into n;
  if n > 20 then raise exception 'too many messages from this visitor' using errcode = 'PT429'; end if;
end $$;
revoke all on function private.check_form_sender() from public, anon, authenticated;

-- Clears old rows on quiet days too
do $$ begin
  perform cron.schedule('ff-form-senders','43 * * * *',$job$delete from private.form_senders where first_at < now() - interval '1 day'$job$);
exception when others then raise notice 'pg_cron unavailable: %', sqlerrm; end $$;

-- As in 007, with the check at the top and a separate, larger limit for each form.
create or replace function public.ff_message_send(p_kind text, p_fields jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare k text; clean jsonb := '{}'; allowed text[];
begin
  if p_kind is null or p_kind not in ('contact','claim','donation') or p_fields is null or jsonb_typeof(p_fields) <> 'object' then
    raise exception 'bad message'; end if;
  perform private.check_form_sender();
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
  -- a last ceiling, so a flood can't fill the database; one form's flood leaves the others working
  if (select count(*) from private.messages where created_at > now() - interval '1 day' and kind = p_kind) >= 500 then
    raise exception 'too many messages today' using errcode = 'PT429'; end if;
  insert into private.messages (kind, fields) values (p_kind, clean);
  return 'sent';
end $$;
revoke all on function public.ff_message_send(text, jsonb) from public, anon, authenticated;
grant execute on function public.ff_message_send(text, jsonb) to anon;

-- ─── Backups: a login that can read everything in our two schemas and change nothing ───

create temp table show_once (step int, "Where to paste it" text, "Name" text, "Value" text) on commit preserve rows;
do $$
declare form_key text := 'ff_form_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
        password text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into private.form_key (key_hash) values (encode(sha256(convert_to(form_key,'utf8')),'hex'))
    on conflict (one) do update set key_hash = excluded.key_hash, required = false;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'backup_reader') then create role backup_reader; end if;
  execute format('alter role backup_reader with login bypassrls connection limit 5 password %L', password);
  insert into show_once values
    (1, 'Vercel, and nowhere else', 'FORM_KEY', form_key),
    (2, 'GitHub backup repository, and your password manager', 'BACKUP_PASSWORD', password);
end $$;
alter role backup_reader set default_transaction_read_only = on;
grant usage on schema public, private to backup_reader;
grant select on all tables in schema public, private to backup_reader;
grant select on all sequences in schema public, private to backup_reader;
alter default privileges in schema public grant select on tables to backup_reader;
alter default privileges in schema public grant select on sequences to backup_reader;
alter default privileges in schema private grant select on tables to backup_reader;
alter default privileges in schema private grant select on sequences to backup_reader;

commit;
notify pgrst, 'reload schema';
select * from show_once order by step;
