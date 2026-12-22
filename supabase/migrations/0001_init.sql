-- Swiggy MealPass concept prototype: relational schema for the later Supabase phase.
-- NOT wired to the app. The prototype runs on the local store. Types mirror src/domain/types.ts.
-- Idempotency is enforced by unique keys on ledger, settlement, refund, fee charge and coupon rows.

create type slot as enum ('breakfast', 'lunch', 'dinner');
create type mode as enum ('dine_in', 'pickup', 'provider_delivery', 'swiggy_delivery', 'doorstep');
create type diet_type as enum ('pure_veg', 'veg_dairy', 'eggetarian', 'non_veg', 'vegan', 'jain');
create type meal_status as enum ('planned', 'forecast', 'locked', 'preparing', 'dispatched', 'delivered', 'redeemed', 'skipped', 'cancelled', 'refunded');
create type pass_status as enum ('active', 'expired', 'cancelled', 'terminated_fault');
create type offer_status as enum ('not_available', 'waitlist', 'live', 'watch', 'closed_to_new', 'dormant');

create table students (
  id text primary key,
  name text not null,
  phone text not null,
  college text not null,
  diet_type diet_type not null,
  allergens text[] not null default '{}',
  exclusions text[] not null default '{}',
  strict_allergens boolean not null default false,
  standing_consent boolean not null default false,
  drop_point_id text not null,
  cluster_id text not null,
  verified boolean not null default false,
  guest_budget numeric not null default 0
);

create table providers (
  id text primary key,
  name text not null,
  kitchen_type text not null check (kitchen_type in ('pure_veg', 'mixed')),
  fssai_no text,                          -- unverified in the prototype [U]
  own_delivery boolean not null default false,
  provider_delivery_fee numeric not null default 0,
  dine_in boolean not null default false,
  pickup boolean not null default false,
  temp_attestation boolean not null default false,
  base_price jsonb not null default '{}',
  capacity jsonb not null default '{}',
  guest_capacity jsonb not null default '{}'
);

create table variants (
  id text primary key,
  provider_id text not null references providers(id),
  slot slot not null,
  name text not null,
  is_standard boolean not null default false,
  premium numeric not null default 0,
  contains_meat boolean not null default false,
  contains_egg boolean not null default false,
  contains_dairy boolean not null default false,
  vegan_ok boolean not null default false,
  jain_ok boolean not null default false,
  allergens_contains text[] not null default '{}',
  allergens_may text[] not null default '{}',
  ingredients text[] not null default '{}',
  min_qty int not null default 0,
  available boolean not null default true
);
-- Rule not expressible as a column check: pure-veg kitchens may not list egg items. Enforce with a trigger or in the command layer.

create table addons (
  id text primary key,
  provider_id text not null references providers(id),
  name text not null,
  price numeric not null,
  temp_sensitive boolean not null default false,
  contains_egg boolean not null default false,
  contains_dairy boolean not null default false,
  vegan_ok boolean not null default false,
  jain_ok boolean not null default false,
  allergens_contains text[] not null default '{}',
  available boolean not null default true
);

create table clusters (id text primary key, name text not null, area text);
create table cluster_offers (
  id text primary key,
  cluster_id text not null references clusters(id),
  provider_id text not null references providers(id),
  slot slot not null,
  status offer_status not null,
  pre_registered int not null default 0,
  threshold_override int,
  unique (cluster_id, provider_id, slot)
);

create table checkout_groups (
  id text primary key,
  student_id text not null references students(id),
  total numeric not null,
  paid_at timestamptz not null,
  payment_ref text not null
);

create table passes (
  id text primary key,
  student_id text not null references students(id),
  provider_id text not null references providers(id),
  slot slot not null,
  start_date date not null,
  end_date date not null,
  status pass_status not null default 'active',
  default_mode mode not null,
  default_variant_id text references variants(id),
  weekly_pattern int[] not null,
  source text not null check (source in ('provider_brought', 'swiggy_acquired')),
  offer_id text references cluster_offers(id),
  delivery_fee_locked numeric not null,
  provider_delivery_fee_locked numeric not null,
  prior_redeemed int not null default 0,
  fault_count int not null default 0,
  first_plan_fee_accrued numeric not null default 0,
  is_first_plan boolean not null default true,
  grace_used boolean not null default false,
  extension_days int not null default 0,
  purchased_at timestamptz not null,
  close_summary jsonb
);
-- one active pass per student per slot
create unique index one_active_pass_per_slot on passes (student_id, slot) where status = 'active';

