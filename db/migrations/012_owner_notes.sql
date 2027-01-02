-- Lets the daily run read every note the owner leaves on /review, whichever button was pressed.
-- Until now only notes left with "Needs more research" reached it.
-- Run once, in Supabase's SQL Editor. Safe to run twice. Reads only: it changes no data.
-- To go back: drop function public.ff_owner_notes(timestamptz);
begin;

create or replace function public.ff_owner_notes(p_since timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need('claude');
  return (select coalesce(jsonb_agg(z.j order by z.decided_at), '[]') from (
    select r.decided_at, jsonb_build_object('item', r.id, 'claim', c.id, 'decision', r.status, 'note', r.note, 'decided_at', r.decided_at,
        'question', r.question, 'kind', c.kind, 'payload', c.payload) j
    from private.review_items r join private.candidates c on c.id = r.candidate_id
    where r.status not in ('open','undone') and btrim(coalesce(r.note,'')) <> '' and (p_since is null or r.decided_at > p_since)
    order by r.decided_at limit 200) z);
end $$;

revoke all on function public.ff_owner_notes(timestamptz) from public, anon, authenticated;
grant execute on function public.ff_owner_notes(timestamptz) to anon;
notify pgrst, 'reload schema';
commit;

select 'Done: the daily run can now read every note you leave on the review page' as result;
