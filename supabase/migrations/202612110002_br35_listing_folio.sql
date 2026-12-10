begin;
set local lock_timeout = '5s';

create sequence listing_summary_private.listing_folio_seq as bigint start with 1001 no cycle;
revoke all on sequence listing_summary_private.listing_folio_seq from public, anon, authenticated, service_role;

alter table public.listings add column folio text unique;
-- Historical assignment leaves editorial titles and listing timestamps intact.
alter table public.listings disable trigger guard_listing_sensitive_fields;
alter table public.listings disable trigger zz_listing_quality_taxonomy;

do $$
declare
  target_id uuid;
begin
  for target_id in
    select l.id
    from public.listings l
    cross join lateral (
      select min(created_at) filter (where to_status = 'submitted') as submitted_at,
             min(created_at) filter (where to_status = 'published') as published_at
      from public.listing_status_history where listing_id = l.id
    ) history
    cross join lateral (
      select min(created_at) as submitted_at from public.listing_submissions where listing_id = l.id
    ) submissions
    where coalesce(submissions.submitted_at, history.submitted_at, l.submitted_at,
                   history.published_at, l.published_at) is not null
       or l.status in ('submitted', 'in_review', 'changes_requested', 'approved', 'published', 'rejected')
    order by coalesce(least(submissions.submitted_at, history.submitted_at, l.submitted_at),
                      least(history.published_at, l.published_at), l.created_at), l.id
  loop
    update public.listings
    set folio = 'DRVN-' || nextval('listing_summary_private.listing_folio_seq')
    where id = target_id;
  end loop;
end
$$;

set constraints all immediate;
alter table public.listings enable trigger guard_listing_sensitive_fields;
alter table public.listings enable trigger zz_listing_quality_taxonomy;

create function listing_summary_private.assign_listing_folio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.folio is not null)
    or (tg_op = 'UPDATE' and new.folio is distinct from old.folio) then
    raise exception using errcode = '23514', message = 'Listing folio cannot be set directly';
  end if;

  if new.status = 'submitted' and new.folio is null then
    new.folio := 'DRVN-' || nextval('listing_summary_private.listing_folio_seq');
  end if;
  return new;
end
$$;
revoke all on function listing_summary_private.assign_listing_folio() from public, anon, authenticated, service_role;

create trigger assign_listing_folio before insert or update of status, folio on public.listings
for each row execute function listing_summary_private.assign_listing_folio();

-- No per-function SET so PostgreSQL can inline this private SQL row source.
create or replace function listing_summary_private.marketplace_rows(filters jsonb)
returns table(
  listing_id uuid, model_name text, brand_name text, style_name text,
  price numeric, model_year smallint, mileage integer, published_at timestamptz,
  matches_brand boolean, matches_style boolean, matches_budget boolean, matches_era boolean
)
language sql stable as $$
  select l.id, m.name, b.name, nullif(btrim(l.body_style), ''),
    l.price_mxn, l.year, l.mileage_km, l.published_at,
    coalesce(filters->>'brand','') = '' or coalesce(lower(b.name) = filters->>'brand', false),
    case when jsonb_typeof(filters->'style')='array' then
      jsonb_array_length(filters->'style')=0 or coalesce(lower(btrim(l.body_style)) in (
        select lower(btrim(value)) from jsonb_array_elements_text(filters->'style')
      ),false)
    else coalesce(filters->>'style','')='' or coalesce(lower(btrim(l.body_style))=lower(btrim(filters->>'style')),false) end,
    public.marketplace_in_range(l.price_mxn, filters->'budget')
    and ((filters->>'price_min') is null or l.price_mxn>=(filters->>'price_min')::numeric)
    and ((filters->>'price_max') is null or l.price_mxn<=(filters->>'price_max')::numeric),
    public.marketplace_in_range(l.year, filters->'era')
    and ((filters->>'year_min') is null or l.year>=(filters->>'year_min')::numeric)
    and ((filters->>'year_max') is null or l.year<=(filters->>'year_max')::numeric)
  from public.listings l
  left join public.brands b on b.id = l.brand_id
  left join public.models m on m.id = l.model_id
  where l.status = 'published' and l.deletion_started_at is null
    and (coalesce(filters->>'q','') = '' or l.folio = case
      when btrim(filters->>'q') ~* '^(DRVN-)?[0-9]+$'
      then 'DRVN-' || regexp_replace(btrim(filters->>'q'), '^DRVN-', '', 'i')
    end or strpos(
      lower(concat_ws(' ', l.title, l.year, b.name, m.name, nullif(l.variant,''), nullif(l.city,''), nullif(l.state_region,''))),
      filters->>'q'
    ) > 0)
    and (not coalesce(filters ? 'location',false) or l.municipality_id in (select id from marketplace_geo.nearby(filters->'location')))
    and (coalesce(filters->>'model','') = '' or lower(m.name) = filters->>'model')
    and (coalesce(filters->>'transmission','')='' or
      listing_summary_private.transmission_bucket(l.transmission)=filters->>'transmission')
