begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users(id,email,raw_user_meta_data) values
  ('e8400000-0000-4000-8000-000000000001','profile-owner@example.test','{"username":"testprofileowner"}'),
  ('e8400000-0000-4000-8000-000000000002','profile-other@example.test','{"username":"testprofileother"}'),
  ('e8400000-0000-4000-8000-000000000003','profile-staff@example.test','{"username":"testprofilestaff"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='e8400000-0000-4000-8000-000000000003';
select set_config('app.role_change','',true);
insert into seller_access_private.access(user_id,source,founder_number)
values('e8400000-0000-4000-8000-000000000001','staff',900001);
insert into public.listings(id,owner_id,title,status) values
('e8410000-0000-4000-8000-000000000001','e8400000-0000-4000-8000-000000000001','Visible','published'),
('e8410000-0000-4000-8000-000000000002','e8400000-0000-4000-8000-000000000001','Private','draft');

select ok(not has_schema_privilege('authenticated','profile_private','USAGE'),'profile internals are private');
select ok(not has_function_privilege('anon','public.get_my_profile_details()','EXECUTE'),'anonymous cannot load private edit state');
select ok(not has_function_privilege('authenticated','public.replace_profile_media_version(uuid,text,uuid,uuid)','EXECUTE'),'only the authenticated server pipeline can publish media');
select ok(not has_function_privilege('anon','public.get_visible_profile_media(text,text)','EXECUTE'),'public clients cannot discover object keys');
select is(public.get_public_profile_details('missing-profile'),null::jsonb,'unknown profile resolves to null');

set local role authenticated;
select set_config('request.jwt.claim.sub','e8400000-0000-4000-8000-000000000001',true);
select is(public.update_my_profile_details('Historia','22014','perfil.mx'),true,'owner controls their public fields');
select is(public.update_my_profile_details('Historia','00000','perfil.mx'),false,'municipality must exist');
select is(public.update_my_profile_details(repeat('á',281),'22014','perfil.mx'),false,'bio limit counts Unicode characters');
select is(public.update_my_profile_details('Historia',null,'alias..mal'),false,'Instagram allows only a single valid handle');
select throws_ok($$insert into storage.objects(bucket_id,name) values('profile-images','e8400000-0000-4000-8000-000000000001/avatar/file.webp')$$,
  '42501',null,'direct Storage writes cannot circumvent Sharp');
select is(public.moderate_profile_field('testprofileother','bio',true,'motivo'),'FORBIDDEN','ordinary users cannot moderate');
select set_config('request.jwt.claim.sub','e8400000-0000-4000-8000-000000000002',true);
select is(public.get_my_profile_details()->>'bio','','other user sees only own private editor state');
select is(public.list_profile_moderation()->>'code','FORBIDDEN','ordinary users cannot read the moderation projection');
select ok(not has_function_privilege('anon','public.list_profile_moderation(text,integer)','EXECUTE'),'anonymous clients cannot browse profile moderation');
reset role;

select ok(public.replace_profile_media_version('e8400000-0000-4000-8000-000000000001','avatar',null,
  'e8420000-0000-4000-8000-000000000001'),'initial replacement can publish');
select ok(not public.replace_profile_media_version('e8400000-0000-4000-8000-000000000001','avatar',null,
  'e8420000-0000-4000-8000-000000000002'),'a concurrent edit cannot overwrite an unexpected version');
select is(public.get_public_profile_details('testprofileowner')->'avatar'->>'96','/media/profile/testprofileowner/avatar/96.webp','public variant URI contains username and width alone');
select is(public.get_public_profile_details('testprofileowner')->'city'->>'id','22014','public city uses INEGI key');
select is(public.get_public_profile_details('testprofileowner')->'badges'->>0,'founder','founder badge follows BR-24');
select is(public.get_public_profile_details('testprofileowner')->'counts'->>'published','1','only published listings count');
select ok(not (public.get_public_profile_details('testprofileowner') ?| array['id','email','owner_id','moderation']),'public response redacts identities and audit');

set local role authenticated;
select set_config('request.jwt.claim.sub','e8400000-0000-4000-8000-000000000003',true);
select is((select count(*) from jsonb_array_elements(public.list_profile_moderation('visible')->'data'->'items') j where j->>'username'='testprofileowner'),2::bigint,'staff sees populated profile fields');
select is(public.moderate_profile_field('testprofileowner','avatar',true,'Imagen en revisión'),'OK','staff can hide an image');
select is(public.moderate_profile_field('testprofileowner','bio',true,'Revisar contenido'),'OK','staff can hide the bio');
select set_config('request.jwt.claim.sub','e8400000-0000-4000-8000-000000000001',true);
select is(public.update_my_profile_details('Bio nueva',null,null),true,'owner can replace hidden content');
reset role;
select public.replace_profile_media_version('e8400000-0000-4000-8000-000000000001','avatar',
  'e8420000-0000-4000-8000-000000000001','e8420000-0000-4000-8000-000000000002');
select ok(public.get_public_profile_details('testprofileowner')->>'bio' is null and
  public.get_public_profile_details('testprofileowner')->>'avatar' is null and
  not exists(select 1 from public.get_visible_profile_media('testprofileowner','avatar')),
  'hidden fields stay out of public delivery after replacement');
select is((select count(*)::integer from profile_private.moderation where user_id='e8400000-0000-4000-8000-000000000001'
  and actor_id='e8400000-0000-4000-8000-000000000003' and char_length(reason)>0),2,'moderation audits actor and reason');

set local role authenticated;
select set_config('request.jwt.claim.sub','e8400000-0000-4000-8000-000000000003',true);
select is((select j->>'excerpt' from jsonb_array_elements(public.list_profile_moderation('hidden')->'data'->'items') j where j->>'username'='testprofileowner' and j->>'field'='bio'),'Bio nueva','staff can inspect the replacement behind moderation');
select is((select j->>'reason' from jsonb_array_elements(public.list_profile_moderation('hidden')->'data'->'items') j where j->>'username'='testprofileowner' and j->>'field'='bio'),'Revisar contenido','queue keeps the moderation reason after replacement');
select ok((select j->>'imagePath' from jsonb_array_elements(public.list_profile_moderation('hidden')->'data'->'items') j where j->>'username'='testprofileowner' and j->>'field'='avatar') like '%/e8420000-0000-4000-8000-000000000002/192.webp','staff can see preview of current hidden image');
select is(public.list_profile_moderation('reported')->>'code','INVALID','only supported visibility views are accepted');
reset role;
select * from finish();
rollback;
