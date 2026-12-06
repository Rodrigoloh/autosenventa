-- BR-28: declared facts, one server score and private service receipts.
create schema listing_quality_private;
revoke all on schema listing_quality_private from public,anon,authenticated;
alter table public.listings add column brand_text text check(length(trim(brand_text)) between 1 and 100),
 add column model_text text check(length(trim(model_text)) between 1 and 100),
 add column has_known_issues boolean, add column has_modifications boolean,
 add column last_step smallint check(last_step between 1 and 7);
alter table public.listing_flaws drop constraint listing_flaws_category_check,
 add constraint listing_flaws_category_check check(category in ('exterior','interior','mechanical','electrical','cosmetic','engine','suspension','wheels','brakes','exhaust','body','electronics','drivetrain','other'));
alter table public.listing_documentation add column legal_origin text check(legal_origin in ('national','legalized_import','regularized')),
 add column registration_region text check(length(trim(registration_region)) between 1 and 100);

create function listing_quality_private.normalize_taxonomy() returns trigger language plpgsql security definer set search_path='' as $$
declare b text; m text; k text;
begin
 if new.status in ('approved','published') and (tg_op='INSERT' or old.status not in ('approved','published')) then
  b:=nullif(regexp_replace(trim(new.brand_text),'\s+',' ','g'),'');
  m:=nullif(regexp_replace(trim(new.model_text),'\s+',' ','g'),'');
  if b is not null then
   k:=public.marketplace_search_key(b); perform pg_advisory_xact_lock(hashtextextended('brand:'||k,0));
   select id into new.brand_id from public.brands where public.marketplace_search_key(name)=k and active order by id limit 1;
   if new.brand_id is null then
    insert into public.brands(name,slug) values(b,'brand-'||gen_random_uuid()) returning id into new.brand_id;
   end if;
  end if;
  if m is not null then
   if new.brand_id is null then raise exception 'Brand required'; end if;
   k:=public.marketplace_search_key(m); perform pg_advisory_xact_lock(hashtextextended('model:'||new.brand_id||':'||k,0));
   select id into new.model_id from public.models where brand_id=new.brand_id and public.marketplace_search_key(name)=k and active order by id limit 1;
   if new.model_id is null then
    insert into public.models(brand_id,name,slug) values(new.brand_id,m,'model-'||gen_random_uuid()) returning id into new.model_id;
   end if;
  end if;
 end if;
 -- Derive the title even when approval only updates status.
 select coalesce(nullif(concat_ws(' ',new.year,coalesce(b.name,new.brand_text),coalesce(m.name,new.model_text),new.variant),''),'Borrador sin identificar')
 into new.title from (select 1) seed left join public.brands b on b.id=new.brand_id left join public.models m on m.id=new.model_id;
 return new;
end $$;
create trigger zz_listing_quality_taxonomy before insert or update on public.listings for each row execute function listing_quality_private.normalize_taxonomy();

create function listing_quality_private.taxonomy_readiness(l public.listings) returns boolean[]
language sql stable set search_path='' as $
 select array[
  nullif(trim(l.brand_text),'') is not null or exists(select 1 from public.brands b where b.id=l.brand_id and b.active),
  nullif(trim(l.model_text),'') is not null or (l.brand_text is null and exists(select 1 from public.models m where m.id=l.model_id and m.brand_id=l.brand_id and m.active))
 ]
$;

create table listing_quality_private.settings (
 singleton boolean primary key default true check(singleton), revision bigint not null default 1,
 weights jsonb not null default '{"datedServices":8,"serviceReceipts":5,"legalStatus":10,"documents":6,"engine":5,"drivetrain":3,"colors":3,"photos":10,"video":4,"defects":3,"modifications":3}',
 editorial_min_score integer not null default 85 check(editorial_min_score between 0 and 100)
);
insert into listing_quality_private.settings default values;
create table listing_quality_private.settings_audit(id bigint generated always as identity primary key,actor_id uuid not null,reason text not null,previous jsonb not null,next jsonb not null,created_at timestamptz not null default now());
alter table listing_quality_private.settings enable row level security;
alter table listing_quality_private.settings_audit enable row level security;

