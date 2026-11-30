-- Public readers use projections; raw identities and storage paths stay private.
drop policy "published comments public" on public.listing_comments;
create policy "comments staff read" on public.listing_comments for select to authenticated using (public.is_staff());
drop policy "votes public counts" on public.listing_comment_votes;
create policy "votes staff read" on public.listing_comment_votes for select to authenticated using (public.is_staff());
drop policy "reports own or staff" on public.listing_comment_reports;
create policy "reports staff read" on public.listing_comment_reports for select to authenticated using (public.is_staff());
revoke select on public.listing_comments, public.listing_comment_votes from anon;
drop policy "rich visible listing_videos" on public.listing_videos;
create policy "videos private read" on public.listing_videos for select to authenticated using (
  public.is_staff() or exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid())
);
revoke select on public.listing_videos from anon;

alter table public.listing_flaws drop constraint listing_flaws_photo_id_listing_id_fkey;
alter table public.listing_flaws add constraint listing_flaws_photo_id_listing_id_fkey
  foreign key (photo_id,listing_id) references public.listing_media(id,listing_id) on delete set null (photo_id);

drop function public.get_public_listing_comments(uuid);
create function public.get_public_listing_comments(target_listing_id uuid)
returns table(id uuid,parent_id uuid,body text,status text,created_at timestamptz,updated_at timestamptz,
  author_username text,is_seller boolean,vote_count bigint,viewer_voted boolean,can_edit boolean,can_delete boolean)
language sql stable security definer set search_path='' as $$
  with recursive visible_ids as (
    select c.id,c.parent_id from public.listing_comments c join public.listings l on l.id=c.listing_id
    where l.id=target_listing_id and l.status='published' and c.status='published'
    union
    select c.id,c.parent_id from public.listing_comments c join visible_ids r on r.parent_id=c.id
    where c.listing_id=target_listing_id
  )
  select c.id,c.parent_id,
    case c.status when 'hidden' then '[Comentario oculto por moderación]' when 'removed' then '[Comentario eliminado]' else c.body end,
    c.status,c.created_at,c.updated_at,
    case when c.status='published' then p.username end,
    c.status='published' and c.author_id=l.owner_id,
    case when c.status='published' then (select count(*) from public.listing_comment_votes v where v.comment_id=c.id) else 0 end,
    c.status='published' and exists(select 1 from public.listing_comment_votes v where v.comment_id=c.id and v.user_id=auth.uid()),
    c.status='published' and c.deleted_at is null and coalesce(c.author_id=auth.uid(),false),
    c.status='published' and coalesce(c.author_id=auth.uid(),false)
  from visible_ids i join public.listing_comments c on c.id=i.id
  join public.listings l on l.id=c.listing_id left join public.profiles p on p.id=c.author_id
  order by c.created_at,c.id
$$;
revoke all on function public.get_public_listing_comments(uuid) from public;
grant execute on function public.get_public_listing_comments(uuid) to anon,authenticated,service_role;

-- The parent row lock serializes submission/status transitions and rich saves.
-- Any failed constraint aborts this whole RPC, including deletes and singletons.
create function public.save_listing_rich(target_listing_id uuid, payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare t text; columns_sql text; row_data jsonb;
begin
  perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid()
    and status in ('draft','changes_requested') and deletion_started_at is null for update;
  if not found then raise exception 'Listing not editable'; end if;
  if payload is null or jsonb_typeof(payload) is distinct from 'object' then raise exception 'Invalid rich payload'; end if;
  foreach t in array array['listing_ownership_details','listing_documentation','listing_equipment','listing_modifications','listing_flaws','listing_service_records','listing_included_items','listing_videos'] loop
    if not payload ? t then raise exception 'Missing rich section: %',t; end if;
    execute format('delete from public.%I where listing_id=$1',t) using target_listing_id;
    for row_data in select value from jsonb_array_elements(payload->t) loop
      -- Closed column lists: callers cannot set ids, timestamps, paths or status.
      columns_sql := case t
        when 'listing_ownership_details' then 'owned_since_month,owned_since_year,known_owner_count,ownership_notes,originality_status,vin'
        when 'listing_documentation' then 'document_type,taxes_current,registration_card,emissions_status,insurance_current,keys_count,owners_manual,service_history_level'
        when 'listing_equipment' then 'name,category,sort_order'
        when 'listing_modifications' then 'category,name,description,sort_order'
        when 'listing_flaws' then 'category,title,description,photo_id,sort_order'
        when 'listing_service_records' then 'service_date,mileage_km,description,document_available,sort_order'
        when 'listing_included_items' then 'name,description,sort_order'
        when 'listing_videos' then 'type,external_url,duration_seconds,sort_order' end;
      execute format('insert into public.%1$I (listing_id,%2$s) select $1,%2$s from jsonb_populate_record(null::public.%1$I,$2)',t,columns_sql)
        using target_listing_id,row_data;
    end loop;
  end loop;
end $$;
revoke all on function public.save_listing_rich(uuid,jsonb) from public,anon;
grant execute on function public.save_listing_rich(uuid,jsonb) to authenticated;
