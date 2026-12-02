alter table public.listing_media add column variants jsonb
  check (variants is null or jsonb_typeof(variants) = 'object');

-- A durable queue retains the source path if the Storage delete must be retried.
create table public.listing_photo_source_cleanup (
  storage_path text primary key,
  created_at timestamptz not null default now()
);
alter table public.listing_photo_source_cleanup enable row level security;
revoke all on public.listing_photo_source_cleanup from public,anon,authenticated;
grant select,delete on public.listing_photo_source_cleanup to service_role;

create function public.finalize_listing_photo_variants(
 target_reservation_id uuid, target_requester_id uuid, verified_mime_type text, verified_size_bytes bigint,
 verified_width integer, verified_height integer, manifest jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
 reservation public.listing_photo_uploads%rowtype;
 slot text;
 asset jsonb;
 result_id uuid;
 gallery jsonb := manifest->'gallery';
begin
 select * into reservation from public.listing_photo_uploads where id=target_reservation_id for update;
 if not found or reservation.requested_by<>target_requester_id then raise exception 'Photo reservation unavailable'; end if;
 if jsonb_typeof(manifest) is distinct from 'object' or (select count(*) from jsonb_object_keys(manifest))<>4 then
   raise exception 'Invalid media variants';
 end if;
 foreach slot in array array['gallery','detail','card','thumbnail'] loop
   asset := manifest->slot;
   if coalesce(asset->>'path','') !~ ('^'||reservation.listing_id::text||'/[0-9a-f-]{36}\.webp$')
     or (asset->>'path')=reservation.storage_path
     or coalesce((asset->>'width')::integer,0) not between 1 and 2400
     or coalesce((asset->>'height')::integer,0) not between 1 and 2400
     or coalesce((asset->>'bytes')::integer,0)<1
     or not exists(select 1 from storage.objects where bucket_id='listing-media' and name=asset->>'path')
   then raise exception 'Invalid media variant'; end if;
 end loop;
 if (select count(distinct value->>'path') from jsonb_each(manifest))<>4 then raise exception 'Duplicate media variants'; end if;
 select f.media_id into result_id from public.finalize_listing_photo_upload(
   target_reservation_id,target_requester_id,verified_mime_type,verified_size_bytes,verified_width,verified_height
 ) f;
 update public.listing_media set storage_path=gallery->>'path', mime_type='image/webp',
   file_size_bytes=(gallery->>'bytes')::integer, width=(gallery->>'width')::integer,
   height=(gallery->>'height')::integer, variants=manifest where id=result_id;
 insert into public.listing_photo_source_cleanup(storage_path) values(reservation.storage_path) on conflict do nothing;
 return result_id;
end
$$;
revoke all on function public.finalize_listing_photo_variants(uuid,uuid,text,bigint,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.finalize_listing_photo_variants(uuid,uuid,text,bigint,integer,integer,jsonb) to service_role;
