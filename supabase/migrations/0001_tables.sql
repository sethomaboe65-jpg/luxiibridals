-- Luxii Bridals: tables.
-- Stock: available = on_hand_quantity - reserved_quantity. A product that has
-- any variant is stocked by variant only; its own stock numbers stay at zero.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  lead_time text not null default '',
  sku text unique,
  price_ghs numeric(12,2) check (price_ghs is null or price_ghs > 0),
  price_on_request boolean not null default true,
  track_inventory boolean not null default true,
  on_hand_quantity int not null default 0 check (on_hand_quantity >= 0),
  reserved_quantity int not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold int not null default 3 check (low_stock_threshold >= 0),
  low_stock_reviewed_at timestamptz,
  featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reserved_quantity <= on_hand_quantity),
  check (price_on_request or price_ghs is not null)
);
create index products_category_idx on public.products(category_id);
create index products_status_idx on public.products(status);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,
  alt_text text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sku text unique,
  options jsonb not null default '{}'::jsonb,
  price_adjustment_ghs numeric(12,2) not null default 0,
  on_hand_quantity int not null default 0 check (on_hand_quantity >= 0),
  reserved_quantity int not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold int not null default 3 check (low_stock_threshold >= 0),
  low_stock_reviewed_at timestamptz,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reserved_quantity <= on_hand_quantity),
  unique (product_id, name)
);

-- Cost prices live apart from products so shoppers can never read them.
create table public.product_costs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  cost_price_ghs numeric(12,2) not null check (cost_price_ghs >= 0),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (product_id, variant_id)
);

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  note text not null default '',
  fee_ghs numeric(12,2) not null default 0 check (fee_ghs >= 0),
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.custom_enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_number text not null unique,
  customer_name text not null,
  phone text not null,
  email text,
  occasion text,
  event_date date,
  colours text,
  quantity int check (quantity is null or quantity between 1 and 1000),
  budget text,
  description text not null,
  inspiration_paths text[] not null default '{}',
  status text not null default 'new'
    check (status in ('new','reviewing','quoted','accepted','declined','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index custom_enquiries_status_idx on public.custom_enquiries(status, created_at desc);

create table public.enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.custom_enquiries(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  author uuid,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  public_token uuid not null unique default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  enquiry_id uuid references public.custom_enquiries(id) on delete set null,
  source text not null check (source in ('online','whatsapp','quote')),
  customer_name text not null,
  phone text not null,
  email text,
  delivery_address text,
  region text,
  delivery_zone_id uuid references public.delivery_zones(id) on delete set null,
  delivery_zone_name text,
  customer_notes text,
  policies_accepted_at timestamptz,
  currency text not null default 'GHS' check (currency = 'GHS'),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  tax_label text,
  tax_percent numeric(5,2) not null default 0 check (tax_percent between 0 and 100),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  needs_pricing boolean not null default false,
  payment_open boolean not null default false,
  quote_accepted_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','ready','shipped','completed','cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','pending','paid','failed','refunded')),
  paid_at timestamptz,
  stock_state text not null default 'none'
    check (stock_state in ('none','reserved','deducted','released')),
  reserved_until timestamptz,
  expired_at timestamptz,
  attention text,
  confirmation_emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total = subtotal + delivery_fee + tax_amount)
);
create index orders_created_idx on public.orders(created_at desc);
create index orders_status_idx on public.orders(status, payment_status);
create index orders_customer_idx on public.orders(customer_id);
create index orders_reserved_until_idx on public.orders(reserved_until) where stock_state = 'reserved';

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  variant_id uuid references public.product_variants(id),
  product_name text not null,
  variant_name text,
  sku text,
  quantity int not null check (quantity > 0),
  unit_price numeric(12,2) check (unit_price is null or unit_price >= 0),
  line_total numeric(12,2),
  note text
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_product_idx on public.order_items(product_id);

-- Staff-only history and notes. Kept out of orders because customers can read
-- their own order rows.
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('created','status','payment','stock','price','email')),
  message text not null,
  actor uuid,
  created_at timestamptz not null default clock_timestamp()
);
create index order_events_order_idx on public.order_events(order_id, created_at);

create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null default 'internal' check (kind in ('internal','materials')),
  body text not null check (length(trim(body)) > 0),
  author uuid,
  created_at timestamptz not null default now()
);

-- One row per try at paying. The reference is ours and is unique.
create table public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('paystack','manual')),
  reference text not null unique,
  amount_ghs numeric(12,2) not null check (amount_ghs > 0),
  currency text not null default 'GHS',
  status text not null default 'pending'
    check (status in ('pending','success','failed','mismatch','refunded')),
  provider_id text,
  channel text,
  note text,
  actor uuid,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);
create index payment_attempts_order_idx on public.payment_attempts(order_id, created_at desc);

-- One row per webhook event, so a repeated delivery is recognised.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'paystack',
  event_key text not null unique,
  event_type text not null,
  reference text,
  summary jsonb not null default '{}'::jsonb,
  result text,
  received_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Append-only. "bucket" says which number moved.
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  variant_id uuid references public.product_variants(id),
  order_id uuid references public.orders(id),
  bucket text not null check (bucket in ('on_hand','reserved')),
  movement_type text not null check (movement_type in
    ('opening_balance','stock_received','manual_increase','manual_decrease','sale','reservation',
     'reservation_release','customer_return','damaged','stocktake_correction','order_restock')),
  quantity_delta int not null check (quantity_delta <> 0),
  quantity_before int not null check (quantity_before >= 0),
  quantity_after int not null check (quantity_after >= 0),
  reason text not null check (length(trim(reason)) > 0),
  reference text,
  actor uuid,
  created_at timestamptz not null default clock_timestamp(),
  check (quantity_after = quantity_before + quantity_delta)
);
create index inventory_movements_created_idx on public.inventory_movements(created_at desc);
create index inventory_movements_product_idx on public.inventory_movements(product_id, created_at desc);
create index inventory_movements_variant_idx on public.inventory_movements(variant_id, created_at desc);

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  caption text not null default '',
  alt_text text not null check (length(trim(alt_text)) > 0),
  shows_customer boolean not null default true,
  permission_confirmed boolean not null default false,
  approved boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  check (not approved or permission_confirmed or not shows_customer)
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(trim(customer_name)) > 0),
  occasion text not null default '',
  quote text not null check (length(trim(quote)) > 0),
  permission_confirmed boolean not null default false,
  approved boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  check (not approved or permission_confirmed)
);

create table public.store_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  label text,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);

create sequence public.order_number_seq;
create sequence public.enquiry_number_seq;
