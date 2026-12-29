-- Luxii Bridals: business rules.
-- Errors raised for people are written as 'CODE|Sentence to show'.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

create function public.assert_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ADMIN|You do not have access to do this.' using errcode = '42501';
  end if;
end $$;

-- New sign-ups always become customers, whatever metadata they send.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 120))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.products for each row execute function public.touch_updated_at();
create trigger touch before update on public.product_variants for each row execute function public.touch_updated_at();
create trigger touch before update on public.product_costs for each row execute function public.touch_updated_at();
create trigger touch before update on public.orders for each row execute function public.touch_updated_at();
create trigger touch before update on public.custom_enquiries for each row execute function public.touch_updated_at();
create trigger touch before update on public.store_settings for each row execute function public.touch_updated_at();

create function public.forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'HISTORY_LOCKED|History records cannot be changed or deleted.'; end $$;
create trigger locked before update or delete on public.inventory_movements for each row execute function public.forbid_change();
create trigger locked before update or delete on public.audit_logs for each row execute function public.forbid_change();
create trigger no_truncate before truncate on public.inventory_movements for each statement execute function public.forbid_change();
create trigger no_truncate before truncate on public.audit_logs for each statement execute function public.forbid_change();

create function public.setting(p_key text, p_field text, p_default text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(value ->> p_field, '') from public.store_settings where key = p_key), p_default);
$$;

create function public.log_order(p_order uuid, p_kind text, p_message text) returns void
language sql security definer set search_path = '' as $$
  insert into public.order_events (order_id, kind, message, actor)
  values (p_order, p_kind, p_message, auth.uid());
$$;

------------------------------------------------------------------------------
-- Stock
------------------------------------------------------------------------------

-- The only code that changes a stock number. Locks the row, checks it, records it.
create function public.move_stock(
  p_product uuid, p_variant uuid, p_bucket text, p_delta int, p_type text,
  p_reason text, p_reference text default null, p_order uuid default null
) returns int
language plpgsql security definer set search_path = '' as $$
declare v_on_hand int; v_reserved int; v_before int; v_after int; v_label text;
begin
  if p_delta = 0 then return 0; end if;
  if p_variant is null then
    select on_hand_quantity, reserved_quantity, name into v_on_hand, v_reserved, v_label
      from public.products where id = p_product for update;
  else
    select v.on_hand_quantity, v.reserved_quantity, p.name || ' (' || v.name || ')'
      into v_on_hand, v_reserved, v_label
      from public.product_variants v join public.products p on p.id = v.product_id
      where v.id = p_variant and v.product_id = p_product for update of v;
  end if;
  if not found then raise exception 'NOT_FOUND|That product or option no longer exists.'; end if;

  v_before := case p_bucket when 'on_hand' then v_on_hand else v_reserved end;
  v_after := v_before + p_delta;
  if p_bucket = 'on_hand' then v_on_hand := v_after; else v_reserved := v_after; end if;

  if v_after < 0 or v_reserved > v_on_hand then
    raise exception 'OUT_OF_STOCK|Not enough stock of %: % available.', v_label,
      case p_bucket when 'on_hand' then v_before - v_reserved else v_on_hand - v_before end;
  end if;

  if p_variant is null then
    update public.products set on_hand_quantity = v_on_hand, reserved_quantity = v_reserved,
      low_stock_reviewed_at = case when p_delta > 0 and p_bucket = 'on_hand' then null else low_stock_reviewed_at end
      where id = p_product;
  else
    update public.product_variants set on_hand_quantity = v_on_hand, reserved_quantity = v_reserved,
      low_stock_reviewed_at = case when p_delta > 0 and p_bucket = 'on_hand' then null else low_stock_reviewed_at end
      where id = p_variant;
  end if;

  insert into public.inventory_movements (product_id, variant_id, order_id, bucket, movement_type,
    quantity_delta, quantity_before, quantity_after, reason, reference, actor)
  values (p_product, p_variant, p_order, p_bucket, p_type, p_delta, v_before, v_after,
    p_reason, p_reference, auth.uid());
  return v_after;
end $$;

-- A product is stocked either on itself or on its variants, never both.
create function public.guard_first_variant() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.products where id = new.product_id
             and (on_hand_quantity > 0 or reserved_quantity > 0)) then
    raise exception 'PARENT_HAS_STOCK|This product still holds stock of its own. Reduce it to zero, then add options and record stock on each option.';
  end if;
  return new;
end $$;
create trigger guard_first_variant before insert on public.product_variants
  for each row execute function public.guard_first_variant();

