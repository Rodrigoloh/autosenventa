begin;
set local lock_timeout='5s';
alter table seller_access_private.invites
  drop constraint invites_check1,
  add constraint invites_car_label_by_kind check (
    car_label is null or (kind<>'staff_founder' and char_length(car_label)<=40)
  );
commit;
