-- Fail closed if a preview stack contains linked, unnormalized originals.
do $$ begin
 if exists(select 1 from public.spot_media) then
   raise exception 'Normalize or remove legacy spot attachments before applying this migration';
 end if;
end $$;
drop policy spot_object_upload on storage.objects;

alter function public.mutate_spot(text,uuid,jsonb) rename to mutate_spot_internal;
revoke all on function public.mutate_spot_internal(text,uuid,jsonb) from public,anon,authenticated,service_role;

create function public.mutate_spot(operation text, target_spot_id uuid default null, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'SPOT_AUTH_REQUIRED'; end if;
 if operation='attach_media' then raise exception 'SPOT_INVALID_MEDIA'; end if;
 return public.mutate_spot_internal(operation,target_spot_id,payload);
end
$$;
revoke all on function public.mutate_spot(text,uuid,jsonb) from public,anon;
grant execute on function public.mutate_spot(text,uuid,jsonb) to authenticated;

-- Only trusted server code can publish normalized bytes into the attachment flow.
create function public.attach_normalized_spot_media(
 actor_id uuid, target_spot_id uuid, target_revision_id uuid, object_path text, alt_text text, sort_order integer
) returns jsonb language plpgsql security definer set search_path='' as $$
declare previous_sub text := current_setting('request.jwt.claim.sub',true);
declare result jsonb;
begin
 perform 1 from public.spots s where s.id=target_spot_id and s.owner_id=actor_id for update;
 if not found then raise exception 'SPOT_FORBIDDEN'; end if;
 if not exists(select 1 from public.spot_revisions r where r.id=target_revision_id
   and r.spot_id=target_spot_id and r.status in ('draft','changes_requested')) then
   raise exception 'SPOT_INVALID_STATE';
 end if;
 if object_path !~ ('^'||target_revision_id::text||'/[0-9a-f-]{36}\.webp$') or not exists (
   select 1 from storage.objects where bucket_id='spot-media' and name=object_path
   and created_at > now()-interval '1 hour'
 ) then raise exception 'SPOT_INVALID_MEDIA'; end if;
 perform set_config('request.jwt.claim.sub',actor_id::text,true);
 result := public.mutate_spot_internal('attach_media',target_spot_id,
   jsonb_build_object('path',object_path,'altText',alt_text,'sortOrder',sort_order));
 perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
 return result || jsonb_build_object('mediaId',(select id from public.spot_media where storage_path=object_path));
end
$$;
revoke all on function public.attach_normalized_spot_media(uuid,uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.attach_normalized_spot_media(uuid,uuid,uuid,text,text,integer) to service_role;

create function public.list_spot_media_cleanup_candidates(batch_size integer default 100)
returns table(path text, reason text)
language sql stable security definer set search_path='' as $$
 select candidate.path,candidate.reason from (
   select o.name as path,'unlinked'::text as reason,o.created_at as age_from
   from storage.objects o where o.bucket_id='spot-media' and o.created_at<now()-interval '24 hours'
     and not exists(select 1 from public.spot_media m where m.storage_path=o.name)
   union all
   select m.storage_path,case when o.id is null then 'rejected_missing' else 'rejected' end,r.updated_at
   from public.spot_media m join public.spot_revisions r on r.id=m.revision_id
   left join storage.objects o on o.bucket_id='spot-media' and o.name=m.storage_path
   where r.status='rejected' and greatest(r.updated_at,o.created_at)<now()-interval '90 days'
 ) candidate
 order by candidate.age_from,candidate.path
 limit greatest(1,least(coalesce(batch_size,100),500))
$$;
revoke all on function public.list_spot_media_cleanup_candidates(integer) from public,anon,authenticated;
grant execute on function public.list_spot_media_cleanup_candidates(integer) to service_role;

create function public.finish_spot_media_cleanup(object_path text)
returns void language sql security definer set search_path='' as $$
 delete from public.spot_media m using public.spot_revisions r
 where m.storage_path=object_path and r.id=m.revision_id and r.status='rejected'
   and r.updated_at < now()-interval '90 days'
   and not exists(select 1 from storage.objects o where o.bucket_id='spot-media' and o.name=object_path)
$$;
revoke all on function public.finish_spot_media_cleanup(text) from public,anon,authenticated;
grant execute on function public.finish_spot_media_cleanup(text) to service_role;
