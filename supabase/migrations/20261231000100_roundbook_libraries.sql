-- Roundbook 3.1. Apply once to a dedicated Supabase project.
begin;
create table public.roundbook_libraries (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision between 1 and 9007199254740991),
  library jsonb not null,
  constraint library_shape check ((
    jsonb_typeof(library) = 'object'
    and library->>'format' = 'roundbook-account-1'
    and jsonb_typeof(library->'items') = 'array'
    and jsonb_typeof(library->'books') = 'array'
    and jsonb_typeof(library->'favorites') = 'array'
    and jsonb_array_length(library->'items') <= 300
    and jsonb_array_length(library->'books') <= 100
    and jsonb_array_length(library->'favorites') <= 5000
    and octet_length(library::text) <= 8388608
  ) is true)
);

alter table public.roundbook_libraries enable row level security;
revoke all on public.roundbook_libraries from public, anon, authenticated;
grant select, insert (owner_id, library), update (library, revision)
  on public.roundbook_libraries to authenticated;

create policy read_own on public.roundbook_libraries for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy insert_own on public.roundbook_libraries for insert to authenticated
  with check ((select auth.uid()) = owner_id and revision = 1);
create policy update_own on public.roundbook_libraries for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create function public.roundbook_check_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.revision is distinct from old.revision + 1 then
    raise exception 'Revision conflict' using errcode = '40001';
  end if;
  return new;
end;
$$;
revoke execute on function public.roundbook_check_revision() from public, anon, authenticated;
create trigger check_revision before update on public.roundbook_libraries
  for each row execute function public.roundbook_check_revision();
commit;
