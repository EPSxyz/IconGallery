-- Supabase refuses UPDATE without WHERE from the API, which broke the switches on /review.
create or replace function public.ff_settings(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare was boolean; r record;
begin
  perform private.need_reviewer();
  select publish_enabled into was from private.settings;
  update private.settings set crawl_enabled=coalesce((p->>'crawl_enabled')::boolean,crawl_enabled), publish_enabled=coalesce((p->>'publish_enabled')::boolean,publish_enabled),
    sprint=coalesce((p->>'sprint')::boolean,sprint),
    refresh_enabled=coalesce((p->>'refresh_enabled')::boolean,refresh_enabled), batch_size=greatest(1,least(40,coalesce((p->>'batch_size')::int,batch_size))),
    refresh_size=greatest(1,least(200,coalesce((p->>'refresh_size')::int,refresh_size)))
    where one;
  -- switching publishing on releases claims whose only flag was the dry run
  if not was and (select publish_enabled from private.settings) then
    for r in select id, candidate_id from private.review_items where status='open' and reasons=array['dry_run'] order by id loop
      perform private.publish(r.candidate_id, true);
      update private.review_items set status='approved', note='Published when automatic publishing was switched on', decided_at=now() where id=r.id;
    end loop;
  end if;
  return (select to_jsonb(s)-'one' from private.settings s);
end $$;