-- Every scored field is read from the same MVCC snapshot. No client-writable score.
create function listing_quality_private.completeness(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with facts as (
 select l.*,listing_quality_private.taxonomy_readiness(l) taxonomy,
  (select count(*) from public.listing_flaws f where f.listing_id=l.id) flaw_count,
  (select count(*) from public.listing_modifications m where m.listing_id=l.id) mod_count,
  d.document_type,d.legal_origin,d.registration_region,d.taxes_current,d.emissions_status,d.registration_card,d.insurance_current,
  (select count(distinct (s.service_date,lower(trim(s.description)))) from public.listing_service_records s where s.listing_id=l.id and s.service_date<=current_date) services,
  exists(select 1 from public.listing_service_records s where s.listing_id=l.id and s.document_available and s.service_date<=current_date) receipts,
  (select count(distinct storage_path) from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path)) photos,
  exists(select 1 from public.listing_videos v where v.listing_id=l.id and v.status='ready' and v.external_url ~* '^https://(www\.)?(youtube\.com|youtu\.be|vimeo\.com)/') video,
  ((l.has_known_issues=false and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id)) or
   (l.has_known_issues=true and exists(select 1 from public.listing_flaws f where f.listing_id=l.id) and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id and nullif(trim(f.description),'') is null))) defects,
  ((l.has_modifications=false and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id)) or
   (l.has_modifications=true and exists(select 1 from public.listing_modifications m where m.listing_id=l.id) and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id and nullif(trim(m.description),'') is null))) mods
 from public.listings l left join public.listing_documentation d on d.listing_id=l.id where l.id=target
 ), criteria as (
 select c.*,(s.weights->>c.key)::integer points from facts f cross join listing_quality_private.settings s cross join lateral (values
 ('datedServices','Servicios con fecha',case when f.services>=2 then 1.0 when f.services=1 then 2.0/3 else 0 end,'Añade servicios distintos con fecha y descripción.'),
 ('serviceReceipts','Comprobantes de servicio',case when f.receipts then 1 else 0 end,'Indica si conservas un comprobante de servicio.'),
 ('legalStatus','Situación legal',((f.document_type is not null)::int+(f.legal_origin is not null)::int+(f.registration_region is not null)::int+coalesce((f.taxes_current<>'unknown')::int,0)+coalesce((f.emissions_status<>'unknown')::int,0))/5.0,'Completa factura, origen, entidad, tenencias y verificación.'),
 ('documents','Documentación declarada',(coalesce((f.registration_card<>'unknown')::int,0)+coalesce((f.insurance_current<>'unknown')::int,0))/2.0,'Declara tarjeta de circulación y seguro; no es una certificación.'),
 ('engine','Motor',case when nullif(trim(f.engine),'') is not null then 1 else 0 end,'Describe el motor sin inferir especificaciones.'),
 ('drivetrain','Tracción',case when f.drivetrain in ('Delantera','Trasera','Integral','4x4','Otra') then 1 else 0 end,'Indica la tracción.'),
 ('colors','Colores',(case when nullif(trim(f.exterior_color),'') is not null then 0.6 else 0 end)+(case when nullif(trim(f.interior_color),'') is not null then 0.4 else 0 end),'Indica colores exterior e interior.'),
 ('photos','Galería de 12 fotos',case when f.photos>=12 then 1 else 0 end,'Añade al menos 12 fotos finalizadas.'),
 ('video','Video',case when f.video then 1 else 0 end,'Añade un enlace válido de YouTube o Vimeo.'),
 ('defects','Detalle de problemas',case when f.defects and f.has_known_issues and (f.flaw_count>=2 or exists(select 1 from public.listing_flaws where listing_id=f.id and photo_id is not null)) then 1 else 0 end,'Responde no o describe cada problema conocido.'),
 ('modifications','Detalle de modificaciones',case when f.mods and f.has_modifications then 1 else 0 end,'Responde no o describe cada modificación.')
 ) c(key,label,fraction,hint)
 ), minimums as (
 select c.key,c.label,c.points,case when c.satisfied then c.points else 0 end earned,c.hint from facts f cross join lateral (values
 ('brand','Marca',3,f.taxonomy[1],'Completa marca.'),
 ('model','Modelo',3,f.taxonomy[2],'Completa modelo.'),
 ('year','Año',3,f.year is not null,'Completa año.'),
 ('mileage','Kilometraje',3,f.mileage_km is not null,'Completa kilometraje.'),
 ('price','Precio',3,f.price_mxn>0,'Completa precio.'),
 ('location','Ubicación',3,nullif(trim(f.city),'') is not null and nullif(trim(f.state_region),'') is not null,'Completa ubicación.'),
 ('transmission','Transmisión',3,f.transmission in ('Manual','Automática','Automatizada','CVT','Otra'),'Completa transmisión.'),
 ('minimumPhotos','Seis fotos',7,f.photos>=6,'Completa seis fotos.'),
 ('story','Historia',6,length(trim(coalesce(f.owner_description,'')))>=120,'Completa historia.'),
 ('knownIssuesAnswer','Problemas conocidos',3,(f.has_known_issues and f.flaw_count>0) or (not f.has_known_issues and f.flaw_count=0),'Completa problemas conocidos.'),
 ('modificationsAnswer','Modificaciones',3,(f.has_modifications and f.mod_count>0) or (not f.has_modifications and f.mod_count=0),'Completa modificaciones.')
 ) c(key,label,points,satisfied,hint)
 ), earned as (select key,label,points,hint,(case when key='datedServices' and fraction>0 and fraction<1 then floor(points*2.0/3) else floor(points*fraction) end)::integer earned from criteria union all select key,label,points,hint,earned from minimums)
 select jsonb_build_object('score',coalesce(sum(earned),0),'breakdown',coalesce(jsonb_agg(jsonb_build_object('key',key,'label',label,'points',points,'earned',earned,'hint',case when earned<points then hint end) order by key),'[]'::jsonb)) from earned
