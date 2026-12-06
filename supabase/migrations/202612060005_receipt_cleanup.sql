begin;
set local lock_timeout = '5s';
create table public.listing_service_receipt_cleanup(storage_path text primary key,created_at timestamptz not null default now());
alter table public.listing_service_receipt_cleanup enable row level security;
revoke all on public.listing_service_receipt_cleanup from public,anon,authenticated;
grant all on public.listing_service_receipt_cleanup to service_role;
create function listing_quality_private.receipt_cleanup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or old.storage_path is distinct from new.storage_path then
 insert into public.listing_service_receipt_cleanup(storage_path) values(old.storage_path) on conflict do nothing;
 end if;
 return null;
end $$;
create trigger receipt_cleanup after update or delete on public.listing_service_receipts for each row execute function listing_quality_private.receipt_cleanup();
commit;
