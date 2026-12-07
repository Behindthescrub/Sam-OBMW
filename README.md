# Hisab Khitab — Sam-OBMW

**Udhaar (shop credit) platform with three roles on one backend.**

*Hisab Khitab* — logo (navy `#022d62` + orange `#fc8c08`), wordmark and tagline are in `apps/mobile/assets/` and `public/` (repo root); the mark is used as the app icon, splash, favicon and as a subtle watermark behind khata/bill screens and console tables.

| Role | Where they log in | What they do |
|---|---|---|
| 👤 **USER** (customer) | Mobile app (Expo) | See live itemized khata, dues, UPI pay, join shop by phone |
| 🏪 **OWNER** (shopkeeper) | Mobile app (Expo) | Khata list, billing (−1+ steppers → Summary → Confirm), payments, inventory + low-stock alerts, WhatsApp reminders with filters, reports |
| 🛡️ **SUPERADMIN** (you) | Web console (Next.js on Vercel) | Approve/suspend shops, block/unblock users, browse all bills, force-update & maintenance switches, audit log |

## Repo layout

```
sam-obmw/
├── apps/
│   ├── mobile/          # Expo (React Native) app — USER + OWNER
│   └── web/             # Next.js App Router — SUPERADMIN console
├── supabase/
│   └── migrations/      # 0001_init.sql (schema+RLS+RPCs), 0002_seed.sql (demo data)
└── docs/
    ├── ARCHITECTURE.md  # how the pieces fit + security model
    └── DEPLOYMENT.md    # Supabase → Vercel → EAS Build/Update runbook
```

## Quick start (local)

```bash
# 1) Database: run both files in Supabase SQL editor (or via CLI)
#    supabase/migrations/0001_init.sql
#    supabase/migrations/0002_seed.sql

# 2) Web console
cd .            # the web console now lives at the repo root
cp .env.example .env.local         # fill in your anon key
npm install && npm run dev         # http://localhost:3000

# 3) Mobile app
cd apps/mobile
# paste the same URL + anon key into app.json → extra
npm install && npx expo start
```

**Seeded demo accounts** (change them!):

| Role | Email | Password |
|---|---|---|
| SUPERADMIN | admin@samobmw.app | SuperAdmin#2026 |
| OWNER | owner@samobmw.app | Owner#2026 |
| USER | user@samobmw.app | User#2026 |

## Core behaviors (per spec)

- **One mobile app, two roles.** After login the app reads `profiles.role`:
  `USER` → customer tabs · `OWNER` → owner tabs · `SUPERADMIN` → alert *"use the web portal"* + auto sign-out.
- **Web console is superadmin-only.** Middleware + server-side role check deny USER/OWNER with a `/denied` page.
- **OTA updates.** `expo-updates` with `checkAutomatically: ON_LOAD` silently pulls new JS on every app open; EAS channels `preview` / `production`.
- **Force update.** `app_config.min_required_version` (editable in the console) shows a blocking modal linking to the Play Store when a native update is required. Also a maintenance-mode kill switch.
- **Security.** Postgres Row-Level Security is the single enforcement point — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Deployment

Full runbook: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
