# MASTER PROMPT — Upgrade Luxii Bridals into a premium commerce platform

You are a senior product designer, UX strategist, full-stack Next.js engineer, database architect and application-security engineer. Upgrade the attached original `Luxii Bridals.html` and the accompanying starter project into a production-ready, premium bridal accessories commerce website. Do not merely provide a design mock-up. Implement the application, run checks, fix errors and explain deployment.

## 1. Business and brand context

Brand: Luxii Bridals, a Ghana-based maker of bridal accessories and floral craft.
Instagram: https://www.instagram.com/luxiibridals_gh/
Existing WhatsApp order link: https://wa.link/opgclu
Existing product categories: bridal hand fans, fascinators, hatinators, tiaras and crowns, headbands, bridesmaid sets and floral craft.
Existing brand palette: ivory `#fffaf6`, ink/plum `#2a1020` and `#a3175a`, blush `#fde6ee`, rose `#e0447f`, gold `#b08a3e`, and line `#f0d6de`.
Existing fonts: Cormorant Garamond for display headings and DM Sans for body text.
Existing voice: elegant, warm, handcrafted, feminine, celebratory and premium. Retain the brand name, existing social links, categories and truthful product descriptions. You may refine layout and copy but do not invent the founder's biography, product facts, awards, testimonials, customer counts or business claims.

The existing HTML is a single-page catalogue with SVG illustrations, nine sample catalogue entries, category filters, a localStorage order list, a form that builds a WhatsApp message, a short About section and Instagram/WhatsApp links. It has no database, authentication, real checkout, payment verification or admin dashboard. Preserve useful customer-facing concepts while replacing the demo-only architecture.

## 2. Product vision

Create a hybrid luxury bridal brand platform with three connected experiences:
1. Customer storefront: browse and search products, view product details, choose available options, add to cart, checkout/pay online or place an assisted WhatsApp order.
2. Bespoke service and brand storytelling: submit custom design enquiries, share event details and inspiration, learn about the brand and view approved gallery/customer work.
3. Private administration: staff can manage catalogue, images, categories, prices, inventory, orders, payment status, custom enquiries, gallery, testimonials, homepage content and basic store settings.

The site must be mobile-first, accessible, fast, SEO-conscious and visually premium. Do not use generic dashboard templates or a generic dropshipping aesthetic.

## 3. Visual design direction

Use the existing palette and font pairing. Create an editorial luxury aesthetic with generous whitespace, elegant serif headings, restrained gold accents, refined buttons, beautiful image crops and subtle motion. Keep the blush/plum identity recognisable, but use ivory and soft neutral backgrounds to prevent visual overload. Use real owner-supplied photography when available. If images are not supplied, use clearly labelled placeholders and make it easy for the admin to upload genuine images. Do not pass AI-generated or stock images off as Luxii products or customers.

Required storefront sections:
- Responsive sticky navigation with logo/wordmark, Shop, Custom Designs, Our Story, Gallery, Contact and bag/cart count.
- Hero section with strong brand statement, authentic campaign image slot, primary Shop CTA and secondary custom-order CTA.
- Featured collection and category navigation.
- Product cards with image, product name, category, price or “Price on request”, availability and quick-add action.
- Product detail page with image gallery, description, price, SKU, available colours/variants, quantity, stock status, delivery/lead-time information when entered by admin, and add-to-cart.
- Bespoke/custom order feature with name, phone/email, occasion, event date, colour palette, quantity, budget (optional), description and inspiration image uploads.
- “For the wedding party” section explaining bridal, bridesmaid and guest options.
- Brand story with founder/studio image and editable story content. Keep founder text as a placeholder until approved copy is supplied.
- Gallery containing only admin-approved images and correct customer permissions.
- Customer testimonials only when real and approved; hide the section if none exist.
- FAQ, contact, Instagram and WhatsApp calls to action.
- Footer with contact links, policies, delivery/returns information and social links.

## 4. E-commerce and checkout

Support Ghana cedi (GHS) as the default currency. Admin must be able to set product prices and whether an item is fixed-price or “price on request”. Support product variants/options where relevant (colour, size, finish, custom notes) and quantity selection.

Cart requirements:
- Add, remove and change quantities.
- Persist cart between page visits using a safe client-side approach.
- Show subtotal and any configured delivery fees.
- Never calculate a final charge from client-side values alone.
- Clearly show when an item requires a quote and cannot be paid for immediately.

