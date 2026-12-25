-- Counts how often each Donate button is pressed: one number per day, person and charity.
-- Nothing about the visitor is sent here or saved.
-- Run once. It works before or after 008, and running it again keeps the counts.
begin;

create table if not exists private.donate_clicks (
  day date not null,
  icon_id bigint not null default 0,  -- 0 when the button was on the charity's own page
  charity_id bigint not null,
  clicks int not null default 0,
  primary key (day, icon_id, charity_id)
);
revoke all on private.donate_clicks from public, anon, authenticated;

-- Adds one. Only pairs that are on the site count, so nobody can fill the table with made-up ones.
create or replace function public.ff_donate_click(p_charity bigint, p_icon bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare h jsonb := coalesce(nullif(current_setting('request.headers', true),'')::jsonb, '{}'); refused boolean := false;
begin
  -- Once the forms accept messages only from the website (008), the same goes for clicks.
  if to_regclass('private.form_key') is not null then
    execute 'select exists (select 1 from private.form_key where required and key_hash <> $1)' into refused
      using encode(sha256(convert_to(coalesce(h->>'x-form-key',''),'utf8')),'hex');
  end if;
  if refused then raise exception 'clicks must come from the website' using errcode = '42501'; end if;

  if not exists (select 1 from public.icon_charities l join public.charities c on c.id = l.charity_id
                 where l.charity_id = p_charity and (p_icon is null or l.icon_id = p_icon) and l.status = 'live' and c.donation_url is not null) then
    raise exception 'not on the site'; end if;
  insert into private.donate_clicks as d (day, icon_id, charity_id, clicks)
    values ((now() at time zone 'America/Los_Angeles')::date, coalesce(p_icon, 0), p_charity, 1)
    on conflict (day, icon_id, charity_id) do update set clicks = d.clicks + 1;
end $$;

-- For the reviewer: totals for each person and charity, and for each of the last 30 days (Pacific time).
create or replace function public.ff_donate_clicks() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  perform private.need_reviewer();
  return jsonb_build_object(
    'pairs', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from (
        select d.icon_id, i.name as icon, d.charity_id, c.name as charity,
          coalesce(sum(d.clicks) filter (where d.day > today - 7), 0) as week,
          coalesce(sum(d.clicks) filter (where d.day > today - 30), 0) as month,
          sum(d.clicks) as total
        from private.donate_clicks d
          left join public.icons i on i.id = d.icon_id
          left join public.charities c on c.id = d.charity_id
        group by d.icon_id, i.name, d.charity_id, c.name) p),
    'days', (select jsonb_agg(jsonb_build_object('day', g.day, 'clicks', g.clicks) order by g.day desc) from (
        select today - n as day, coalesce((select sum(d.clicks) from private.donate_clicks d where d.day = today - n), 0) as clicks
        from generate_series(0, 29) n) g));
end $$;

revoke all on function public.ff_donate_click(bigint, bigint), public.ff_donate_clicks() from public, anon, authenticated;
grant execute on function public.ff_donate_click(bigint, bigint) to anon;
grant execute on function public.ff_donate_clicks() to authenticated;

commit;
notify pgrst, 'reload schema';
select 'All set: Donate clicks will be counted' as result;
