-- Run with the SQL editor's postgres role. No test data is committed.
begin;
select set_config('roundbook.user_a',gen_random_uuid()::text,true),
       set_config('roundbook.user_b',gen_random_uuid()::text,true);
insert into auth.users(id) values (current_setting('roundbook.user_a')::uuid),(current_setting('roundbook.user_b')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('roundbook.user_a'),true);
insert into public.roundbook_libraries(owner_id,library)
values (auth.uid(),'{"format":"roundbook-account-1","items":[],"books":[],"favorites":[]}');
do $$
begin
  update public.roundbook_libraries set revision=2 where owner_id=auth.uid() and revision=1;
  if not found then raise exception 'Owner update failed'; end if;
  update public.roundbook_libraries set revision=2 where owner_id=auth.uid() and revision=1;
  if found then raise exception 'Stale update accepted'; end if;
  begin
    update public.roundbook_libraries set revision=4 where owner_id=auth.uid();
    raise exception 'Revision check failed';
  exception when serialization_failure then null;
  end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('roundbook.user_b'),true);
do $$
begin
  if exists (select 1 from public.roundbook_libraries) then raise exception 'Cross-account read'; end if;
  update public.roundbook_libraries set revision=3;
  if found then raise exception 'Cross-account write'; end if;
  begin
    insert into public.roundbook_libraries(owner_id,library)
    values (current_setting('roundbook.user_a')::uuid,'{"format":"roundbook-account-1","items":[],"books":[],"favorites":[]}');
    raise exception 'Cross-account insert';
  exception when insufficient_privilege then null;
  end;
end $$;
set local role anon;
do $$
begin
  if has_table_privilege('public.roundbook_libraries','select')
     or has_any_column_privilege('public.roundbook_libraries','insert,update')
     then raise exception 'Anonymous privileges'; end if;
end $$;
select 'owner, isolation, revision and guest checks passed' as result;
rollback;