$$;

-- Retain the existing public detail columns and grants while extending the projection.
drop function public.get_public_listing(uuid);
create function public.get_public_listing(target_listing_id uuid)
returns table(
  id uuid, title text, year smallint, variant text, price_mxn numeric,
  mileage_km integer, city text, state_region text,
  exterior_color text, interior_color text, body_style text,
  transmission text, drivetrain text, fuel_type text, engine text,
  owner_description text, ownership_history text, maintenance_history text,
  modifications text, known_issues text, sale_reason text,
  brand_name text, model_name text, owner_username text,
  owner_display_name text, published_at timestamptz, "contactAvailable" boolean, updated_at timestamptz, folio text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.title, l.year, l.variant, l.price_mxn,
    l.mileage_km, l.city, l.state_region,
    l.exterior_color, l.interior_color, l.body_style,
    l.transmission, l.drivetrain, l.fuel_type, l.engine,
    l.owner_description, l.ownership_history, l.maintenance_history,
    l.modifications, l.known_issues, l.sale_reason,
    b.name, m.name, p.username, p.display_name, listing_summary_private.last_publication(l.id,l.published_at), coalesce(contact.enabled, false), edit.edited_at, l.folio
  from public.listings l
  join public.profiles p on p.id = l.owner_id
  left join public.brands b on b.id = l.brand_id
  left join public.models m on m.id = l.model_id
  left join listing_summary_private.owner_edits edit on edit.listing_id=l.id
  left join public.listing_contact_settings contact on contact.listing_id = l.id
  where l.id = target_listing_id and l.status = 'published' and l.deletion_started_at is null
$$;
revoke all on function public.get_public_listing(uuid) from public;
grant execute on function public.get_public_listing(uuid) to anon,authenticated,service_role;

create or replace function public.get_staff_dashboard()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  with counts as (
    select count(*) filter(where l.status='submitted' and l.reviewer_id is null) pending,
      count(*) filter(where l.status='in_review') in_review,
      count(*) filter(where l.status='in_review' and l.reviewer_id=actor) mine,
      count(*) filter(where l.status='changes_requested') changes_requested,
      count(*) filter(where l.status='paused') paused,
      count(*) filter(where l.status='published') published
    from public.listings l where l.deletion_started_at is null
  ), oldest as (
    select l.id,l.title,l.folio,p.username,coalesce(l.submitted_at,l.created_at) submitted_at
    from public.listings l left join public.profiles p on p.id=l.owner_id
    where l.status='submitted' and l.reviewer_id is null and l.deletion_started_at is null
    order by coalesce(l.submitted_at,l.created_at),l.id limit 10
  ), status_events as (
    select h.id,h.created_at,p.username,h.listing_id,null::uuid comment_id,
      h.from_status::text previous_status,h.to_status::text action,'listingStatus' kind
    from public.listing_status_history h left join public.profiles p on p.id=h.actor_id
    where h.to_status in ('in_review','changes_requested','rejected','approved','published','paused')
    order by h.created_at desc,h.id desc limit 20
  ), comment_events as (
    select e.id,e.created_at,p.username,c.listing_id,e.comment_id,
      null::text previous_status,e.action,'commentModeration' kind
    from public.listing_comment_moderation_events e
    join public.listing_comments c on c.id=e.comment_id left join public.profiles p on p.id=e.actor_id
    order by e.created_at desc,e.id desc limit 20
  ), latest as (
    select * from (select * from status_events union all select * from comment_events) events
    order by created_at desc,kind,id desc limit 20
  )
  select jsonb_build_object(
    'queue',jsonb_build_object('pending',pending,'inReview',in_review,'mine',mine,'changesRequested',changes_requested,'paused',paused),
    'activePublished',published,
    'reportedComments',(select count(distinct comment_id) from public.listing_comment_reports where status='pending'),
    'newUsersLast7Days',(select count(*) from public.profiles where created_at>=now()-interval '7 days'),
    'oldestPending',coalesce((select jsonb_agg(jsonb_build_object('listingId',id,'title',title,'folio',folio,'ownerUsername',username,'submittedAt',submitted_at)
      order by submitted_at,id) from oldest),'[]'::jsonb),
    'recentStaffActions',coalesce((select jsonb_agg(jsonb_build_object(
      'id',kind||':'||id,'kind',kind,'at',created_at,'actorUsername',username,'listingId',listing_id,
      'listingTitle',(select l.title from public.listings l where l.id=latest.listing_id),
      'folio',(select l.folio from public.listings l where l.id=latest.listing_id),'commentId',comment_id,'previousStatus',previous_status,'action',action
    ) order by created_at desc,kind,id desc) from latest),'[]'::jsonb)
  ) || staff_ops_private.seller_metrics() into result from counts;
  return jsonb_build_object('ok',true,'data',result);
end $$;

commit;
