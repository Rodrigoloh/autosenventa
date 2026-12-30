begin;
set local lock_timeout='5s';

create function public.get_invite_example_listing() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_staff() then
    return jsonb_build_object('ok',false,'code','FORBIDDEN');
  end if;
  return jsonb_build_object('ok',true,'data',(
    select seller_access_private.public_card(invite_example_listing_id)
    from seller_access_private.settings where singleton
  ));
end $$;

revoke all on function public.get_invite_example_listing() from public,anon,authenticated;
grant execute on function public.get_invite_example_listing() to authenticated;
commit;