create function public.adjust_stock(
  p_product uuid, p_variant uuid, p_type text, p_quantity int, p_reason text, p_reference text default null
) returns int
language plpgsql security definer set search_path = '' as $$
declare v_delta int; v_current int;
begin
  perform public.assert_admin();
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED|Give a short reason for this stock change.';
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 100000
     or (p_quantity = 0 and p_type <> 'stocktake_correction') then
    raise exception 'BAD_QUANTITY|Enter a whole number above zero.';
  end if;
  if p_variant is null and exists (select 1 from public.product_variants where product_id = p_product) then
    raise exception 'VARIANT_REQUIRED|This product is stocked by option. Choose the option to change.';
  end if;

  if p_type in ('opening_balance','stock_received','manual_increase','customer_return') then
    v_delta := p_quantity;
  elsif p_type in ('manual_decrease','damaged') then
    v_delta := -p_quantity;
  elsif p_type = 'stocktake_correction' then
    -- p_quantity is the number counted on the shelf.
    if p_variant is null then
      select on_hand_quantity into v_current from public.products where id = p_product for update;
    else
      select on_hand_quantity into v_current from public.product_variants
        where id = p_variant and product_id = p_product for update;
    end if;
    if not found then raise exception 'NOT_FOUND|That product or option no longer exists.'; end if;
    v_delta := p_quantity - v_current;
    if v_delta = 0 then return v_current; end if;
  else
    raise exception 'BAD_TYPE|Choose a type of stock change.';
  end if;

  return public.move_stock(p_product, p_variant, 'on_hand', v_delta, p_type, trim(p_reason),
    nullif(trim(coalesce(p_reference, '')), ''), null);
end $$;

