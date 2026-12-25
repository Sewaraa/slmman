create table public.app_data (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete restrict,
  data jsonb not null,
  rev bigint not null default 1
);
create table public.app_history (
  user_id uuid not null,
  day date not null default current_date,
  data jsonb not null,
  primary key (user_id, day)
);
alter table public.app_data enable row level security;
alter table public.app_history enable row level security;

create policy "read own" on public.app_data for select using (auth.uid() = user_id);
create policy "add own" on public.app_data for insert with check (auth.uid() = user_id);
create policy "edit own" on public.app_data for update using (auth.uid() = user_id);
create policy "read own history" on public.app_history for select using (auth.uid() = user_id);

grant select, insert, update on public.app_data to authenticated;
grant select on public.app_history to authenticated;

-- يحتفظ بنسخة من البيانات قبل أول تعديل في كل يوم
create function public.keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into app_history (user_id, data) values (old.user_id, old.data)
  on conflict do nothing;
  return new;
end $$;

create trigger keep_history before update on public.app_data
for each row execute function public.keep_history();