$$;

create function public.get_listing_completeness(target_listing_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 if not exists(select 1 from public.listings where id=target_listing_id and (owner_id=auth.uid() or public.is_staff())) then raise exception 'NOT_FOUND'; end if;
 return listing_quality_private.completeness(target_listing_id);
end $$;
create function public.get_public_listing_scores(target_ids uuid[]) returns table(listing_id uuid,score integer)
language sql stable security definer set search_path='' as $$
 select l.id,(listing_quality_private.completeness(l.id)->>'score')::integer from public.listings l where l.id=any(target_ids) and l.status='published' and l.deletion_started_at is null
$$;
revoke all on function public.get_listing_completeness(uuid),public.get_public_listing_scores(uuid[]) from public;
grant execute on function public.get_listing_completeness(uuid) to authenticated;
grant execute on function public.get_public_listing_scores(uuid[]) to anon,authenticated,service_role;

create function public.get_listing_quality_settings() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(editorial_private.is_operator(),false) then raise exception 'FORBIDDEN'; end if;
 return (select to_jsonb(s)-'singleton' from listing_quality_private.settings s);
end $$;
create function public.update_listing_quality_settings(target_weights jsonb,target_min_score integer,target_reason text,expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare previous listing_quality_private.settings; k text; total integer:=0;
begin
 if not coalesce(editorial_private.is_operator(),false) then raise exception 'FORBIDDEN'; end if;
 if jsonb_typeof(target_weights) is distinct from 'object' or target_min_score is null or target_min_score not between 0 and 100 or length(trim(coalesce(target_reason,''))) not between 1 and 500 then raise exception 'INVALID'; end if;
 perform pg_advisory_xact_lock(hashtextextended('br28-editorial',0));
 select * into previous from listing_quality_private.settings for update;
 if expected_revision is distinct from previous.revision then raise exception 'CONFLICT'; end if;
 if (select count(*) from jsonb_object_keys(target_weights))<>11 then raise exception 'INVALID'; end if;
 for k in select jsonb_object_keys(previous.weights) loop
  if not target_weights ? k or jsonb_typeof(target_weights->k)<>'number' or target_weights->>k !~ '^[0-9]{1,2} then raise exception 'INVALID'; end if;
  total:=total+(target_weights->>k)::integer;
 end loop;
 if total<>60 then raise exception 'INVALID'; end if;
 update listing_quality_private.settings set weights=target_weights,editorial_min_score=target_min_score,revision=revision+1;
 insert into listing_quality_private.settings_audit(actor_id,reason,previous,next) select auth.uid(),trim(target_reason),to_jsonb(previous),to_jsonb(s) from listing_quality_private.settings s;
 return public.get_listing_quality_settings();
end $$;
revoke all on function public.get_listing_quality_settings(),public.update_listing_quality_settings(jsonb,integer,text,bigint) from public;
grant execute on function public.get_listing_quality_settings(),public.update_listing_quality_settings(jsonb,integer,text,bigint) to authenticated;

-- Stable service IDs allow private receipts to survive editing descriptions.
alter table public.listing_service_records add constraint service_listing_id_unique unique(id,listing_id);
create table public.listing_service_receipts (
 service_id uuid primary key,listing_id uuid not null references public.listings on delete cascade,
 storage_path text not null unique,mime_type text not null check(mime_type in ('application/pdf','image/webp')),
 size_bytes integer not null check(size_bytes between 1 and 4194304),
 foreign key(service_id,listing_id) references public.listing_service_records(id,listing_id) on delete restrict
);
alter table public.listing_service_receipts enable row level security;
revoke all on public.listing_service_receipts from public,anon,authenticated;
grant select on public.listing_service_receipts to authenticated;
grant all on public.listing_service_receipts to service_role;
create policy "owner or staff reads receipts metadata" on public.listing_service_receipts for select to authenticated using(public.is_staff() or exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('service-receipts','service-receipts',false,4194304,array['application/pdf','image/webp']);
-- No authenticated Storage policy: binary access is through the private proxy only.
create function public.set_service_receipt(target_service uuid,target_actor uuid,target_path text,target_mime text,target_size integer) returns text
language plpgsql security definer set search_path='' as $$
declare l public.listings; previous text;
begin
 select x.* into l from public.listings x join public.listing_service_records s on s.listing_id=x.id where s.id=target_service for update of x;
 if l.id is null or l.owner_id<>target_actor or l.status not in ('draft','changes_requested') or l.deletion_started_at is not null then raise exception 'FORBIDDEN'; end if;
 select storage_path into previous from public.listing_service_receipts where service_id=target_service;
 if target_path is null then delete from public.listing_service_receipts where service_id=target_service;
 else
  if target_path not like l.id||'/'||target_service||'/%' or not exists(select 1 from storage.objects where bucket_id='service-receipts' and name=target_path) then raise exception 'INVALID'; end if;
  insert into public.listing_service_receipts values(target_service,l.id,target_path,target_mime,target_size) on conflict(service_id) do update set storage_path=excluded.storage_path,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes;
 end if;
 return previous;
end $$;
revoke all on function public.set_service_receipt(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.set_service_receipt(uuid,uuid,text,text,integer) to service_role;

-- Child writers lock the parent before changing readiness facts, serializing with submit.
create function listing_quality_private.lock_parent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.listings where id=case when tg_op='DELETE' then old.listing_id else new.listing_id end for update;
 if tg_op='UPDATE' and old.listing_id<>new.listing_id then raise exception 'Listing cannot change'; end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
create trigger quality_lock_flaws before insert or update or delete on public.listing_flaws for each row execute function listing_quality_private.lock_parent();
create trigger quality_lock_modifications before insert or update or delete on public.listing_modifications for each row execute function listing_quality_private.lock_parent();
create trigger quality_lock_services before insert or update or delete on public.listing_service_records for each row execute function listing_quality_private.lock_parent();
 then raise exception 'INVALID'; end if;
  total:=total+(target_weights->>k)::integer;
 end loop;
 if total<>60 then raise exception 'INVALID'; end if;
 update listing_quality_private.settings set weights=target_weights,editorial_min_score=target_min_score,revision=revision+1;
 insert into listing_quality_private.settings_audit(actor_id,reason,previous,next) select auth.uid(),trim(target_reason),to_jsonb(previous),to_jsonb(s) from listing_quality_private.settings s;
 return public.get_listing_quality_settings();
end $$;
revoke all on function public.get_listing_quality_settings(),public.update_listing_quality_settings(jsonb,integer,text,bigint) from public;
grant execute on function public.get_listing_quality_settings(),public.update_listing_quality_settings(jsonb,integer,text,bigint) to authenticated;

-- Stable service IDs allow private receipts to survive editing descriptions.
alter table public.listing_service_records add constraint service_listing_id_unique unique(id,listing_id);
create table public.listing_service_receipts (
 service_id uuid primary key,listing_id uuid not null references public.listings on delete cascade,
 storage_path text not null unique,mime_type text not null check(mime_type in ('application/pdf','image/webp')),
 size_bytes integer not null check(size_bytes between 1 and 4194304),
 foreign key(service_id,listing_id) references public.listing_service_records(id,listing_id) on delete restrict
);
alter table public.listing_service_receipts enable row level security;
revoke all on public.listing_service_receipts from public,anon,authenticated;
grant select on public.listing_service_receipts to authenticated;
grant all on public.listing_service_receipts to service_role;
create policy "owner or staff reads receipts metadata" on public.listing_service_receipts for select to authenticated using(public.is_staff() or exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('service-receipts','service-receipts',false,4194304,array['application/pdf','image/webp']);
-- No authenticated Storage policy: binary access is through the private proxy only.
create function public.set_service_receipt(target_service uuid,target_actor uuid,target_path text,target_mime text,target_size integer) returns text
language plpgsql security definer set search_path='' as $$
declare l public.listings; previous text;
begin
 select x.* into l from public.listings x join public.listing_service_records s on s.listing_id=x.id where s.id=target_service for update of x;
 if l.id is null or l.owner_id<>target_actor or l.status not in ('draft','changes_requested') or l.deletion_started_at is not null then raise exception 'FORBIDDEN'; end if;
 select storage_path into previous from public.listing_service_receipts where service_id=target_service;
 if target_path is null then delete from public.listing_service_receipts where service_id=target_service;
 else
  if target_path not like l.id||'/'||target_service||'/%' or not exists(select 1 from storage.objects where bucket_id='service-receipts' and name=target_path) then raise exception 'INVALID'; end if;
  insert into public.listing_service_receipts values(target_service,l.id,target_path,target_mime,target_size) on conflict(service_id) do update set storage_path=excluded.storage_path,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes;
 end if;
 return previous;
end $$;
revoke all on function public.set_service_receipt(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.set_service_receipt(uuid,uuid,text,text,integer) to service_role;

-- Child writers lock the parent before changing readiness facts, serializing with submit.
create function listing_quality_private.lock_parent() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.listings where id=case when tg_op='DELETE' then old.listing_id else new.listing_id end for update;
 if tg_op='UPDATE' and old.listing_id<>new.listing_id then raise exception 'Listing cannot change'; end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
create trigger quality_lock_flaws before insert or update or delete on public.listing_flaws for each row execute function listing_quality_private.lock_parent();
create trigger quality_lock_modifications before insert or update or delete on public.listing_modifications for each row execute function listing_quality_private.lock_parent();
create trigger quality_lock_services before insert or update or delete on public.listing_service_records for each row execute function listing_quality_private.lock_parent();