-- reserve | release | deduct | restock, for every tracked line of one order.
-- Lines are taken in a fixed order so two orders cannot deadlock.
create function public.order_stock(p_order uuid, p_action text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_state text; v_number text;
begin
  select stock_state, order_number into v_state, v_number from public.orders where id = p_order for update;
  if p_action = 'reserve' and v_state not in ('none','released') then return; end if;
  if p_action in ('release','deduct') and v_state <> 'reserved' then return; end if;
  if p_action = 'restock' and v_state <> 'deducted' then return; end if;

  for r in
    select i.product_id, i.variant_id, sum(i.quantity)::int as qty
    from public.order_items i join public.products p on p.id = i.product_id
    where i.order_id = p_order
      and (p.track_inventory or p_action <> 'reserve')
      -- After reserving, act on what was reserved, even if tracking was since switched.
      and (p_action = 'reserve' or exists (select 1 from public.inventory_movements m
            where m.order_id = p_order and m.product_id = i.product_id
              and m.variant_id is not distinct from i.variant_id))
    group by i.product_id, i.variant_id
    order by i.product_id, i.variant_id
  loop
    if p_action = 'reserve' then
      perform public.move_stock(r.product_id, r.variant_id, 'reserved', r.qty, 'reservation', p_reason, v_number, p_order);
    elsif p_action = 'release' then
      perform public.move_stock(r.product_id, r.variant_id, 'reserved', -r.qty, 'reservation_release', p_reason, v_number, p_order);
    elsif p_action = 'deduct' then
      perform public.move_stock(r.product_id, r.variant_id, 'reserved', -r.qty, 'reservation_release', p_reason, v_number, p_order);
      perform public.move_stock(r.product_id, r.variant_id, 'on_hand', -r.qty, 'sale', p_reason, v_number, p_order);
    else
      perform public.move_stock(r.product_id, r.variant_id, 'on_hand', r.qty, 'order_restock', p_reason, v_number, p_order);
    end if;
  end loop;

  update public.orders set stock_state = case p_action
      when 'reserve' then 'reserved' when 'deduct' then 'deducted' else 'released' end,
    reserved_until = case when p_action = 'reserve' then reserved_until else null end
    where id = p_order;
end $$;

create function public.hold_minutes() returns int
language sql stable security definer set search_path = '' as $$
  select greatest(15, least(1440, public.setting('stock', 'hold_minutes', '60')::int));
$$;

-- Frees stock held by checkouts that were never paid.
create function public.expire_stale_reservations() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id, source, status from public.orders
    where stock_state = 'reserved' and reserved_until < now() and payment_status <> 'paid'
    order by id for update skip locked
  loop
    perform public.order_stock(r.id, 'release', 'Payment was not completed in time');
    if r.source = 'online' and r.status = 'pending' then
      update public.orders set status = 'cancelled', expired_at = now() where id = r.id;
      perform public.log_order(r.id, 'status', 'Cancelled automatically: payment was not completed in time.');
    else
      perform public.log_order(r.id, 'stock', 'Stock hold ended: payment was not completed in time.');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

------------------------------------------------------------------------------
-- Orders
------------------------------------------------------------------------------

create function public.next_number(p_prefix text, p_seq regclass) returns text
language plpgsql security definer set search_path = '' as $$
declare n text := nextval(p_seq)::text;
begin return p_prefix || '-' || to_char(now(), 'YYMM') || '-' || lpad(n, greatest(4, length(n)), '0'); end $$;

create function public.recalculate_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sub numeric(12,2); v_tax numeric(12,2); v_missing boolean;
begin
  update public.order_items set line_total = unit_price * quantity where order_id = p_order;
  select coalesce(sum(line_total), 0), coalesce(bool_or(unit_price is null), false)
    into v_sub, v_missing from public.order_items where order_id = p_order;
  select round(v_sub * tax_percent / 100, 2) into v_tax from public.orders where id = p_order;
  update public.orders set subtotal = v_sub, tax_amount = v_tax,
    total = v_sub + v_tax + delivery_fee, needs_pricing = v_missing where id = p_order;
end $$;

-- Called only by the server. Everything about money comes from the tables here;
-- any price or total in the payload is ignored.
create function public.create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders; v_source text := p ->> 'method'; v_zone public.delivery_zones;
  r record; v_product public.products; v_variant public.product_variants;
  v_price numeric(12,2); v_available int; v_count int;
begin
  perform public.expire_stale_reservations();

  if v_source is null or v_source not in ('online','whatsapp') then
    raise exception 'BAD_METHOD|Choose how you would like to order.';
  end if;
  if coalesce(trim(p ->> 'name'), '') = '' or coalesce(trim(p ->> 'phone'), '') = '' then
    raise exception 'DETAILS_REQUIRED|Add your name and phone number.';
  end if;
  if v_source = 'online' and (coalesce(trim(p ->> 'email'), '') = '' or coalesce(trim(p ->> 'address'), '') = '') then
    raise exception 'DETAILS_REQUIRED|Add your email and delivery address to pay online.';
  end if;
  if coalesce((p ->> 'accept_policies')::boolean, false) is not true then
    raise exception 'POLICIES_REQUIRED|Agree to the order policies to continue.';
  end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' then
    raise exception 'EMPTY_BAG|Your bag is empty.';
  end if;
  v_count := jsonb_array_length(p -> 'items');
  if v_count = 0 then raise exception 'EMPTY_BAG|Your bag is empty.'; end if;
  if v_count > 40 then raise exception 'TOO_MANY|That is a large order. Please message us on WhatsApp.'; end if;

  if nullif(p ->> 'delivery_zone_id', '') is not null then
    select * into v_zone from public.delivery_zones where id = (p ->> 'delivery_zone_id')::uuid and active;
    if not found then raise exception 'DELIVERY_REQUIRED|Choose a delivery option from the list.'; end if;
  elsif v_source = 'online' and exists (select 1 from public.delivery_zones where active) then
    raise exception 'DELIVERY_REQUIRED|Choose a delivery option.';
  end if;

  insert into public.orders (order_number, customer_id, source, customer_name, phone, email,
    delivery_address, region, delivery_zone_id, delivery_zone_name, delivery_fee, customer_notes,
    policies_accepted_at, tax_label, tax_percent, total)
  values (public.next_number('LB', 'public.order_number_seq'), nullif(p ->> 'customer_id', '')::uuid, v_source,
    trim(p ->> 'name'), trim(p ->> 'phone'), nullif(lower(trim(p ->> 'email')), ''),
    nullif(trim(p ->> 'address'), ''), nullif(trim(p ->> 'region'), ''),
    v_zone.id, v_zone.name, coalesce(v_zone.fee_ghs, 0), nullif(trim(p ->> 'notes'), ''), now(),
    nullif(public.setting('tax', 'label', ''), ''), public.setting('tax', 'percent', '0')::numeric,
    coalesce(v_zone.fee_ghs, 0))
  returning * into v_order;

  for r in
    select (e ->> 'product_id')::uuid as product_id, nullif(e ->> 'variant_id', '')::uuid as variant_id,
           (e ->> 'quantity')::int as quantity, nullif(left(trim(e ->> 'note'), 300), '') as note
    from jsonb_array_elements(p -> 'items') e order by 1, 2
  loop
    if r.quantity is null or r.quantity < 1 or r.quantity > 99 then
      raise exception 'BAD_QUANTITY|Quantities must be between 1 and 99.';
    end if;
    select * into v_product from public.products where id = r.product_id and status = 'active' for update;
    if not found then raise exception 'UNAVAILABLE|A piece in your bag is no longer available. Remove it and try again.'; end if;

    v_variant := null;
    if exists (select 1 from public.product_variants where product_id = v_product.id) then
      select * into v_variant from public.product_variants
        where id = r.variant_id and product_id = v_product.id and active for update;
      if not found then raise exception 'VARIANT_REQUIRED|Choose an available option for %.', v_product.name; end if;
      v_available := v_variant.on_hand_quantity - v_variant.reserved_quantity;
    else
      if r.variant_id is not null then
        raise exception 'UNAVAILABLE|The option you chose for % is no longer available.', v_product.name;
      end if;
      v_available := v_product.on_hand_quantity - v_product.reserved_quantity;
    end if;

    if v_product.price_on_request then v_price := null;
    else v_price := v_product.price_ghs + coalesce(v_variant.price_adjustment_ghs, 0); end if;
    if v_source = 'online' and v_price is null then
      raise exception 'NEEDS_QUOTE|% needs a quote before it can be paid for. Order on WhatsApp instead.', v_product.name;
    end if;
    if v_price is not null and v_price <= 0 then
      raise exception 'BAD_PRICE|% cannot be ordered online right now. Please message us.', v_product.name;
    end if;
    if v_product.track_inventory and v_available < r.quantity then
      raise exception 'OUT_OF_STOCK|%: % available. Change the quantity and try again.', v_product.name, greatest(v_available, 0);
    end if;

    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku, quantity, unit_price, note)
    values (v_order.id, v_product.id, v_variant.id, v_product.name, v_variant.name,
      coalesce(v_variant.sku, v_product.sku), r.quantity, v_price, r.note);
  end loop;

  perform public.recalculate_order(v_order.id);
  perform public.log_order(v_order.id, 'created',
    case v_source when 'online' then 'Order placed for online payment.' else 'WhatsApp enquiry started on the website.' end);

  if v_source = 'online' or public.setting('stock', 'reserve_whatsapp', 'false') = 'true' then
    update public.orders set payment_open = (v_source = 'online'),
      reserved_until = now() + case v_source when 'online' then make_interval(mins => public.hold_minutes())
        else make_interval(hours => 24) end
      where id = v_order.id;
    perform public.order_stock(v_order.id, 'reserve', 'Order placed');
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return jsonb_build_object('id', v_order.id, 'token', v_order.public_token, 'order_number', v_order.order_number,
    'subtotal', v_order.subtotal, 'delivery_fee', v_order.delivery_fee, 'tax_amount', v_order.tax_amount,
    'total', v_order.total, 'needs_pricing', v_order.needs_pricing, 'source', v_order.source);
