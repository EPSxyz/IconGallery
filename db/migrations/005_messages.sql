-- Contact and claim forms: anyone can send, only the reviewer can read, close or delete.
begin;

create table if not exists private.messages (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('contact','claim')),
  fields jsonb not null check (jsonb_typeof(fields) = 'object' and length(fields::text) <= 8000),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_created_at on private.messages (created_at);

create or replace function public.ff_message_send(p_kind text, p_fields jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare k text; clean jsonb := '{}';
begin
  if p_kind is null or p_kind not in ('contact','claim') or p_fields is null or jsonb_typeof(p_fields) <> 'object' then
    raise exception 'bad message'; end if;
  foreach k in array array['name','email','message','icon_name','relationship','phone','verification_url'] loop
    if length(coalesce(p_fields->>k,'')) > (case when k='message' then 4000 else 300 end) then raise exception '% is too long', k; end if;
    if btrim(coalesce(p_fields->>k,'')) <> '' then clean := clean || jsonb_build_object(k, btrim(p_fields->>k)); end if;
  end loop;
  if coalesce(clean->>'email','') !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'email needed'; end if;
  if p_kind='contact' and not clean ? 'message' then raise exception 'message needed'; end if;
  if p_kind='claim' and not (clean ?& array['icon_name','relationship']) then raise exception 'name and relationship needed'; end if;
  -- a ceiling on spam that doesn't involve tracking who sent what
  if (select count(*) from private.messages where created_at > now() - interval '1 day') >= 200 then raise exception 'too many messages today'; end if;
  insert into private.messages (kind, fields) values (p_kind, clean);
  return 'sent';
end $$;

create or replace function public.ff_messages() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return (select coalesce(jsonb_agg(to_jsonb(m) order by m.done, m.created_at desc), '[]')
          from (select * from private.messages order by done, created_at desc limit 200) m);
end $$;

create or replace function public.ff_message_set(p_id bigint, p_action text) returns text language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  if p_action in ('done','reopen') then update private.messages set done = (p_action='done') where id = p_id;
  elsif p_action = 'delete' then delete from private.messages where id = p_id;
  else raise exception 'bad action'; end if;
  if not found then raise exception 'message not found'; end if;
  return p_action;
end $$;

revoke all on private.messages from public, anon, authenticated;
revoke all on function public.ff_message_send(text, jsonb), public.ff_messages(), public.ff_message_set(bigint, text) from public, anon, authenticated;
grant execute on function public.ff_message_send(text, jsonb) to anon;
grant execute on function public.ff_messages(), public.ff_message_set(bigint, text) to authenticated;

commit;
notify pgrst, 'reload schema';
