# Elite Break

Premium snooker club booking and management system built with Next.js, React, TypeScript, Tailwind CSS, and Supabase Postgres.

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and configure the Supabase URL, server-only secret key, owner email, Auth.js secret, and SMTP settings. Never use a publishable key as `SUPABASE_SERVICE_ROLE_KEY`.
3. Run `supabase/schema.sql` in the Supabase SQL Editor, then run `supabase/migrations/20261225000000_admin_auth.sql`.
4. Start the app: `npm run dev`
5. Open `/login` and choose **Send owner setup link**. The link is sent only to `OWNER_EMAIL`; set the first owner password through that one-time link.
6. Sign in as owner, then invite staff from `/admin/staff`. Invited staff set their own passwords.
7. Use the Seed Tables button in `/admin/tables` if the database has no tables.

Set `OWNER_EMAIL` to the designated owner email (configured locally for this project). Configure SMTP before requesting the one-time owner setup email or sending staff invitations. `AUTH_SECRET` must be a long, random value. Local `.env.local` files are git-ignored.

## Routes

- `/` - Customer website
- `/booking` - Booking workflow
- `/pricing` - Pricing
- `/contact` - Contact
- `/account` - My bookings, without a login: found by booking reference and email, and remembered on the device
- `/login` - Owner/staff sign-in and first owner setup link
- `/accept-invitation` - One-time account activation for staff
- `/admin/dashboard` - Operations dashboard
- `/admin/tables` - Table management
- `/admin/bookings` - Booking management
- `/admin/sessions` - Live session timer and billing; stopping a table opens its invoice to print
- `/admin/staff` - Owner-only staff and invitation management

## Rate and contact details

- The owner sets the table rate and opening hours in `/admin/settings`. They are stored in the `settings` table, and every page and the booking API read them from there. `src/lib/club-settings.ts` holds the defaults used until they are first saved. The server copies it to `tables.hourly_rate` before pricing a booking or session, so do not edit that column by hand. Saved bookings keep the price they were made at.
- Contact details are set in `src/lib/club.ts`, including a TODO for the club's Google Maps pin.

## Database

The server uses the Supabase service-role key only in server-side code; do not expose it through a `NEXT_PUBLIC_` variable or commit it. Admin pages and management APIs verify the Auth.js session and read the user's current role from the database on every request. Row-level security blocks direct access to protected tables, while public table reads and customer booking submission remain available. Admin cancellation and invitation operations run through database functions that also check the caller's current role. All booking payments remain cash-only and are collected over the counter; no online payment provider is used.

The public booking flow intentionally does not require customer login. `GET /api/bookings` and all administrative mutations require staff or owner access; the public `POST /api/bookings` only creates a customer booking and cannot read or manage admin data. Staff can use the dashboard, bookings, and read-only tables. Sessions, staff administration, and other management sections are owner-only.

Existing MongoDB data is not copied automatically. Export and migrate it separately before switching production traffic if you need to retain those records.
