-- Enum additions commit before their first use in the following migrations.
alter type public.listing_photo_shot rename value 'frente' to 'frente34';
alter type public.listing_photo_shot rename value 'perfil' to 'lateral_izq';
alter type public.listing_photo_shot rename value 'interior' to 'asientos_del';
alter type public.listing_photo_shot add value 'frente';
alter type public.listing_photo_shot add value 'lateral_der';
alter type public.listing_photo_shot add value 'asientos_tras';
alter type public.listing_photo_shot add value 'rines';
alter type public.listing_photo_shot add value 'abajo';
alter type public.app_role add value 'superadmin';
