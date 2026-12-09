begin;

-- Application cap in decimal bytes. Raise alongside the client constant and
-- the environment's global Storage limit when moving to Pro.
update storage.buckets set file_size_limit=50000000 where id='listing-videos';

drop function public.finalize_listing_video(uuid,uuid,numeric);
create function public.finalize_listing_video(target_video_id uuid,requester_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare path text;
begin
 perform 1 from public.listings l join public.listing_videos v on v.listing_id=l.id
 where v.id=target_video_id and l.owner_id=requester_id and l.status in ('draft','changes_requested')
 and l.deletion_started_at is null for update of l;
 if not found then raise exception 'Listing not editable'; end if;

 select storage_path into path from public.listing_videos where id=target_video_id and status='processing' for update;
 if path is null or not exists (
   select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id
   where b.id='listing-videos' and o.name=path
   and (o.metadata->>'size')::bigint between 1 and b.file_size_limit
   and o.metadata->>'mimetype'=case right(path,4) when '.mov' then 'video/quicktime' when '.mp4' then 'video/mp4' end
 ) then raise exception 'Verified video object missing'; end if;

 update public.listing_videos set status='ready',duration_seconds=null where id=target_video_id;
end $$;
revoke all on function public.finalize_listing_video(uuid,uuid) from public,anon,authenticated;
grant execute on function public.finalize_listing_video(uuid,uuid) to service_role;

commit;
