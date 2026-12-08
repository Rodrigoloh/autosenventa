begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('listing-videos','listing-videos',false,200000000,array['video/mp4','video/quicktime']);

revoke insert,update,delete on public.listing_videos from authenticated,anon;
drop trigger enforce_listing_video_limit on public.listing_videos;
create unique index listing_one_uploaded_video on public.listing_videos(listing_id) where storage_path is not null;

create function public.reserve_listing_video(target_listing_id uuid,target_mime text)
returns table(video_id uuid,object_path text)
language plpgsql security definer set search_path='' as $$
declare new_id uuid:=gen_random_uuid(); path text;
begin
 perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid()
 and status in ('draft','changes_requested') and deletion_started_at is null for update;
 if not found then raise exception 'Listing not editable'; end if;
 if target_mime is null or target_mime not in ('video/mp4','video/quicktime') then raise exception 'Invalid video MIME'; end if;
 path:=target_listing_id::text||'/'||new_id::text||case target_mime when 'video/mp4' then '.mp4' else '.mov' end;
 insert into public.listing_videos(id,listing_id,type,storage_path,status)
 values(new_id,target_listing_id,'walkaround',path,'processing');
 return query select new_id,path;
end $$;

create function public.can_upload_listing_video(object_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.listing_videos v join public.listings l on l.id=v.listing_id
  where v.storage_path=object_path and v.status='processing'
   and l.owner_id=auth.uid() and l.status in ('draft','changes_requested') and l.deletion_started_at is null)
$$;
create policy "reserved listing video upload" on storage.objects for insert to authenticated
 with check(bucket_id='listing-videos' and public.can_upload_listing_video(name));

create function public.finalize_listing_video(target_video_id uuid,requester_id uuid,verified_duration numeric)
returns void language plpgsql security definer set search_path='' as $$
declare path text;
begin
 perform 1 from public.listings l join public.listing_videos v on v.listing_id=l.id
 where v.id=target_video_id and l.owner_id=requester_id and l.status in ('draft','changes_requested')
 and l.deletion_started_at is null for update of l;
 if not found then raise exception 'Listing not editable'; end if;
 if verified_duration is null or not (verified_duration>0 and verified_duration<=60) then raise exception 'Invalid video duration'; end if;
 select storage_path into path from public.listing_videos where id=target_video_id and status='processing' for update;
 if path is null or not exists(select 1 from storage.objects where bucket_id='listing-videos' and name=path
 and (metadata->>'size')::bigint between 1 and 200000000
 and metadata->>'mimetype'=case when right(path,4)='.mov' then 'video/quicktime' else 'video/mp4' end)
 then raise exception 'Verified video object missing'; end if;
 update public.listing_videos set status='ready',duration_seconds=ceil(verified_duration) where id=target_video_id;
end $$;

create function public.detach_listing_video(target_listing_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare path text;
begin
 perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid()
 and status in ('draft','changes_requested') and deletion_started_at is null for update;
 if not found then raise exception 'Listing not editable'; end if;
 delete from public.listing_videos where listing_id=target_listing_id and storage_path is not null returning storage_path into path;
 return path;
end $$;

create function public.get_listing_video_path(target_listing_id uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare path text;
begin
 select v.storage_path into path from public.listing_videos v join public.listings l on l.id=v.listing_id
 where l.id=target_listing_id and l.deletion_started_at is null and v.status='ready' and v.storage_path is not null
 and (case when auth.uid() is not null then (l.owner_id=auth.uid() or public.is_staff()) else false end
   or (l.status='published' and exists(select 1 from public.listing_review_decisions d
       where d.listing_id=l.id and d.decision='approved'
       and d.submission_id=(select s.id from public.listing_submissions s where s.listing_id=l.id order by s.created_at desc,s.id desc limit 1))));
 return path;
end $$;

revoke all on function public.reserve_listing_video(uuid,text),public.can_upload_listing_video(text),
public.detach_listing_video(uuid),public.finalize_listing_video(uuid,uuid,numeric),public.get_listing_video_path(uuid) from public,anon,authenticated;
grant execute on function public.reserve_listing_video(uuid,text),public.can_upload_listing_video(text),public.detach_listing_video(uuid) to authenticated;
grant execute on function public.finalize_listing_video(uuid,uuid,numeric) to service_role;
grant execute on function public.get_listing_video_path(uuid) to anon,authenticated;
commit;