Checkout requirements:
- Customer name, phone, email, delivery address/region, order notes and consent to relevant policies.
- Validate all fields and show clear errors.
- Create a pending order server-side from database product records. Recalculate prices, stock and totals on the server.
- Do not accept arbitrary prices, totals, payment status or admin roles from browser input.
- Allow a customer to choose online payment or assisted WhatsApp ordering.
- WhatsApp checkout must prepare a readable message with product names, quantities, variant selections, reference number if available and customer details. Open the existing WhatsApp destination. Clearly say that WhatsApp orders are enquiries until the business confirms availability, price and payment instructions.
- For fixed-price orders, implement Paystack checkout using the current official Paystack documentation. Use GHS and supported Ghana payment channels, including Mobile Money where enabled for the merchant account. Initiate transactions on the server, use the public key only in the browser where required, verify the transaction server-side with the secret key, validate amount/currency/reference, and update order payment status only after successful server verification. Implement a signed webhook endpoint with signature verification and idempotency. Never mark an order paid based only on a browser redirect or callback.
- Do not attempt to charge quote-only/custom products before a price is approved. Admin can issue a quote and a secure payment link/checkout flow after customer acceptance.
- Provide order confirmation page and email notification where an email provider is configured. Do not pretend email was sent if no provider is configured.

## 5. Admin dashboard

Create `/admin` with server-protected authentication and role-based access. No public registration must grant admin rights. Use Supabase Auth and a server-verified admin role in the database. Protect every admin page, server action and API endpoint, not only the visual route. Provide sign-in, sign-out and password reset.

Dashboard overview cards: new orders, orders awaiting payment, paid orders, open custom enquiries, low-stock products and recent activity.

Admin modules:
- Products: create/edit/archive products, upload multiple images, set category, description, SKU, GHS price, price-on-request flag, variants, inventory, featured status and active status.
- Categories: create/edit/reorder/hide categories.
- Orders: view details, customer contact, line items, payment reference, fulfilment status, internal notes and status history. Statuses: pending, confirmed, processing, ready, shipped, completed, cancelled. Payment statuses: unpaid, pending, paid, failed, refunded.
- Custom enquiries: review submitted brief and images, update status (new, reviewing, quoted, accepted, declined, completed), record internal notes, create a quote and contact customer.
- Customers: searchable customer list and order history with appropriate privacy restrictions.
- Inventory: build a dedicated inventory workspace, not merely a stock number on the product form. Show total on-hand units, reserved units, available units, low-stock products, out-of-stock products and recent stock movements. Let admins search/filter by product, category, SKU, variant and stock status.
- Inventory operations: allow authorised admins to record stock received, manual increases/decreases, damaged items, returned items, corrections and stocktakes. Require a reason/reference and record the admin, timestamp, quantity before/after and related order where applicable. Keep an immutable inventory movement history; never silently overwrite stock.
- Stock rules: support per-product and per-variant SKU, on-hand quantity, reserved quantity, available quantity and configurable low-stock/reorder threshold. Available = on-hand minus reserved. Prevent negative stock and overselling with atomic server-side database transactions/row locking. Define and document when stock is reserved and when it is deducted/released for pending, paid, cancelled, refunded and completed orders. Make the policy configurable where appropriate.
- Variants: track stock independently for colours, sizes, finishes and other sellable variants. A product with variants must not rely on one ambiguous parent stock number. Show variant-level availability on product pages and prevent customers ordering unavailable variants.
- Alerts and reports: show low-stock/out-of-stock alerts in the admin dashboard; allow the admin to mark alerts reviewed; provide CSV export and reports for stock on hand, stock movement, inventory valuation (only where a cost price has been entered), best-selling products and replenishment needs. Do not invent cost prices or stock quantities.
- Custom orders: distinguish finished-product stock from raw materials. Do not automatically deduct raw materials unless the admin has configured a materials/BOM module and confirmed material quantities. Allow custom-order notes to record materials required and stock allocation separately.
- Gallery: upload, caption, reorder, approve/unpublish; include permission confirmation before customer photos are public.
- Content: edit hero copy, brand story, FAQ, contact details and social links without code changes.
- Settings: business contact, WhatsApp destination, Instagram URL, currency, delivery zones/fees, tax settings if applicable and order notifications.
- Audit log: record sensitive admin actions.

## 6. Recommended architecture

Use the supplied Next.js App Router + TypeScript starter. Continue with React, Tailwind CSS, Supabase (Postgres, Auth, Storage) and Vercel unless there is a compelling documented reason to change. Use server components by default and client components only for interactive UI. Use Zod or equivalent for server-side validation. Use reusable components and a clean folder structure.

