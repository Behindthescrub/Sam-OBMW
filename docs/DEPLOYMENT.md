# Deployment Runbook

0 costs, three deploy targets: Supabase (done), Vercel (web), EAS (mobile).

## 0) Already done in this build

- [x] `0001_init.sql` + `0002_seed.sql` applied to the live project
      `ygqnfwcobvemfiwgftia` (us-west-2). Demo accounts seeded.
- [x] RBAC verified end-to-end (owner bills & gets blocked when suspended,
      user sees only own khata, admin RPCs work, audit rows written).

## 1) Get your API keys

Supabase dashboard → **Project Settings → API**:
- `Project URL` → `https://ygqnfwcobvemfiwgftia.supabase.co`
- `anon public` key → used by BOTH apps. (Keep `service_role` secret!)

## 2) Web console → Vercel

```bash
# from the repo root (the web console IS the root — no Root Directory setting needed)
npm i -g vercel
vercel            # first deploy (link project)
vercel --prod
```

Set env vars in Vercel → Project → Settings → Environment Variables:

```
NEXT_PUBLIC_SUPABASE_URL  = https://ygqnfwcobvemfiwgftia.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJ... (anon public)
```

The web console is at the **repo root**, so you can import with all defaults:

1. vercel.com → **Add New… → Project** → import the `Sam-OBMW` GitHub repo.
2. Framework Preset: **Next.js** (auto-detected) — leave Root Directory, Build
   Command and Output Directory untouched.
3. Add the two environment variables above (either during import or in
   Project → Settings → Environment Variables), then **Deploy**.
4. Login at `https://your-app.vercel.app` with the superadmin account;
   USER/OWNER logins are refused by design.

**If your existing project 404s** (`hisabkhitab.vercel.app`): that import
predates the restructure — the old repo root had no `package.json`, so Vercel
built nothing. Fix: Vercel project → **Settings → General → Root Directory** →
set it to the repo root (clear the field), then **Deployments → latest → … →
Redeploy** — or delete the project and re-import it fresh.

## 3) Mobile → EAS Build + OTA

```bash
npm i -g eas-cli
eas login                       # your Expo account
cd apps/mobile

# one-time: create the EAS project; put the printed ID into app.json
eas init

# put the real anon key into app.json → extra.supabaseAnonKey
```

**First APK (internal testing):**

```bash
eas build --profile preview --platform android
```

**Day-to-day OTA updates (JS/UI changes only — no store visit):**

```bash
# bump nothing; just ship
eas update --branch preview      # for QA builds
eas update --branch production   # for store builds
```

Apps on `ON_LOAD` pick the update next time they're opened.

**Native update (new native modules / versionCode):**

1. Bump `app.json` → `version` (and let `autoIncrement` raise versionCode).
2. `eas build --profile production --platform android` → upload to Play Store.
3. In the web console → **App Config**, set `min_required_version` to the new
   version so older apps show the blocking "Update Required" modal.

## 4) Rotate the demo passwords (do this today)

```sql
-- Supabase SQL editor: change all three seeded passwords
update auth.users set encrypted_password = crypt('YOUR_NEW_ADMIN_PW', gen_salt('bf',10))
 where email = 'admin@samobmw.app';
update auth.users set encrypted_password = crypt('YOUR_NEW_OWNER_PW', gen_salt('bf',10))
 where email = 'owner@samobmw.app';
update auth.users set encrypted_password = crypt('YOUR_NEW_USER_PW', gen_salt('bf',10))
 where email = 'user@samobmw.app';
```

Also rotate the GitHub token you used for this setup (GitHub → Settings →
Developer settings → Personal access tokens → delete/regenerate).

## 5) Operational notes

- **Supabase free tier pauses** projects after ~1 week of inactivity. Daily
  shop usage keeps it alive; if paused, dashboard → Restore (data is kept).
- **Auth emails**: Supabase sends signup-confirmation emails from a built-in
  sender (rate-limited). For production set a custom SMTP in
  Auth → Settings (Brevo/Resend free tiers work).
- **Backups**: dashboard → Database → Backups (free tier: 7-day window for
  paid plans; free tier has no PITR — export JSON weekly from the console or
  `pg_dump` via the pooler).
- **RLS safety net**: any new table added later must `enable row level security`
  on day one — default deny is the entire security model.
