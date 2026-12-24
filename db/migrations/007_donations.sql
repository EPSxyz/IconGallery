-- "I donated" notes: saved with the site's other messages, readable only by the reviewer.
-- Safe to run more than once. The site shows the form only after this has run.
begin;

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
    -- permission counts only when it was given, and only with an address to use it on
    clean := clean || jsonb_build_object('email_ok', case when clean ? 'email' and clean->>'email_ok' = 'yes' then 'yes' else 'no' end);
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
