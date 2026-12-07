begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create temp table auth_only_rpc(signature text primary key);
insert into auth_only_rpc values
 ('public.create_listing_comment(uuid,text,uuid)'),
 ('public.edit_listing_comment(uuid,text)'),
 ('public.delete_listing_comment(uuid)'),
 ('public.toggle_listing_comment_vote(uuid)'),
 ('public.report_listing_comment(uuid,text,text)'),
 ('public.moderate_listing_comment(uuid,text,uuid,text)'),
 ('public.get_listing_completeness(uuid)'),
 ('public.get_listing_quality_settings()'),
 ('public.update_listing_quality_settings(jsonb,integer,text,bigint)'),
 ('public.get_listing_readiness(uuid,boolean)'),
 ('public.get_listing_completeness_weights()'),
 ('public.get_listing_capture_meta(uuid)'),
 ('public.set_listing_photo_layout(uuid,jsonb,uuid)'),
 ('public.get_listing_equipment(uuid)'),
 ('public.set_listing_equipment(uuid,text[])');
select ok(not has_function_privilege('anon',signature,'EXECUTE'),signature||' denies anon') from auth_only_rpc order by signature;
select ok(not exists (
 select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 where p.oid=signature::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE'
),signature||' denies PUBLIC') from auth_only_rpc order by signature;
select ok(has_function_privilege('authenticated',signature,'EXECUTE'),signature||' retains authenticated') from auth_only_rpc order by signature;
select ok(has_function_privilege('service_role',signature,'EXECUTE'),signature||' retains service_role') from auth_only_rpc where signature like '%listing_comment%' order by signature;
select ok(has_function_privilege('anon',signature,'EXECUTE'),signature||' remains public') from (values
 ('public.get_public_listing_comments(uuid)'),('public.get_public_listing_rich(uuid)'),
 ('public.get_public_listing_scores(uuid[])')) public_reads(signature);
set local role anon;
select throws_ok($$select public.create_listing_comment(null,'test',null)$$,'42501','permission denied for function create_listing_comment','anon rejected before comment body executes');
reset role;
select * from finish();
rollback;
