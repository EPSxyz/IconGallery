-- Lets Gemini read source pages through the database.
-- Google's scheduled cloud runs can reach only this database, so every five minutes the database fetches the pages
-- that waiting claims cite, plus the ProPublica record for their tax IDs. Nobody can ask it for any other address.
-- Kept small for the free plan: scripts and styles are stripped, and pages are deleted two days after the last claim needing them is settled.
begin;

create table if not exists private.pages (
  url text primary key,
  status int, content_type text, content text, error text,
  attempts int not null default 1,
  fetched_at timestamptz not null default now()
);
revoke all on private.pages from public, anon, authenticated;

-- Ordinary public web addresses only: no IP addresses, internal names, logins or unusual ports.
create or replace function private.public_url(u text) returns boolean language sql immutable set search_path = '' as $$
  select u ~* '^https?://([a-z0-9_-]+\.)+[a-z][a-z0-9-]*[a-z](:(80|443))?([/?#]|$)'
     and u !~* '^https?://[^/?#]*\.(local|localhost|internal|intranet|lan|home|arpa|test)(:[0-9]+)?([/?#]|$)'
$$;

-- Every address the waiting claims need.
create or replace function private.wanted_pages() returns table (url text, since bigint) language sql stable set search_path = '' as $$
  select w.url, min(w.id) from (
    select e.url, c.id from private.candidates c join private.evidence e on e.candidate_id = c.id where c.status = 'pending'
    union all
    select 'https://projects.propublica.org/nonprofits/api/v2/organizations/' || ltrim(x.ein,'0') || '.json', c.id
      from private.candidates c cross join lateral (values (c.payload#>>'{charity,ein}'), (c.payload#>>'{charity,fiscal_sponsor,ein}'), (c.payload#>>'{changes,ein}')) x(ein)
      where c.status = 'pending' and x.ein ~ '^[0-9]{9}$'
  ) w where private.public_url(w.url) group by w.url
$$;

create or replace function private.fetch_pages(n int default 40) returns int language plpgsql set search_path = '' as $$
declare r record; st int; ct text; body text; err text; done int := 0; t0 timestamptz := clock_timestamp();
begin
  if not pg_try_advisory_xact_lock(7002) then return 0; end if;
  delete from private.pages p where p.fetched_at < now() - interval '2 days' and not exists (select 1 from private.wanted_pages() w where w.url = p.url);
  for r in select w.url from private.wanted_pages() w left join private.pages p on p.url = w.url
           where p.url is null
              or (p.status is distinct from 200 and p.attempts < 4 and p.fetched_at < now() - interval '20 minutes')
              or (p.status = 200 and p.fetched_at < now() - interval '3 days')
           order by (p.url is not null), w.since, w.url limit n loop
    exit when clock_timestamp() > t0 + interval '45 seconds';
    st := null; ct := null; body := null; err := null;
    begin
      execute $q$ select extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','15000'), extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','5000') $q$;
      execute $q$ select status, content_type, content from extensions.http(('GET', $1,
        array[extensions.http_header('User-Agent', $2), extensions.http_header('Accept','text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8'), extensions.http_header('Accept-Language','en-US,en;q=0.9')],
        null, null)::extensions.http_request) $q$ into st, ct, body
        using regexp_replace(r.url, '#.*$', ''), 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
      if coalesce(ct,'') !~* '(text/|html|json|xml)' and st = 200 then body := null; err := 'not a text page: ' || coalesce(ct,'unknown type'); end if;
      if st is distinct from 200 then body := null; end if;
      body := regexp_replace(left(body, 3000000), '<(script|style|noscript|svg)[ >].*?</\1>', ' ', 'gi');
    exception when others then err := left(sqlerrm, 300); st := null; body := null; end;
    insert into private.pages as p (url, status, content_type, content, error) values (r.url, st, ct, left(body, 500000), err)
      on conflict (url) do update set status = excluded.status, content_type = excluded.content_type, content = excluded.content,
        error = excluded.error, attempts = case when excluded.status = 200 then 1 else p.attempts + 1 end, fetched_at = now();
    done := done + 1;
  end loop;
  return done;
end $$;

-- Gemini reads one page during an open run. Only pages that waiting claims cite are ever stored.
create or replace function public.ff_page(p_url text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p private.pages;
begin
  perform private.need('gemini');
  if not exists (select 1 from private.runs where agent = 'gemini' and status = 'running') then raise exception 'open a run first'; end if;
  select * into p from private.pages where url = p_url;
  if found then
    return jsonb_build_object('state', case when p.status = 200 and p.content is not null then 'ok' else 'failed' end,
      'status', p.status, 'content_type', p.content_type, 'error', p.error, 'fetched_at', p.fetched_at,
      'content', case when p.status = 200 then p.content end);
  end if;
  if exists (select 1 from private.wanted_pages() w where w.url = p_url) then return jsonb_build_object('state','waiting'); end if;
  raise exception 'only pages cited by waiting claims can be read';
end $$;

revoke all on function private.public_url(text), private.wanted_pages(), private.fetch_pages(int), public.ff_page(text) from public, anon, authenticated;
grant execute on function public.ff_page(text) to anon;

do $$ begin
  begin
    perform cron.schedule('ff-pages','*/5 * * * *','select private.fetch_pages()');
    -- the scheduler logs every run and never tidies up, so keep one week
    perform cron.schedule('ff-cron-log','43 9 * * *','delete from cron.job_run_details where end_time < now() - interval ''7 days''');
  exception when others then raise notice 'pg_cron unavailable: %', sqlerrm; end;
end $$;

commit;
notify pgrst, 'reload schema';

-- Live test: should show status 200 and a length above 0.
select status, length(content) as length from extensions.http(('GET','https://www.fanfunds.org/',null,null,null)::extensions.http_request);
