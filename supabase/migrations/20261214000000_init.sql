-- Pantangan: skema awal
-- Aturan: aplikasi hanya MEMBACA tabel kebun secara langsung.
-- Energi, kesehatan, pertumbuhan, dan AB Mix hanya diubah lewat Edge Functions (service role).

create type public.abstinence_type as enum ('total', 'limit');
create type public.proof_type as enum ('screenshot', 'photo', 'none');
create type public.day_color as enum ('green', 'yellow', 'red');

-- ---------------------------------------------------------------------------
-- Profil (satu baris per user auth)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users on delete cascade,
  name             text,
  timezone         text not null default 'Asia/Jakarta',
  reminder_time    time not null default '21:00',
  theme            text not null default 'hidroponik',
  onboarded_at     timestamptz,
  health           smallint not null default 5 check (health between 0 and 5),
  ab_mix_count     smallint not null default 0 check (ab_mix_count between 0 and 2),
  green_days_total int not null default 0,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Pantangan
-- ---------------------------------------------------------------------------
create table public.abstinences (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  type         public.abstinence_type not null,
  limit_value  numeric check (limit_value is null or limit_value >= 0),
  unit         text,                                   -- jam, kali, porsi
  active_days  smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = Minggu .. 6 = Sabtu
  if_then_plan text,
  proof_type   public.proof_type not null default 'none',
  starts_on    date not null default current_date,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  constraint limit_needs_value check (type <> 'limit' or limit_value is not null)
);
create index abstinences_user_idx on public.abstinences (user_id);

-- ---------------------------------------------------------------------------
-- Log harian
-- ---------------------------------------------------------------------------
create table public.day_logs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles on delete cascade,
  date         date not null,
  energy       numeric not null check (energy between 0 and 1),
  color        public.day_color not null,
  ab_mix_used  boolean not null default false,
  health_after smallint not null default 5,
  checked_in   boolean not null default true,          -- false = dibuat otomatis saat dikunci
  locked_at    timestamptz,
  created_at   timestamptz not null default now(),
  unique (user_id, date)
);

create table public.check_ins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles on delete cascade,
  day_log_id    uuid not null references public.day_logs on delete cascade,
  abstinence_id uuid not null references public.abstinences on delete cascade,
  kept          boolean not null,
  actual_value  numeric,
  proof_path    text,                                  -- path di bucket "proofs"
  note          text,
  created_at    timestamptz not null default now(),
  unique (day_log_id, abstinence_id)
);

-- ---------------------------------------------------------------------------
-- Siklus tanaman
-- growth = total energi user - start_offset (kelebihan dari siklus lalu ikut terbawa)
-- ---------------------------------------------------------------------------
create table public.plant_cycles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles on delete cascade,
  plant_type    text not null,                         -- selada, pakcoy, stroberi
  growth_target numeric not null,                      -- 30 atau 66
  start_offset  numeric not null default 0,
  growth        numeric not null default 0,
  started_at    timestamptz not null default now(),
  harvested_at  timestamptz,
  avg_energy    numeric
);
create unique index plant_cycles_one_active on public.plant_cycles (user_id) where harvested_at is null;

-- ---------------------------------------------------------------------------
-- Profil + tanaman pertama dibuat otomatis saat user mendaftar
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.plant_cycles (user_id, plant_type, growth_target)
  values (new.id, 'selada', 30);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.abstinences  enable row level security;
alter table public.day_logs     enable row level security;
alter table public.check_ins    enable row level security;
alter table public.plant_cycles enable row level security;

create policy "profil: baca milik sendiri" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profil: ubah milik sendiri" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kolom kebun (health, ab_mix_count, green_days_total) tidak boleh diubah dari aplikasi
revoke update on public.profiles from authenticated, anon;
grant update (name, timezone, reminder_time, theme, onboarded_at) on public.profiles to authenticated;

create policy "pantangan: baca milik sendiri" on public.abstinences
  for select to authenticated using (user_id = (select auth.uid()));
create policy "pantangan: tambah milik sendiri" on public.abstinences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "pantangan: ubah milik sendiri" on public.abstinences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "log: baca milik sendiri" on public.day_logs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "check-in: baca milik sendiri" on public.check_ins
  for select to authenticated using (user_id = (select auth.uid()));
create policy "tanaman: baca milik sendiri" on public.plant_cycles
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: bucket privat untuk foto bukti, satu folder per user (<user_id>/...)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', false)
on conflict (id) do nothing;

create policy "bukti: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bukti: baca folder sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bukti: ganti di folder sendiri" on storage.objects
  for update to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
