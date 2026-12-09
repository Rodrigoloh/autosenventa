begin;
create table public.listing_capture_meta (
 listing_id uuid primary key references public.listings(id) on delete cascade,
 capture_meta jsonb check(capture_meta is null or (
 octet_length(capture_meta::text)<=8192 and jsonb_typeof(capture_meta)='object'
 and capture_meta ?& array['lector_version','campos_detectados','campos_corregidos','tomas_por_camara','tomas_etiquetadas_a_mano']
 and capture_meta-array['lector_version','campos_detectados','campos_corregidos','tomas_por_camara','tomas_etiquetadas_a_mano']='{}'
 and jsonb_typeof(capture_meta->'lector_version')='string' and jsonb_typeof(capture_meta->'campos_detectados')='object'
 and jsonb_typeof(capture_meta->'campos_corregidos')='array' and not jsonb_path_exists(capture_meta,'$.campos_corregidos[*] ? (@.type() != "string")')
 and jsonb_typeof(capture_meta->'tomas_por_camara')='number' and (capture_meta->>'tomas_por_camara') ~ '^[0-9]+$'
 and jsonb_typeof(capture_meta->'tomas_etiquetadas_a_mano')='number' and (capture_meta->>'tomas_etiquetadas_a_mano') ~ '^[0-9]+$')));
alter table public.listing_capture_meta enable row level security;
revoke all on public.listing_capture_meta from public, anon, authenticated;
grant select,insert,update,delete on public.listing_capture_meta to authenticated;
grant all on public.listing_capture_meta to service_role;
create policy "capture owner or staff" on public.listing_capture_meta for all to authenticated
 using (public.is_staff() or exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid()))
 with check (public.is_staff() or exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid()));
insert into public.listing_capture_meta(listing_id,capture_meta)
 select id,capture_meta from public.listings where capture_meta is not null;
create or replace function public.get_listing_capture_meta(target_listing_id uuid) returns jsonb
 language sql stable security invoker set search_path='' as $$
 select capture_meta from public.listing_capture_meta where listing_id=target_listing_id
$$;
alter table public.listings drop column capture_meta;
-- Restore whole-row reads; RLS continues to govern which listings are visible.
grant select on public.listings to anon,authenticated;
commit;
