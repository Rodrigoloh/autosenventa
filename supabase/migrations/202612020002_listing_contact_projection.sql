-- Seller opt-in remains private until the publishing and delivery flows are enabled.
create table public.listing_contact_settings (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  enabled boolean not null default false
);
alter table public.listing_contact_settings enable row level security;
revoke all on public.listing_contact_settings from public, anon, authenticated;
grant select, insert, update, delete on public.listing_contact_settings to service_role;

-- PostgreSQL requires replacing the function identity when OUT columns change.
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
  owner_display_name text, published_at timestamptz, "contactAvailable" boolean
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
    b.name, m.name, p.username, p.display_name, l.published_at, coalesce(contact.enabled, false)
  from public.listings l
  join public.profiles p on p.id = l.owner_id
  left join public.brands b on b.id = l.brand_id
  left join public.models m on m.id = l.model_id
  left join public.listing_contact_settings contact on contact.listing_id = l.id
  where l.id = target_listing_id and l.status = 'published' and l.deletion_started_at is null
$$;

revoke all on function public.get_public_listing(uuid) from public;
grant execute on function public.get_public_listing(uuid) to anon, authenticated, service_role;
