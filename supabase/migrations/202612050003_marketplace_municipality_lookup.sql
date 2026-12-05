create function public.get_marketplace_municipality(target_id text)
returns table(id text,name text,state text)
language sql stable security definer set search_path='' as $$
  select m.id,m.name,m.state
  from marketplace_geo.municipalities m
  where target_id ~ '^[0-9]{5}$' and m.id=target_id
$$;

revoke all on function public.get_marketplace_municipality(text) from public,anon,authenticated;
grant execute on function public.get_marketplace_municipality(text) to anon,authenticated;
