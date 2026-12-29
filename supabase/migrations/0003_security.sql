-- Luxii Bridals: who can do what.
-- Start from nothing, then grant only what each role needs. Row-level security
-- decides which rows; the grants below decide which tables, columns and functions.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- What anyone may read ------------------------------------------------------
grant select on public.categories, public.products, public.product_images, public.product_variants,
  public.delivery_zones, public.gallery_items, public.testimonials, public.store_settings to anon, authenticated;

create policy "read active categories" on public.categories for select to anon, authenticated using (active);
create policy "read active products" on public.products for select to anon, authenticated using (status = 'active');
create policy "read images of active products" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "read active options" on public.product_variants for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "read active delivery options" on public.delivery_zones for select to anon, authenticated using (active);
create policy "read approved gallery" on public.gallery_items for select to anon, authenticated using (approved);
create policy "read approved testimonials" on public.testimonials for select to anon, authenticated using (approved);
create policy "read public settings" on public.store_settings for select to anon, authenticated using (is_public);

-- What a signed-in customer may read ----------------------------------------
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read own orders" on public.orders for select to authenticated using (customer_id = (select auth.uid()));
create policy "read own order lines" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid())));

-- What an admin may do ------------------------------------------------------
-- The grants go to "authenticated" because admins sign in as that role; each
-- policy then requires is_admin(), which reads the role from the database.
grant insert, update, delete on public.categories, public.product_images, public.product_costs, public.delivery_zones,
  public.gallery_items, public.testimonials, public.store_settings to authenticated;
grant select on public.product_costs, public.custom_enquiries, public.enquiry_notes, public.order_events, public.order_notes,
  public.payment_attempts, public.payment_events, public.inventory_movements, public.audit_logs,
  public.stock_levels, public.customer_directory to authenticated;
grant insert on public.enquiry_notes, public.order_notes to authenticated;
grant update (status) on public.custom_enquiries to authenticated;
grant update (attention) on public.orders to authenticated;

-- Stock numbers are left out on purpose: they change only through adjust_stock()
-- and the order functions, which always write history.
grant insert (category_id, name, slug, description, lead_time, sku, price_ghs, price_on_request, track_inventory,
    low_stock_threshold, featured, status),
  update (category_id, name, slug, description, lead_time, sku, price_ghs, price_on_request, track_inventory,
    low_stock_threshold, low_stock_reviewed_at, featured, status) on public.products to authenticated;
grant insert (product_id, name, sku, options, price_adjustment_ghs, low_stock_threshold, sort_order, active),
  update (name, sku, options, price_adjustment_ghs, low_stock_threshold, low_stock_reviewed_at, sort_order, active)
  on public.product_variants to authenticated;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'rate_limits' loop
    execute format('create policy "admin" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Functions -----------------------------------------------------------------
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function
  public.adjust_stock(uuid, uuid, text, int, text, text),
  public.set_order_status(uuid, text, text),
  public.price_order(uuid, jsonb, numeric, boolean),
  public.create_quote(uuid, text, int, numeric, numeric, text),
  public.record_manual_payment(uuid, text),
  public.record_refund(uuid, text),
  public.best_sellers(int) to authenticated;   -- each checks is_admin() first
grant execute on function
  public.create_order(jsonb), public.start_payment(uuid, text), public.accept_quote(uuid),
  public.settle_payment(text, text, bigint, text, text, text), public.settle_refund(text, bigint),
  public.begin_payment_event(text, text, text, jsonb), public.finish_payment_event(text, text),
  public.create_enquiry(jsonb), public.rate_limit(text, int, int), public.expire_stale_reservations(),
  public.log_order(uuid, text, text) to service_role;

-- File storage --------------------------------------------------------------
-- media: product, gallery and site photos, public. enquiries: customers'
-- inspiration pictures, private, opened by staff through short-lived links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 4194304, array['image/jpeg','image/png','image/webp']),
  ('enquiries', 'enquiries', false, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "luxii admin media" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (select public.is_admin())) with check (bucket_id = 'media' and (select public.is_admin()));
create policy "luxii admin reads enquiry images" on storage.objects for select to authenticated
  using (bucket_id = 'enquiries' and (select public.is_admin()));