Database entities should include profiles, categories, products, product_images or image URLs, product_variants, inventory_movements, orders, order_items, payment_events, custom_enquiries, gallery_items, testimonials, store_settings and audit_logs. Products and variants need SKU, track_inventory, on_hand_quantity, reserved_quantity and low_stock_threshold fields (or an equivalent normalised design). Inventory movements must retain an immutable audit trail with movement type, quantity delta, before/after quantities, reason, actor, timestamp and optional order/variant references. Include timestamps, indexes, constraints, appropriate foreign keys and safe status enums. Add migrations/schema SQL.

Implement Supabase Row Level Security. Public users may read active products/categories and approved gallery content only. Customers may read only their own orders and profile. Anonymous custom enquiry submission should be restricted and rate-limited through a server endpoint; do not expose broad table write access. Admin read/write access must be based on a secure server-checked admin role. Never put service-role or payment secret keys in client bundles. Explain how the first admin is provisioned securely.

## 7. Security, privacy and reliability

- Validate and sanitize all input server-side.
- Enforce authorization for all mutations.
- Rate-limit login, enquiry and checkout endpoints.
- Verify payment webhooks and make handlers idempotent.
- Never trust browser-supplied product price, total, role or payment state.
- Use secure cookies/session handling and avoid leaking personal data in logs.
- Restrict upload file types, sizes and paths; generate safe filenames.
- Add anti-spam protection to public forms.
- Add clear privacy, terms, delivery and returns policy pages, with editable text and no invented legal guarantees.
- Add graceful empty, loading, error and success states.
- Include accessibility: semantic headings, labels, keyboard navigation, visible focus, contrast and reduced-motion support.
- Add metadata, Open Graph, sitemap, robots and structured data only where accurate.

## 8. Content and data integrity

Seed only the nine product examples already present in the supplied original HTML: Pink Floral Fascinator, Feather Fascinator, Hatinator, Lacey Bridal Hand Fan, Ombre Crystal Fan, Tiara and Crown, Beaded Headband, Bridesmaid Set and Floral Craft. Their old descriptions can be used as draft descriptions. All prices must remain unset until the owner confirms them. Mark them as draft/demo or inactive until the owner uploads actual product photos and confirms stock/availability. Do not make up delivery promises, custom lead times, phone numbers, addresses, reviews or founder details.

Retain these original links unless the owner supplies replacements:
- WhatsApp: https://wa.link/opgclu
- Instagram: https://www.instagram.com/luxiibridals_gh/

## 9. Required deliverables

Implement the full project, not just a plan. Provide:
1. Complete source code with clear folder structure.
2. Database schema/migrations and RLS policies.
3. Secure admin authentication and role setup instructions.
4. Fully working responsive storefront and product detail pages.
5. Cart, checkout and WhatsApp ordering.
6. Paystack server integration, verification and webhook handling.
7. Custom-order enquiry workflow and admin management.
8. Admin dashboard modules described above.
9. `.env.example` containing variable names only, never secrets.
10. README with local setup, Supabase setup, first-admin provisioning, Paystack setup, image setup, testing and deployment.
11. Tests for price recalculation, authorization, order creation, payment verification and webhook idempotency.
12. A list of owner-supplied content still required before launch.

## 10. Build process and acceptance criteria

First inspect all supplied files, especially the original `Luxii Bridals.html` and starter project. Then briefly state the implementation plan and proceed to build. Do not stop after writing a plan or asking for details that can be handled with clearly marked placeholders.

Run type checks, lint and production build. Fix all errors. If credentials are unavailable, implement the integration against environment variables, provide clear setup instructions and identify what cannot be live-tested. Never claim a payment or database integration is live unless it has been configured and tested.

Acceptance criteria:
- Looks polished on mobile, tablet and desktop.
- All navigation and CTAs work.
- Catalogue filters and product detail pages work.
- Cart quantities and totals behave correctly.
- Quote-only items cannot accidentally enter online payment checkout.
- WhatsApp message contains the correct selected products and quantities.
- Admin routes and APIs are inaccessible to non-admin users.
- Admin can manage products, variants and stock; view stock movements, low-stock alerts and incoming orders/enquiries; and export inventory reports.
- Payment is marked paid only after verified server-side confirmation.
- No fake testimonials, fake product photos, invented prices or placeholder founder biography are published as facts.
- README enables another developer to run and deploy the project.

Make sensible design and engineering decisions without repeatedly asking the owner to approve minor details. Ask only when a decision requires real business information, such as confirmed product prices, official delivery fees, founder story, or verified contact details. Make those values editable in the admin dashboard.
