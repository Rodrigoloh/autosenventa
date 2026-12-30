begin;
set local lock_timeout='5s';

-- Preserve the editorial queues. Only the carousel can fill below the editorial threshold.
create function editorial_private.hero(selection jsonb) returns jsonb
language sql stable set search_path='' as $$
  with picks as (
    select (selection#>>'{weekly,listingId}')::uuid id,0 as position,'weekly' as label
    union all
    select (item->>'listingId')::uuid,ord,'featured'
    from jsonb_array_elements(selection->'premium') with ordinality as p(item,ord)
    where item->>'source'='manual'
  ), eligible as materialized (
    select l.id,l.published_at,p.position,coalesce(p.label,'fill') label
    from public.listings l left join picks p on p.id=l.id
    left join public.brands b on b.id=l.brand_id
    where l.status='published' and l.deletion_started_at is null
      and concat_ws(' ',b.name,l.brand_text,l.model_text,l.title) !~* '\mTst\M'
      and exists(select from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null
        and m.width>0 and m.height>0 and exists(select from storage.objects o
          where o.bucket_id='listing-media' and o.name=m.storage_path))
  ), winners as (
    select id,label,position from eligible where position is not null
    union all
    (select id,label,5+row_number() over ranking from eligible where position is null
      window ranking as (order by (listing_quality_private.completeness(id)->>'score')::int desc nulls last,
        published_at desc nulls last,id)
      order by 3 limit (select greatest(0,5-count(*)) from eligible where position is not null))
  )
  select coalesce(jsonb_agg(seller_access_private.public_card(id)||jsonb_build_object('labelType',label)
    order by position),'[]'::jsonb) from winners
$$;
revoke all on function editorial_private.hero(jsonb) from public,anon,authenticated;

create or replace function public.get_home_editorial_selection()
returns jsonb language plpgsql security definer set search_path='' as $$
declare selection jsonb:=editorial_private.select_home(now());
begin
  return selection||jsonb_build_object('hero',editorial_private.hero(selection));
end $$;
commit;
