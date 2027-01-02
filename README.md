# Luxii Bridals

Online shop, custom design enquiries and staff dashboard for Luxii Bridals. Built with Next.js, Supabase (database, sign-in, photo storage) and Paystack.

- **Shop:** home, search and categories, product pages with options, bag, checkout, WhatsApp ordering, custom design form, story, gallery, questions, contact, policies, customer accounts.
- **Admin (`/admin`):** overview, orders, custom enquiries and quotes, customers, products, categories, inventory with history and reports, page content, gallery, testimonials, settings, change log.

What the owner still has to supply is in [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).

## See it on your computer (no accounts needed)

1. Install [Node.js](https://nodejs.org) 20.9 or newer.
2. In this folder run `npm ci`, then `npm run dev`.
3. Open <http://localhost:3000>.

With no database connected the site shows the nine sample pieces, a "Preview" bar, and WhatsApp ordering only. The admin needs step 1 below.

## Go live

Do these in order. Use test keys until the last step.

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com). Choose the region closest to Ghana and keep the database password safe.
2. Open **SQL Editor**, paste all of `supabase/setup.sql`, and run it once. It creates everything and adds the nine sample products as hidden drafts with no prices. If anything fails, nothing is changed.
3. Open **Authentication > URL Configuration**. Set **Site URL** to your site's address, and add `https://YOUR-SITE/auth/confirm**` under **Redirect URLs** (add `http://localhost:3000/auth/confirm**` for your computer).
4. Keep **Confirm email** switched on. Supabase's built-in email is only for trying things out, so connect your own email sender under **Authentication > SMTP** before opening.
5. Copy `.env.example` to `.env.local` and fill in the Supabase lines from **Project Settings > API Keys**.

The secret (service role) key can read and change everything. It belongs only in `.env.local` and your host's settings. Never put it in chat, email or code.

### 2. Make the first admin

Nobody can become an admin through the website. Only someone with access to the Supabase project can do this.

1. Create an ordinary account at `/signup` and confirm the email.
2. In Supabase's SQL Editor run this with your own email:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

3. Sign in again. You land on `/admin`.

To remove an admin, run the same with `role = 'customer'`. It takes effect at once.

### 3. Hosting (Vercel)

1. Put this folder in a private GitHub repository and import it at [vercel.com](https://vercel.com). Check that the plan you choose allows a business site.
2. Add the variables from `.env.example` under **Settings > Environment Variables**. Set `NEXT_PUBLIC_SITE_URL` to the final address with no slash at the end.
3. Deploy. After changing any variable, deploy again.

On another host, make sure its proxy sets `x-real-ip` to the visitor's address. The limits on repeated tries depend on it.

### 4. Paystack

1. Open a Paystack account for a Ghana business, and switch on the ways to pay you want, such as Mobile Money.
2. Put the **test** secret key in `PAYSTACK_SECRET_KEY`.
3. In Paystack's webhook settings, set the webhook address to `https://YOUR-SITE/api/paystack/webhook`. If Paystack shows a signing secret (starting `whsec_`), put it in `PAYSTACK_WEBHOOK_SECRET`. Without it the site checks Paystack's older signature.
4. Place a test order for each case: paid, failed, and closed halfway. Refund one in Paystack and check that the order changes by itself.
5. Only then switch to live keys. Live and test keys have separate webhook settings. Make one small real payment and refund it.

No Paystack key is ever sent to the browser, so no public key is needed. Customers pay on Paystack's own page.

### 5. Email (optional)

Create a [Resend](https://resend.com) account, verify your domain, and set `RESEND_API_KEY` and `EMAIL_FROM` (for example `Luxii Bridals <orders@your-domain>`). Then choose where new order alerts go in **Admin > Settings**. Without this, no email is sent and the site never says one was.

### 6. AI stock summary (optional)

**Admin > Inventory** always shows a written summary and what to make next. To have it written by AI, and to ask it questions:

1. Create an account at [platform.claude.com](https://platform.claude.com), add a little credit, and make an API key. This is separate from a Claude chat subscription.
2. In Vercel open **Settings > Environment Variables**, add `ANTHROPIC_API_KEY`, and redeploy. Never put the key in a file or a message.

A new summary is written at most once a day by itself, when someone opens the page, and whenever **Write a new summary** is pressed. There is a limit of 40 AI answers a day for each admin. Only product names, prices, costs and stock numbers are sent. Customer details, orders and staff notes are not. The model is `claude-haiku-5-5`; set `ANTHROPIC_MODEL` to use another.

### 7. Products and photos

In **Admin > Products** open a draft, add your own photos, set a price or leave "Price on request" ticked, record its stock, and change its status to Published. Photos are shrunk in the browser and lose their location data before upload.

## How orders and stock behave

`Available = on hand - reserved`. A product with options is stocked per option.

| When | Stock |
|---|---|
| Checkout for online payment starts | Reserved for 60 minutes |
| Not paid in time | Released, and the order is cancelled |
| WhatsApp order sent | Nothing, until staff confirm it |
| Paid, or confirmed by staff | Stays reserved with no time limit |
| Shipped or completed | Taken off "on hand" |
| Cancelled or refunded before leaving | Released, or put back |
| Shipped, then returned | Record a customer return in Inventory |

In **Settings** you can change the hold time, reserve WhatsApp orders for 24 hours, or take stock off when an order is paid.

An online order becomes paid only after the server asks Paystack and the amount and currency match. Staff can also record a payment made outside the site, such as cash or a direct MoMo transfer. That is labelled "Recorded by hand" with a note and the staff member's name. Late, double and wrong-amount payments are flagged on the overview for a person to sort out.

Unpaid holds are released whenever someone checks out or a staff member opens the overview. To release them on time during quiet hours too, switch on the `pg_cron` extension in Supabase and run:

```sql
select cron.schedule('luxii-release-holds', '*/10 * * * *', 'select public.expire_stale_reservations()');
```

## For developers

```
app/(shop)        shop pages and their server actions
app/(account)     sign-in, sign-up, password reset, order list
app/admin         staff dashboard; every page and action calls requireAdmin()
app/api/paystack  payment webhook
components        interface pieces
lib               settings, payments, email, validation, database clients
supabase          migrations, and setup.sql made from them
tests             run against an in-memory Postgres with the real migrations
proxy.ts          keeps sign-ins fresh (not the security check)
```

| Command | What it does |
|---|---|
| `npm run check` | Types, lint, tests and production build |
| `npm test` | Tests only |
| `npm run db:bundle` | Rebuilds `supabase/setup.sql` after editing migrations |

After launch, never edit a migration that has been run. Add a new numbered file and run just that one.

**Security model**

- Money and stock rules live in Postgres functions. `create_order()` looks up every price itself and ignores any price in the request.
- Row-level security is on for every table. Shoppers read published items only, customers read their own orders, and admin rights are read from `profiles.role` on each request.
- Even an admin cannot write stock numbers or payment status directly. Those columns are not granted, so changes go through functions that record history. Stock history and the change log cannot be edited or deleted.
- Webhooks are signature-checked, re-verified with Paystack and safe to repeat.
- Uploads are checked by content, limited to 4 MB and given random names. Enquiry pictures are private and open through ten-minute links.
- Sign-in, sign-up, password reset, checkout, payment and enquiry forms are rate limited.
- Order pages are opened by a long random link. Anyone with the link can see the order.

**Back up the database.** Check what your Supabase plan includes, and test restoring one before you rely on it.