end $$;

create function public.set_order_status(p_order uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  perform public.assert_admin();
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND|That order no longer exists.'; end if;
  if v.status = p_status then return; end if;
  if v.status = 'completed' then
    raise exception 'ORDER_CLOSED|Completed orders cannot change. Record a return in Inventory if pieces came back.';
  end if;
  if v.status = 'shipped' and p_status not in ('completed','cancelled') then
    raise exception 'ORDER_CLOSED|A shipped order can only be completed or cancelled.';
  end if;

  if p_status in ('confirmed','processing','ready') then
    update public.orders set reserved_until = null where id = p_order;
    perform public.order_stock(p_order, 'reserve', 'Order ' || p_status);
  elsif p_status in ('shipped','completed') then
    perform public.order_stock(p_order, 'reserve', 'Order ' || p_status);
    perform public.order_stock(p_order, 'deduct', 'Order ' || p_status);
  elsif p_status = 'cancelled' then
    perform public.order_stock(p_order, 'release', 'Order cancelled');
    if v.status <> 'shipped' then
      perform public.order_stock(p_order, 'restock', 'Order cancelled before it left');
    end if;
  elsif p_status <> 'pending' then
    raise exception 'BAD_STATUS|Choose a valid order status.';
  end if;

  update public.orders set status = p_status,
    expired_at = case when p_status = 'cancelled' then expired_at else null end,
    attention = case when p_status = 'cancelled' and v.payment_status = 'paid'
      then 'Cancelled after payment. Refund the customer, then record the refund here.' else attention end
    where id = p_order;
  perform public.log_order(p_order, 'status', 'Status changed from ' || v.status || ' to ' || p_status || '.'
    || coalesce(' ' || nullif(trim(p_note), ''), ''));
end $$;

create function public.price_order(p_order uuid, p_prices jsonb, p_delivery_fee numeric, p_open_payment boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders; e jsonb; v_price numeric;
begin
  perform public.assert_admin();
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND|That order no longer exists.'; end if;
  if v.payment_status in ('paid','refunded') then
    raise exception 'ALREADY_PAID|This order is already paid, so its prices are locked.';
  end if;
  if v.status = 'cancelled' then raise exception 'ORDER_CLOSED|Reopen this order before pricing it.'; end if;
  if p_delivery_fee is null or p_delivery_fee < 0 then
    raise exception 'BAD_PRICE|Enter a delivery fee of zero or more.';
  end if;
  for e in select * from jsonb_array_elements(p_prices) loop
    v_price := (e ->> 'unit_price')::numeric;
    if v_price is null or v_price <= 0 or v_price > 1000000 then
      raise exception 'BAD_PRICE|Enter a price above zero for every piece.';
    end if;
    update public.order_items set unit_price = round(v_price, 2)
      where id = (e ->> 'item_id')::uuid and order_id = p_order;
  end loop;
  update public.orders set delivery_fee = round(p_delivery_fee, 2),
    total = subtotal + tax_amount + round(p_delivery_fee, 2) where id = p_order;
  perform public.recalculate_order(p_order);
  select * into v from public.orders where id = p_order;
  if p_open_payment and v.needs_pricing then
    raise exception 'BAD_PRICE|Price every piece before opening payment.';
  end if;
  update public.orders set payment_open = p_open_payment where id = p_order;
  perform public.log_order(p_order, 'price', 'Total set to GHS ' || v.total ||
    case when p_open_payment then '. Online payment opened.' else '. Online payment closed.' end);
end $$;

create function public.create_quote(
  p_enquiry uuid, p_title text, p_quantity int, p_unit_price numeric, p_delivery_fee numeric, p_note text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v public.custom_enquiries; v_id uuid;
begin
  perform public.assert_admin();
  select * into v from public.custom_enquiries where id = p_enquiry for update;
  if not found then raise exception 'NOT_FOUND|That enquiry no longer exists.'; end if;
  if coalesce(trim(p_title), '') = '' or p_quantity is null or p_quantity < 1
     or p_unit_price is null or p_unit_price <= 0 or coalesce(p_delivery_fee, 0) < 0 then
    raise exception 'BAD_PRICE|Add a description, a quantity and a price above zero.';
  end if;
  insert into public.orders (order_number, enquiry_id, source, customer_name, phone, email, customer_notes,
    delivery_fee, tax_label, tax_percent, total, payment_open)
  values (public.next_number('LB', 'public.order_number_seq'), v.id, 'quote', v.customer_name, v.phone, v.email,
    nullif(trim(p_note), ''), coalesce(p_delivery_fee, 0), nullif(public.setting('tax', 'label', ''), ''),
    public.setting('tax', 'percent', '0')::numeric, coalesce(p_delivery_fee, 0), true)
  returning id into v_id;
  insert into public.order_items (order_id, product_name, quantity, unit_price)
  values (v_id, trim(p_title), p_quantity, round(p_unit_price, 2));
  perform public.recalculate_order(v_id);
  update public.custom_enquiries set status = 'quoted' where id = v.id;
  perform public.log_order(v_id, 'created', 'Quote made from enquiry ' || v.enquiry_number || '.');
  return v_id;
end $$;

create function public.accept_quote(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  select * into v from public.orders where public_token = p_token and source = 'quote' for update;
  if not found or v.status = 'cancelled' then raise exception 'NOT_FOUND|This quote is no longer open.'; end if;
  if v.quote_accepted_at is not null then return; end if;
  update public.orders set quote_accepted_at = now(), policies_accepted_at = now() where id = v.id;
  update public.custom_enquiries set status = 'accepted' where id = v.enquiry_id;
  perform public.log_order(v.id, 'status', 'Customer accepted the quote of GHS ' || v.total || '.');
end $$;

------------------------------------------------------------------------------
-- Payments
------------------------------------------------------------------------------

create function public.start_payment(p_token uuid, p_email text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.orders; v_ref text; v_email text;
begin
  perform public.expire_stale_reservations();
  select * into v from public.orders where public_token = p_token for update;
  if not found then raise exception 'NOT_FOUND|We could not find that order.'; end if;
  if v.payment_status in ('paid','refunded') then raise exception 'ALREADY_PAID|This order is already paid.'; end if;
  if v.status = 'cancelled' then
    raise exception 'ORDER_CLOSED|This order was cancelled. Please place it again or message us.';
  end if;
  if not v.payment_open or v.needs_pricing or v.total <= 0 then
    raise exception 'NEEDS_QUOTE|This order needs a confirmed price before it can be paid for.';
  end if;
  if v.source = 'quote' and v.quote_accepted_at is null then
    raise exception 'QUOTE_NOT_ACCEPTED|Accept the quote before paying.';
  end if;
  v_email := coalesce(v.email, nullif(lower(trim(p_email)), ''));
  if v_email is null then raise exception 'EMAIL_REQUIRED|Add an email address for your payment receipt.'; end if;

  if v.stock_state in ('none','released') then
    update public.orders set reserved_until = now() + make_interval(mins => public.hold_minutes()) where id = v.id;
    perform public.order_stock(v.id, 'reserve', 'Payment started');
  elsif v.reserved_until is not null then
    update public.orders set reserved_until = greatest(reserved_until, now() + make_interval(mins => public.hold_minutes()))
      where id = v.id;
  end if;

  v_ref := 'LB' || replace(gen_random_uuid()::text, '-', '');
  insert into public.payment_attempts (order_id, provider, reference, amount_ghs) values (v.id, 'paystack', v_ref, v.total);
  update public.orders set payment_status = 'pending', email = v_email where id = v.id;
  perform public.log_order(v.id, 'payment', 'Online payment started for GHS ' || v.total || '.');
  return jsonb_build_object('reference', v_ref, 'amount_pesewas', (v.total * 100)::bigint, 'currency', v.currency,
    'email', v_email, 'order_number', v.order_number, 'token', v.public_token);
end $$;

create function public.mark_order_paid(p_order uuid, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  select * into v from public.orders where id = p_order for update;
  update public.orders set payment_status = 'paid', paid_at = now(), reserved_until = null where id = p_order;
  perform public.log_order(p_order, 'payment', p_message);

  if v.status = 'cancelled' and v.expired_at is null then
    update public.orders set attention = 'Paid after the order was cancelled. Refund it or reopen it.' where id = p_order;
    return;
  end if;
  begin
    perform public.order_stock(p_order, 'reserve', 'Payment received');
  exception when raise_exception then
    update public.orders set status = 'pending', expired_at = null,
      attention = 'Paid after the stock hold ended, and there is no longer enough stock. Contact the customer.'
      where id = p_order;
    return;
  end;
  if v.status in ('pending','cancelled') then
    update public.orders set status = 'confirmed', expired_at = null where id = p_order;
    perform public.log_order(p_order, 'status', 'Status changed from ' || v.status || ' to confirmed.');
  end if;
  if public.setting('stock', 'deduct_on', 'fulfilled') = 'paid' then
    perform public.order_stock(p_order, 'deduct', 'Payment received');
  end if;
end $$;

-- Called only by the server, with the result Paystack gave to a server-side
-- verify call. Safe to call any number of times for one reference.
create function public.settle_payment(
  p_reference text, p_status text, p_amount_pesewas bigint, p_currency text,
  p_provider_id text default null, p_channel text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.payment_attempts; v public.orders; v_result text;
begin
  select * into a from public.payment_attempts where reference = p_reference and provider = 'paystack';
  if not found then return jsonb_build_object('result', 'unknown_reference'); end if;
  select * into v from public.orders where id = a.order_id for update;
  select * into a from public.payment_attempts where id = a.id for update;

  if a.status in ('success','mismatch','refunded') then
    v_result := 'already_settled';
  elsif p_status = 'failed' then
    update public.payment_attempts set status = 'failed', provider_id = p_provider_id, channel = p_channel,
      settled_at = now() where id = a.id;
    if v.payment_status = 'pending' and a.status = 'pending' then
      update public.orders set payment_status = 'failed' where id = v.id;
      perform public.log_order(v.id, 'payment', 'Online payment failed.');
    end if;
    v_result := 'failed';
  elsif p_status is distinct from 'success' then
    v_result := 'not_complete';
  elsif p_amount_pesewas is distinct from (a.amount_ghs * 100)::bigint or p_currency is distinct from a.currency then
    update public.payment_attempts set status = 'mismatch', provider_id = p_provider_id, channel = p_channel,
      settled_at = now(), note = 'Received ' || coalesce(p_currency, '?') || ' ' || coalesce(p_amount_pesewas, 0) / 100.0
      where id = a.id;
    update public.orders set attention = 'A payment arrived for the wrong amount or currency. Check it in Paystack.' where id = v.id;
    perform public.log_order(v.id, 'payment', 'Payment did not match the order and was not accepted.');
    v_result := 'mismatch';
  else
    update public.payment_attempts set status = 'success', provider_id = p_provider_id, channel = p_channel,
      settled_at = now() where id = a.id;
    if v.payment_status in ('paid','refunded') then
      update public.orders set attention = 'This order was paid more than once. Refund the extra payment in Paystack.' where id = v.id;
      perform public.log_order(v.id, 'payment', 'A second payment of GHS ' || a.amount_ghs || ' arrived.');
      v_result := 'duplicate_payment';
    elsif a.amount_ghs <> v.total then
      update public.orders set attention = 'GHS ' || a.amount_ghs || ' was paid, but the total is now GHS ' || v.total || '.' where id = v.id;
      perform public.log_order(v.id, 'payment', 'Payment received for an earlier total. Not marked paid.');
      v_result := 'total_changed';
    else
      perform public.mark_order_paid(v.id, 'Payment of GHS ' || a.amount_ghs || ' verified with Paystack.');
      v_result := 'paid';
    end if;
  end if;
  return jsonb_build_object('result', v_result, 'order_id', v.id, 'token', v.public_token, 'order_number', v.order_number);
end $$;

create function public.record_manual_payment(p_order uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  perform public.assert_admin();
  if length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'REASON_REQUIRED|Say how it was paid, for example the MoMo transaction ID.';
  end if;
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND|That order no longer exists.'; end if;
  if v.payment_status in ('paid','refunded') then raise exception 'ALREADY_PAID|This order is already paid.'; end if;
  if v.needs_pricing or v.total <= 0 then raise exception 'BAD_PRICE|Price every piece before recording a payment.'; end if;
  if v.status = 'cancelled' then raise exception 'ORDER_CLOSED|Reopen this order before recording a payment.'; end if;
  insert into public.payment_attempts (order_id, provider, reference, amount_ghs, status, note, actor, settled_at)
  values (v.id, 'manual', 'MANUAL' || replace(gen_random_uuid()::text, '-', ''), v.total, 'success', trim(p_note), auth.uid(), now());
  perform public.mark_order_paid(v.id, 'Payment of GHS ' || v.total || ' recorded by hand: ' || trim(p_note));
end $$;

create function public.apply_full_refund(p_order uuid, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  select * into v from public.orders where id = p_order for update;
  update public.orders set payment_status = 'refunded', payment_open = false, attention = null where id = p_order;
  perform public.log_order(p_order, 'payment', p_message);
  perform public.order_stock(p_order, 'release', 'Order refunded');
  if v.status not in ('shipped','completed') then
    perform public.order_stock(p_order, 'restock', 'Order refunded before it left');
    if v.status <> 'cancelled' then
      update public.orders set status = 'cancelled' where id = p_order;
      perform public.log_order(p_order, 'status', 'Status changed from ' || v.status || ' to cancelled.');
    end if;
  end if;
end $$;

create function public.record_refund(p_order uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  perform public.assert_admin();
  if length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'REASON_REQUIRED|Say how the refund was made.';
  end if;
  select * into v from public.orders where id = p_order for update;
  if not found or v.payment_status <> 'paid' then raise exception 'NOT_PAID|Only a paid order can be refunded.'; end if;
  update public.payment_attempts set status = 'refunded' where order_id = p_order and status = 'success';
  perform public.apply_full_refund(p_order, 'Refund recorded by hand: ' || trim(p_note));
end $$;

create function public.settle_refund(p_reference text, p_amount_pesewas bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.payment_attempts; v public.orders;
begin
  select * into a from public.payment_attempts where reference = p_reference and provider = 'paystack';
  if not found then return 'unknown_reference'; end if;
  select * into v from public.orders where id = a.order_id for update;
  select * into a from public.payment_attempts where id = a.id for update;
  if a.status = 'refunded' then return 'already_settled'; end if;
  if p_amount_pesewas < (a.amount_ghs * 100)::bigint then
    update public.orders set attention = 'Paystack made a part refund of GHS ' || p_amount_pesewas / 100.0 || '.' where id = v.id;
    perform public.log_order(v.id, 'payment', 'Part refund of GHS ' || p_amount_pesewas / 100.0 || ' made in Paystack.');
    return 'part_refund';
  end if;
  update public.payment_attempts set status = 'refunded' where id = a.id;
  if a.status <> 'success' or exists (select 1 from public.payment_attempts where order_id = v.id and status = 'success') then
    update public.orders set attention = null where id = v.id;
    perform public.log_order(v.id, 'payment', 'Extra payment of GHS ' || a.amount_ghs || ' refunded in Paystack.');
    return 'extra_refunded';
  end if;
  perform public.apply_full_refund(v.id, 'Refund of GHS ' || a.amount_ghs || ' made in Paystack.');
  return 'refunded';
end $$;

-- True when the event still needs handling; false when it was already finished.
create function public.begin_payment_event(p_key text, p_type text, p_reference text, p_summary jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_done timestamptz;
begin
  insert into public.payment_events (event_key, event_type, reference, summary)
  values (p_key, p_type, p_reference, p_summary) on conflict (event_key) do nothing;
  select finished_at into v_done from public.payment_events where event_key = p_key;
  return v_done is null;
end $$;

create function public.finish_payment_event(p_key text, p_result text) returns void
language sql security definer set search_path = '' as $$
  update public.payment_events set result = p_result, finished_at = now() where event_key = p_key and finished_at is null;
$$;

------------------------------------------------------------------------------
-- Enquiries, limits, audit, reports
------------------------------------------------------------------------------

create function public.create_enquiry(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_number text := public.next_number('EQ', 'public.enquiry_number_seq');
begin
  insert into public.custom_enquiries (enquiry_number, customer_name, phone, email, occasion, event_date,
    colours, quantity, budget, description, inspiration_paths)
  values (v_number, trim(p ->> 'name'), trim(p ->> 'phone'), nullif(lower(trim(p ->> 'email')), ''),
    nullif(trim(p ->> 'occasion'), ''), nullif(p ->> 'event_date', '')::date, nullif(trim(p ->> 'colours'), ''),
    nullif(p ->> 'quantity', '')::int, nullif(trim(p ->> 'budget'), ''), trim(p ->> 'description'),
    coalesce(array(select jsonb_array_elements_text(p -> 'inspiration_paths')), '{}'));
  return v_number;
end $$;

create function public.rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '2 days'; end if;
  return v_hits <= p_limit;
end $$;

-- Records who changed what. Customer details are never copied into the log.
create function public.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
        n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
        d jsonb := '{}'::jsonb; k text; j jsonb;
begin
  if auth.uid() is null or not public.is_admin() then return null; end if;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k <> 'updated_at' and (o -> k) is distinct from (n -> k) then
        d := d || jsonb_build_object(k, case
          when tg_table_name in ('orders','custom_enquiries') and k not in ('status','payment_status','total','payment_open','stock_state')
            then '"changed"'::jsonb
          else jsonb_build_object('from', o -> k, 'to', n -> k) end);
      end if;
    end loop;
    if d = '{}'::jsonb then return null; end if;
  end if;
  j := case when tg_op = 'DELETE' then o else n end;
  insert into public.audit_logs (actor, action, entity, entity_id, label, changes)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(j ->> 'id', j ->> 'key'),
    coalesce(j ->> 'order_number', j ->> 'enquiry_number', j ->> 'name', j ->> 'caption', j ->> 'key'), d);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','categories','products','product_images','product_variants','product_costs',
    'delivery_zones','orders','custom_enquiries','gallery_items','testimonials','store_settings'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_change()', t);
  end loop;
end $$;

-- One row per thing that can be counted on a shelf.
create view public.stock_levels with (security_invoker = true) as
  select p.id as product_id, null::uuid as variant_id, p.name as product_name, null::text as variant_name, p.sku,
    p.category_id, c.name as category_name, p.status, p.track_inventory,
    p.on_hand_quantity as on_hand, p.reserved_quantity as reserved, p.on_hand_quantity - p.reserved_quantity as available,
    p.low_stock_threshold, p.low_stock_reviewed_at, k.cost_price_ghs
  from public.products p left join public.categories c on c.id = p.category_id
    left join public.product_costs k on k.product_id = p.id and k.variant_id is null
  where not exists (select 1 from public.product_variants v where v.product_id = p.id)
  union all
  select p.id, v.id, p.name, v.name, coalesce(v.sku, p.sku), p.category_id, c.name,
    case when v.active then p.status else 'archived' end, p.track_inventory,
    v.on_hand_quantity, v.reserved_quantity, v.on_hand_quantity - v.reserved_quantity,
    v.low_stock_threshold, v.low_stock_reviewed_at, k.cost_price_ghs
  from public.product_variants v join public.products p on p.id = v.product_id
    left join public.categories c on c.id = p.category_id
    left join public.product_costs k on k.variant_id = v.id;

create function public.best_sellers(p_days int default 90)
returns table (product_name text, variant_name text, sku text, units bigint, revenue_ghs numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query select i.product_name, i.variant_name, i.sku, sum(i.quantity)::bigint, sum(i.line_total)
    from public.order_items i join public.orders o on o.id = i.order_id
    where o.payment_status = 'paid' and i.product_id is not null and o.paid_at > now() - make_interval(days => p_days)
    group by 1, 2, 3 order by 4 desc, 5 desc;
end $$;

-- Customers are matched on the last nine digits of their phone number.
create view public.customer_directory with (security_invoker = true) as
  select phone_key, (array_agg(customer_name order by created_at desc))[1] as customer_name,
    (array_agg(phone order by created_at desc))[1] as phone,
    (array_agg(email order by created_at desc) filter (where email is not null))[1] as email,
    count(*) filter (where kind = 'order') as orders, count(*) filter (where kind = 'enquiry') as enquiries,
    coalesce(sum(total) filter (where payment_status = 'paid'), 0) as paid_ghs, max(created_at) as last_seen
  from (
    select right(regexp_replace(phone, '\D', '', 'g'), 9) as phone_key, customer_name, phone, email, 'order' as kind,
      total, payment_status, created_at from public.orders
    union all
    select right(regexp_replace(phone, '\D', '', 'g'), 9), customer_name, phone, email, 'enquiry', 0, null, created_at
      from public.custom_enquiries
  ) x group by phone_key;
