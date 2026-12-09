-- Auth-only RPCs must revoke direct anon grants as well as PostgreSQL PUBLIC.
-- Keep existing authenticated/service_role grants and public read RPCs unchanged.
begin;
revoke execute on function
  public.create_listing_comment(uuid,text,uuid),
  public.edit_listing_comment(uuid,text),
  public.delete_listing_comment(uuid),
  public.toggle_listing_comment_vote(uuid),
  public.report_listing_comment(uuid,text,text),
  public.moderate_listing_comment(uuid,text,uuid,text),
  public.get_listing_completeness(uuid),
  public.get_listing_quality_settings(),
  public.update_listing_quality_settings(jsonb,integer,text,bigint),
  public.get_listing_readiness(uuid,boolean),
  public.get_listing_completeness_weights(),
  public.get_listing_capture_meta(uuid),
  public.set_listing_photo_layout(uuid,jsonb,uuid),
  public.get_listing_equipment(uuid),
  public.set_listing_equipment(uuid,text[])
from public, anon;
commit;
