# The Launchpad — website + admin

A static marketing site backed by Supabase (Postgres + Auth + Storage). No
custom server — the browser talks to Supabase directly, and Row Level
Security is what actually keeps things safe.

```
/                     Public website (unchanged design, now data-driven)
/admin                Admin login
/admin/dashboard      Admin dashboard (protected)
```

## How it fits together

- **Frontend**: the original plain HTML/CSS/JS site, untouched visually. All
  animations (custom cursor, tilt, parallax, reveal, magnetic buttons, etc.)
  still live in `index.html`'s inline `<script>` and are now exposed via
  `window.LaunchpadUI` so newly-rendered cards get the same treatment.
- **Data**: `assets/js/site-data.js` fetches published portfolio/services/
  testimonials from Supabase and swaps them into the existing grids. If
  Supabase isn't configured yet (or a table is empty), the static content
  that's already in `index.html` stays put — the site never looks broken.
- **Contact form**: `assets/js/contact-form.js` inserts straight into the
  `contact_enquiries` table (public insert-only, see RLS below).
- **Admin**: `admin/index.html` (login) and `admin/dashboard/index.html`
  (dashboard) are plain HTML/CSS/JS too, styled with `assets/css/admin.css`
  to match the brand. All CRUD goes through the Supabase JS client.

No Node server, no API routes, no build step. Any static host works.

## 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run
   it. This creates every table, RLS policy, the `is_admin()` helper, and the
   `media` storage bucket.
3. Go to **Authentication → Users → Add user** and create your first admin
   login (email + password). Supabase Auth handles the password — nothing in
   this app ever sees or stores it.
4. Back in the SQL Editor, authorize that user as an admin:
   ```sql
   insert into public.admin_users (id, email)
   select id, email from auth.users where email = 'you@example.com';
   ```
   Authentication and authorization are deliberately separate: creating a
   Supabase Auth user lets someone log in; only a row in `admin_users` lets
   them into `/admin/dashboard`. There's no public sign-up page — you add
   admins yourself via this SQL, or by inviting teammates the same way.

## 2. Configure the frontend

Edit `assets/js/config.js`:

```js
window.__ENV__ = {
  SUPABASE_URL: "https://your-project-ref.supabase.co",
  SUPABASE_ANON_KEY: "your-public-anon-key"
};
```

Both values are on **Project Settings → API**. See the comment at the top of
that file (and `.env.example`) for why the anon key is safe to ship to the
browser — RLS is the actual security boundary, not keeping this key secret.

## 3. Run it locally

Any static file server works, e.g.:

```bash
python3 -m http.server 8080
# or: npx serve .
```

Then visit `http://localhost:8080/`, `/admin/`, and `/admin/dashboard/`.

## 4. Deploy

Upload the whole folder to any static host (Netlify, Vercel, Cloudflare
Pages, S3+CloudFront, nginx, etc). The only requirement is that directory
URLs resolve to their `index.html`:

- `/admin` → `admin/index.html`
- `/admin/dashboard` → `admin/dashboard/index.html`

Netlify, Vercel, and Cloudflare Pages do this automatically. For nginx, make
sure `try_files $uri $uri/ /index.html` (or per-directory index) is enabled.

## Security model

- **Authentication** is entirely Supabase Auth (email + password). This app
  never implements its own login/password logic and never stores a password
  anywhere in the database.
- **Authorization** is the `admin_users` table: being logged in isn't enough
  to reach the dashboard, a matching row in `admin_users` is required too.
  That table has no client-facing policies at all (nothing to slip through),
  and is only ever written via the SQL editor / service role.
- **Row Level Security** is enabled on every table:
  - `portfolio_projects`, `services`, `testimonials`: public can `select`
    published rows only; only admins can insert/update/delete, or read drafts.
  - `contact_enquiries`: public can `insert` only — never `select`, so no
    visitor can read anyone else's submission. Only admins can read/update/
    delete.
  - `site_settings`: public read (needed to render contact details on the
    site), admin-only write.
  - `admin_users`: fully locked down to clients; managed out-of-band.
- **Storage**: a single `media` bucket, public read (so images render on the
  site), admin-only write. Files, not binary blobs in Postgres — the DB only
  stores the resulting path/URL.
- **Input validation**: `check` constraints on every table (length limits,
  URL/email shape) as a server-side backstop, plus client-side validation in
  the contact form and admin forms. A honeypot field on the contact form
  filters out the most naive bots.
- **No service-role key in the browser, anywhere.** The whole app — public
  site and admin dashboard — runs on the anon key + RLS + an authenticated
  session. See `.env.example` for where the service-role key would go if you
  ever write your own offline scripts, and why it isn't needed here.

## Adding more admins

Repeat step 1.3–1.4 above for each new administrator: create their Supabase
Auth user, then insert a row for them into `admin_users`. There's
intentionally no self-service "sign up as admin" flow.

## Notes on the icon picker

Service icons are chosen from a fixed set (`assets/js/icons.js`) rather than
accepting arbitrary SVG/HTML from the dashboard — this keeps a compromised or
careless admin session from being able to inject scripts into the public
site via the services table.
# launchpad
# launchpad
