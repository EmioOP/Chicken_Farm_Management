-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  feed_pre numeric not null default 0 check (feed_pre >= 0),
  feed_starter numeric not null default 0 check (feed_starter >= 0),
  feed_finisher numeric not null default 0 check (feed_finisher >= 0),
  bag_kg numeric not null default 50 check (bag_kg > 0)
);

create table public.farm_members (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  placed date not null,
  chicks integer not null check (chicks > 0),
  chick_price numeric not null check (chick_price >= 0),
  supplier text not null default '',
  move_date date,
  move_shed text not null default '',
  closed boolean not null default false,
  deleted_at timestamptz,   -- set when moved to Trash
  unique (id, farm_id)
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null,
  batch_id uuid not null,
  date date not null,
  kind text not null check (kind in ('death','feed','weight','note','expense','sale')),
  qty integer not null default 0 check (qty >= 0),   -- birds (death, sale) or grams (weight)
  kg numeric not null default 0 check (kg >= 0),     -- feed or sale weight
  rate numeric not null default 0 check (rate >= 0), -- price per kg (feed, sale)
  amount numeric not null default 0 check (amount >= 0), -- expense
  feed_type text check (feed_type in ('pre','starter','finisher')),
  note text not null default '',
  created_at timestamptz not null default now(),
  -- an entry can only point at a batch of the same farm
  foreign key (batch_id, farm_id) references public.batches(id, farm_id) on delete cascade
);

create table public.prices (
  farm_id uuid not null references public.farms(id) on delete cascade,
  date date not null,
  rate numeric not null check (rate > 0),
  primary key (farm_id, date)
);

create index on public.entries (farm_id, batch_id, date);
create index on public.batches (farm_id, id);
create index on public.farm_members (user_id);

-- True when the signed-in user belongs to the farm.
create function public.is_member(f uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.farm_members m where m.farm_id = f and m.user_id = (select auth.uid())) $$;

create function public.create_farm(farm_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.farms (name) values (farm_name) returning id into new_id;
  insert into public.farm_members (farm_id, user_id) values (new_id, auth.uid());
  return new_id;
end $$;

create function public.join_farm(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare found uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into found from public.farms where join_code = upper(trim(code));
  if found is null then raise exception 'wrong code'; end if;
  insert into public.farm_members (farm_id, user_id) values (found, auth.uid()) on conflict do nothing;
  return found;
end $$;

alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
alter table public.batches enable row level security;
alter table public.entries enable row level security;
alter table public.prices enable row level security;

create policy farms_read on public.farms for select to authenticated using (public.is_member(id));
create policy farms_edit on public.farms for update to authenticated using (public.is_member(id)) with check (public.is_member(id));
create policy members_read on public.farm_members for select to authenticated using (user_id = (select auth.uid()));
create policy batches_all on public.batches for all to authenticated using (public.is_member(farm_id)) with check (public.is_member(farm_id));
create policy entries_all on public.entries for all to authenticated using (public.is_member(farm_id)) with check (public.is_member(farm_id));
create policy prices_all on public.prices for all to authenticated using (public.is_member(farm_id)) with check (public.is_member(farm_id));

-- Grant only what the app needs.
revoke all on public.farms, public.farm_members, public.batches, public.entries, public.prices from anon, authenticated;
grant select on public.farms, public.farm_members to authenticated;
grant update (name, feed_pre, feed_starter, feed_finisher, bag_kg) on public.farms to authenticated;
grant select, insert, update, delete on public.batches, public.entries, public.prices to authenticated;
revoke execute on function public.create_farm(text), public.join_farm(text), public.is_member(uuid) from public, anon;
grant execute on function public.create_farm(text), public.join_farm(text), public.is_member(uuid) to authenticated;
