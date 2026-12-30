begin;
alter table seller_access_private.invites add column renewal_requested_at timestamptz;

create function public.request_invite_renewal(code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare invitation seller_access_private.invites;
begin
  if code ~ '^[0-9a-fA-F]{48}$' then
    select * into invitation from seller_access_private.invites
    where digest=extensions.digest(lower(code),'sha256') for update;
  end if;
  if invitation.issuer_id is null or invitation.revoked_at is not null
     or invitation.redeemed_at is not null or invitation.expires_at>now() then
    return jsonb_build_object('ok',false,'code','INVALID_INVITE');
  end if;
  if invitation.renewal_requested_at is null then
    update seller_access_private.invites set renewal_requested_at=now() where id=invitation.id;
  end if;
  return jsonb_build_object('ok',true,'data',null);
end $$;
revoke all on function public.request_invite_renewal(text) from public;
grant execute on function public.request_invite_renewal(text) to anon,authenticated,service_role;

create or replace function public.list_invites(target_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('items',coalesce((
    select jsonb_agg(jsonb_build_object('id',id,'type',kind,'folio',seller_access_private.folio(founder_series,founder_number),
      'inviteeName',invitee_name,'carLabel',car_label,'phone',phone,'messengerUrl',messenger_url,'internalNote',internal_note,
      'issuedAt',issued_at,'openedAt',opened_at,'acceptedAt',redeemed_at,'expiresAt',expires_at,'revokedAt',revoked_at,
      'renewalRequestedAt',renewal_requested_at,
      'status',case when revoked_at is not null then 'revocada' when redeemed_at is not null then 'aceptada'
        when renewal_requested_at is not null then 'Pidió otra'
        when expires_at<=now() then 'vencida' when opened_at is not null then 'abierta' else 'enviada' end)
      order by issued_at desc,id)
    from (select * from seller_access_private.invites order by issued_at desc,id limit 50 offset greatest(target_offset,0)) i
  ),'[]'::jsonb),'total',(select count(*) from seller_access_private.invites)));
end $$;

create or replace function public.manage_invite(target_id uuid,target_action text,expires_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i seller_access_private.invites;
begin
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-founders',0));
  select * into i from seller_access_private.invites where id=target_id for update;
  if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
  if i.kind='staff_founder' and not public.is_superadmin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if i.redeemed_at is not null or i.revoked_at is not null then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  if target_action='revoke' then
    update seller_access_private.invites set renewal_requested_at=null,revoked_at=now() where id=i.id;
    return jsonb_build_object('ok',true);
  end if;
  if target_action is distinct from 'resend' or expires_at<=clock_timestamp() or not isfinite(expires_at) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  if i.founder_number is not null and i.expires_at<=clock_timestamp()
    and seller_access_private.available(i.founder_series,i.founder_number) is null then
    return jsonb_build_object('ok',false,'code','NUMBER_UNAVAILABLE');
  end if;
  update seller_access_private.invites set renewal_requested_at=null,expires_at=coalesce($3,now()+interval '14 days') where id=i.id returning * into i;
  return seller_access_private.issued(i);
end $$;

commit;
