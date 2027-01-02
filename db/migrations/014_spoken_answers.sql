-- Lets Claude read the open items on /review and save the owner's spoken or typed answers as proposals.
-- A proposal changes nothing. Only the owner, signed in on /review, can apply one: the page sends each answer
-- they can see through ff_review_decide, which still refuses every agent key.
-- Run once, in Supabase's SQL Editor, after 003. Safe to run twice. It changes no existing data or function.
-- To go back: drop function public.ff_review_open(), public.ff_review_propose(bigint,text,text,text,jsonb), public.ff_review_proposals();
--             drop table private.spoken_answers;
begin;

create table if not exists private.spoken_answers (
  item_id bigint primary key references private.review_items(id) on delete cascade,
  decision text not null check (decision in ('approved','edited','rejected','needs_research')),
  said text not null,   -- the owner's own words, so they can check the answer against them
  note text,            -- becomes the note on the decision, which the daily run reads
  changes jsonb,
  saved_at timestamptz not null default now()
);
revoke all on private.spoken_answers from public, anon, authenticated;

-- Claude: what is waiting, in the same order as on the page, with any answer already saved
create or replace function public.ff_review_open() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('claude');
  return (select coalesce(jsonb_agg(z.j order by z.pr desc, z.nm, z.id),'[]') from (
    select r.id, coalesce(f.score, 50) pr, coalesce(c.payload#>>'{icon,name}', c.payload->>'label','') nm,
      private.show(c) || jsonb_build_object('id',r.id,'question',r.question,'reasons',r.reasons,'recommendation',r.recommendation,'created_at',r.created_at,
        'answer',(select to_jsonb(a) - 'item_id' from private.spoken_answers a where a.item_id = r.id)) j
    from private.review_items r join private.candidates c on c.id = r.candidate_id
    left join private.funnel f on f.name_key = private.key(c.payload#>>'{icon,name}') where r.status = 'open') z);
end $$;

-- Claude: save one answer, replacing any earlier one for the item. The decision 'clear' takes the answer back.
create or replace function public.ff_review_propose(p_item bigint, p_decision text, p_said text default null, p_note text default null, p_changes jsonb default null)
returns text language plpgsql security definer set search_path = '' as $$
declare c private.candidates; k text; v jsonb; ok text[]; rel text; sponsor text;
begin
  perform private.need('claude');
  select x.* into c from private.review_items r join private.candidates x on x.id = r.candidate_id where r.id = p_item and r.status = 'open';
  if not found then raise exception 'this item is not open'; end if;
  if p_decision = 'clear' then delete from private.spoken_answers where item_id = p_item; return 'cleared'; end if;
  if p_decision is null or p_decision not in ('approved','edited','rejected','needs_research') then raise exception 'bad decision'; end if;
  if btrim(coalesce(p_said,'')) = '' then raise exception 'give the owner''s own words'; end if;
  if length(p_said) > 4000 or length(p_note) > 4000 then raise exception 'too long: the limit is 4000 characters'; end if;
  p_changes := case when p_changes = 'null'::jsonb then null else p_changes end;

  if p_decision <> 'edited' then
    if p_changes is not null then raise exception 'only the decision edited takes changes'; end if;
  else
    ok := case c.kind when 'link' then array['relationship_type','significance','charity_name','donation_url','ein','fiscal_sponsor']
                      when 'recognition' then array['level'] end;
    if ok is null then raise exception 'this kind of item cannot be edited here: use needs_research with a note'; end if;
    if jsonb_typeof(p_changes) is distinct from 'object' or p_changes = '{}' then raise exception 'say what to change'; end if;
    for k, v in select * from jsonb_each(p_changes) loop
      if not k = any(ok) then raise exception 'cannot edit %', k; end if;
      if k = 'fiscal_sponsor' then
        if v <> 'null' and (jsonb_typeof(v) <> 'object' or btrim(coalesce(v->>'name','')) = '') then raise exception 'fiscal_sponsor needs a name'; end if;
      elsif jsonb_typeof(v) <> 'string' and not (v = 'null' and k in ('significance','donation_url','ein')) then raise exception 'bad %', k; end if;
      if k = 'relationship_type' and v#>>'{}' not in ('Founder','Fiscally sponsored program','Ambassador','Supporter')
        or k = 'level' and v#>>'{}' not in ('winner','nominee','participant')
        or k = 'charity_name' and btrim(v#>>'{}') = ''
        or k = 'donation_url' and v#>>'{}' !~* '^https?://'
        or k = 'ein' and v#>>'{}' !~ '^[0-9]{9}$' then raise exception 'bad %', k; end if;
    end loop;
  end if;
  if p_decision in ('approved','edited') and c.kind = 'link' then
    rel := coalesce(p_changes->>'relationship_type', c.payload->>'relationship_type');
    sponsor := case when p_changes ? 'fiscal_sponsor' then p_changes#>>'{fiscal_sponsor,name}' else c.payload#>>'{charity,fiscal_sponsor,name}' end;
    if rel = 'Fiscally sponsored program' and sponsor is null then raise exception 'name the sponsor first, or choose another relationship'; end if;
  end if;

  insert into private.spoken_answers (item_id, decision, said, note, changes)
    values (p_item, p_decision, btrim(p_said), nullif(btrim(coalesce(p_note,'')),''), p_changes)
  on conflict (item_id) do update set decision = excluded.decision, said = excluded.said, note = excluded.note, changes = excluded.changes, saved_at = now();
  return p_decision;
end $$;

-- The owner: the answers waiting to be applied
create or replace function public.ff_review_proposals() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_reviewer();
  return (select coalesce(jsonb_agg(to_jsonb(a) order by a.saved_at, a.item_id),'[]')
    from private.spoken_answers a join private.review_items r on r.id = a.item_id where r.status = 'open');
end $$;

revoke all on function public.ff_review_open(), public.ff_review_propose(bigint,text,text,text,jsonb), public.ff_review_proposals() from public, anon, authenticated;
grant execute on function public.ff_review_open(), public.ff_review_propose(bigint,text,text,text,jsonb) to anon;
grant execute on function public.ff_review_proposals() to authenticated;
notify pgrst, 'reload schema';
commit;

select 'Done: Claude can now read the Review list to you and save your answers for you to apply' as result;
