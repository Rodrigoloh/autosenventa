begin;
alter table seller_access_private.applications
  add column municipality_id text references marketplace_geo.municipalities(id);

drop function public.apply_to_sell(text,text,integer,text,text,text);
create function public.apply_to_sell(target_brand text,target_model text,target_year integer,target_city text,target_description text,target_photo text, target_municipality_id text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); cfg seller_access_private.settings; request_id uuid;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then
    return jsonb_build_object('ok',false,'code','EMAIL_UNCONFIRMED');
  end if;
  if target_municipality_id is not null then
    select name || ', ' || state into target_city from marketplace_geo.municipalities where id=target_municipality_id;
    if not found then return jsonb_build_object('ok',false,'code','INVALID'); end if;
  end if;
  if coalesce(length(trim(target_brand)),0) not between 1 and 80 or coalesce(length(trim(target_model)),0) not between 1 and 80
     or target_year is null or target_year not between 1886 and extract(year from current_date)::int+1
     or coalesce(length(trim(target_city)),0) not between 1 and 100
     or coalesce(length(trim(target_description)),0) not between 20 and 600
     or not exists(select 1 from storage.objects where bucket_id='seller-applications' and name=target_photo
       and storage.foldername(name)=array[actor::text]) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  if exists(select 1 from seller_access_private.access where user_id=actor) then return jsonb_build_object('ok',false,'code','ALREADY_APPROVED'); end if;
  if exists(select 1 from seller_access_private.applications where user_id=actor and status='pending') then return jsonb_build_object('ok',false,'code','PENDING'); end if;
  select * into cfg from seller_access_private.settings;
  if not seller_access_private.consume('application',actor::text,cfg.application_limit,86400) then
    return jsonb_build_object('ok',false,'code','RATE_LIMITED','retryAfterSeconds',86400-extract(epoch from now())::bigint%86400);
  end if;
  insert into seller_access_private.applications(user_id,brand,model,model_year,city,municipality_id,description,photo_path)
  values(actor,trim(target_brand),trim(target_model),target_year,trim(target_city),target_municipality_id,trim(target_description),target_photo)
  on conflict do nothing returning id into request_id;
  if request_id is null then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',request_id,'status','pending'));
end $$;

revoke all on function public.apply_to_sell(text,text,integer,text,text,text,text) from public,anon;
grant execute on function public.apply_to_sell(text,text,integer,text,text,text,text) to authenticated;

create or replace function public.list_seller_applications(target_status text default 'pending',target_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_status is null or target_status not in ('pending','approved','rejected') or target_offset is null or target_offset not between 0 and 10000 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select coalesce(jsonb_agg(to_jsonb(rows)),'[]'::jsonb) into results from (
    select a.id,p.username,a.brand,a.model,a.model_year as "year",a.city,a.municipality_id as "municipalityId",a.description,a.status,
      a.photo_path as "photoPath",a.submitted_at as "submittedAt",a.reviewed_at as "reviewedAt",
      a.reviewed_by as "reviewedBy",a.decision_reason as reason
    from seller_access_private.applications a join public.profiles p on p.id=a.user_id
    where a.status=target_status order by a.submitted_at,a.id limit 21 offset target_offset
  ) rows;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('items',results - 20,'nextOffset',
    case when jsonb_array_length(results)>20 then target_offset+20 end));
end $$;
commit;
