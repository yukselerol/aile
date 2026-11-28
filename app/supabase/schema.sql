-- ===================================================================
--  Aile — Supabase şeması  (v1)
--  Supabase panel → SQL Editor → bu dosyanın tamamını yapıştır → Run
-- ===================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- ev
-- 8 haneli, karışmayan karakterlerden (0/O, 1/I yok) davet kodu
create or replace function public.gen_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i int;
begin
  for i in 1..8 loop
    code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return code;
end;
$$;

create table if not exists public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique default public.gen_invite_code(),
  created_at  timestamptz not null default now()
);

-- katılma denemeleri (brute-force sınırı için; RLS kapalı, yalnız RPC erişir)
create table if not exists public.join_attempts (
  id      bigserial primary key,
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists join_attempts_user_idx on public.join_attempts (user_id, at desc);
alter table public.join_attempts enable row level security;

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  name         text not null default 'Üye',
  color        text not null default '#0f766e',
  created_at   timestamptz not null default now()
);

create index if not exists profiles_household_idx on public.profiles (household_id);

-- ------------------------------------------------------- yardımcı fonksiyon
create or replace function public.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.profiles where id = auth.uid();
$$;

-- yeni kullanıcı → profil
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, color)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, 'Üye'), '@', 1)),
    '#0f766e'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ev kur / eve katıl
create or replace function public.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
begin
  if auth.uid() is null then
    raise exception 'Oturum gerekli';
  end if;
  insert into public.households (name)
  values (coalesce(nullif(trim(p_name), ''), 'Evimiz'))
  returning id into hid;
  insert into public.profiles (id, household_id)
  values (auth.uid(), hid)
  on conflict (id) do update set household_id = excluded.household_id;
  return hid;
end;
$$;

create or replace function public.join_household(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
  deneme int;
begin
  if auth.uid() is null then
    raise exception 'Oturum gerekli';
  end if;

  delete from public.join_attempts where at < now() - interval '1 day';
  select count(*) into deneme
    from public.join_attempts
   where user_id = auth.uid() and at > now() - interval '10 minutes';
  if deneme >= 8 then
    raise exception 'Çok fazla deneme. 10 dakika sonra tekrar dene.';
  end if;
  insert into public.join_attempts (user_id) values (auth.uid());

  select id into hid from public.households where upper(invite_code) = upper(trim(p_code));
  if hid is null then
    raise exception 'Kod bulunamadı';
  end if;
  insert into public.profiles (id, household_id)
  values (auth.uid(), hid)
  on conflict (id) do update set household_id = excluded.household_id;
  return hid;
end;
$$;

-- ------------------------------------------------------------ veri tabloları
create table if not exists public.todos (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title        text not null,
  note         text,
  assignee     uuid,
  due          date,
  done         boolean not null default false,
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null,
  qty          text,
  category     text not null default 'Diğer',
  note         text,
  checked      boolean not null default false,
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.accounts (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households (id) on delete cascade,
  name             text not null,
  kind             text not null default 'credit' check (kind in ('credit', 'debit', 'cash')),
  bank             text,
  last4            text,
  credit_limit     numeric,
  debt             numeric not null default 0,
  statement_amount numeric,
  statement_day    int,
  due_day          int,
  color            text,
  created_at       timestamptz not null default now()
);

create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null,
  kind         text not null default 'expense' check (kind in ('expense', 'income')),
  icon         text,
  plan         numeric,
  color        text,
  sort         int not null default 0
);

create table if not exists public.transactions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  type         text not null check (type in ('expense', 'income')),
  amount       numeric not null check (amount >= 0),
  category_id  uuid references public.categories (id) on delete set null,
  account_id   uuid references public.accounts (id) on delete set null,
  date         date not null default current_date,
  note         text,
  bill_id      uuid,
  created_by   uuid,
  created_at   timestamptz not null default now()
);

create table if not exists public.bills (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null,
  amount       numeric not null default 0,
  due_date     date not null default current_date,
  paid         boolean not null default false,
  recurring    text not null default 'monthly' check (recurring in ('none', 'monthly', 'yearly')),
  anchor_day   int,
  category_id  uuid references public.categories (id) on delete set null,
  account_id   uuid references public.accounts (id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists public.debts (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  direction    text not null check (direction in ('receivable', 'payable')),
  person       text not null,
  amount       numeric not null default 0,
  due_date     date,
  paid         boolean not null default false,
  note         text,
  created_at   timestamptz not null default now()
);

-- fatura ↔ hareket bağı (bills tablosu sonra tanımlandığı için ayrı ekleniyor)
alter table public.transactions drop constraint if exists transactions_bill_id_fkey;
alter table public.transactions
  add constraint transactions_bill_id_fkey
  foreign key (bill_id) references public.bills (id) on delete set null;

create index if not exists todos_hh_idx        on public.todos (household_id);
create index if not exists items_hh_idx        on public.items (household_id);
create index if not exists accounts_hh_idx     on public.accounts (household_id);
create index if not exists categories_hh_idx   on public.categories (household_id);
create index if not exists transactions_hh_idx on public.transactions (household_id, date desc);
create index if not exists bills_hh_idx        on public.bills (household_id, due_date);
create index if not exists debts_hh_idx        on public.debts (household_id);

-- ------------------------------------------------------------------- RLS
alter table public.households  enable row level security;
alter table public.profiles    enable row level security;
alter table public.todos       enable row level security;
alter table public.items       enable row level security;
alter table public.accounts    enable row level security;
alter table public.categories  enable row level security;
alter table public.transactions enable row level security;
alter table public.bills       enable row level security;
alter table public.debts       enable row level security;

drop policy if exists hh_select on public.households;
create policy hh_select on public.households for select using (id = public.my_household_id());
drop policy if exists hh_update on public.households;
create policy hh_update on public.households for update using (id = public.my_household_id());

drop policy if exists pf_select on public.profiles;
create policy pf_select on public.profiles for select
  using (id = auth.uid() or household_id = public.my_household_id());
drop policy if exists pf_insert on public.profiles;
create policy pf_insert on public.profiles for insert
  with check (id = auth.uid() and household_id is null);
drop policy if exists pf_update on public.profiles;
create policy pf_update on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and (household_id is null or household_id = public.my_household_id())
  );

-- Sütun düzeyi yetki: household_id yalnız RPC (create_household/join_household) ile değişir.
revoke update on public.profiles from anon, authenticated;
grant update (name, color) on public.profiles to authenticated;

-- Evde yalnız ad değiştirilebilir; davet kodu uygulamadan değiştirilemez.
revoke update on public.households from anon, authenticated;
grant update (name) on public.households to authenticated;
revoke insert, delete on public.households from anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['todos', 'items', 'accounts', 'categories', 'transactions', 'bills', 'debts']
  loop
    execute format('drop policy if exists %I_all on public.%I', t, t);
    execute format(
      'create policy %I_all on public.%I for all to authenticated
         using (household_id = public.my_household_id())
         with check (household_id = public.my_household_id())', t, t);
  end loop;
end;
$$;

-- ------------------------------------------------------------- realtime
do $$
declare
  t text;
begin
  foreach t in array array['todos', 'items', 'accounts', 'categories', 'transactions', 'bills', 'debts', 'profiles', 'households']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when others then null;
    end;
  end loop;
end;
$$;

-- Tabloların replika kimliği (güncelleme/silmede realtime için)
alter table public.todos        replica identity full;
alter table public.items        replica identity full;
alter table public.accounts     replica identity full;
alter table public.categories   replica identity full;
alter table public.transactions replica identity full;
alter table public.bills        replica identity full;
alter table public.debts        replica identity full;