create table lots (
  id text primary key,
  pass_id text not null references passes(id),
  group_id text references checkout_groups(id),
  size int not null,
  unit_price numeric not null,
  paid numeric not null,
  validity_days int not null,
  ladder jsonb not null,                 -- validated: sizes increase, unit prices do not rise, boundary rule holds
  purchased_at timestamptz not null
);

create table meals (
  id text primary key,
  pass_id text not null references passes(id),
  student_id text not null references students(id),
  provider_id text not null references providers(id),
  slot slot not null,
  date date not null,
  variant_id text not null references variants(id),
  mode mode not null,
  status meal_status not null,
  premium_paid numeric not null default 0,
  cutoff_at timestamptz not null,
  lot_id text references lots(id),
  redemption jsonb,
  remedy text check (remedy in ('restored', 'refunded')),
  shared_to text references students(id),
  otp text,
  -- at most one live meal per pass, date
  unique (pass_id, date) deferrable initially deferred
);

create table addon_instances (
  id text primary key,
  meal_id text not null references meals(id),
  addon_id text not null references addons(id),
  qty int not null default 1,
  price numeric not null,
  status meal_status not null,
  cancelled_by text,
  recurring boolean not null default false
);

create table ledger_entries (
  id text primary key,
  key text not null unique,              -- idempotency: no duplicate credit entries
  ts timestamptz not null,
  pass_id text not null references passes(id),
  meal_id text references meals(id),
  type text not null,
  qty int not null default 0,
  amount numeric not null default 0
);

create table settlement_lines (
  id text primary key,
  key text not null unique,              -- idempotency: no duplicate settlement lines
  provider_id text not null references providers(id),
  pass_id text references passes(id),
  meal_id text references meals(id),
  kind text not null,
  gross numeric not null,
  fee numeric not null,
  net numeric not null,
  eligible_on date not null
);

create table refunds (
  id text primary key,
  key text not null unique,              -- idempotency: one refund per (meal or pass, kind)
  student_id text not null references students(id),
  pass_id text references passes(id),
  meal_id text references meals(id),
  kind text not null,
  amount numeric not null check (amount > 0)
);

create table fee_charges (
  id text primary key,
  key text not null unique,
  meal_id text not null references meals(id),
  kind text not null,
  amount numeric not null,
  status text not null check (status in ('charged', 'refunded'))
);

create table backup_coupons (
  id text primary key,
  key text not null unique,
  student_id text not null references students(id),
  meal_id text not null references meals(id),
  value numeric not null,
  funded_by text not null check (funded_by in ('provider', 'swiggy')),
  status text not null default 'issued'
);

create table holds (
  id text primary key,
  pass_id text not null references passes(id),
  type text not null check (type in ('holiday', 'institution', 'exceptional')),
  from_date date not null,
  to_date date not null,
  extension_days int not null,
  status text not null default 'active'
);

create table guest_orders (
  id text primary key,
  student_id text not null references students(id),
  provider_id text not null references providers(id),
  slot slot not null,
  date date not null,
  variant_id text not null references variants(id),
  mode mode not null,
  price numeric not null,
  fee numeric not null,
  status meal_status not null,
  cutoff_at timestamptz not null
);

create table share_transfers (
  id text primary key,
  meal_id text not null unique references meals(id),   -- one transfer per meal
  from_student_id text not null references students(id),
  to_student_id text not null references students(id),
  status text not null,
  diet_acknowledged boolean not null default false
);

-- Row-level security (sketch): students see only their own rows; kitchens see rows for their provider_id;
-- ops see all. Policies are intentionally not enabled in this prototype migration.
