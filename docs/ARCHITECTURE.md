# Architecture

Product name: **Hisab Khitab** (repo `Sam-OBMW`). Layout: the **web console is the repo root** (import into Vercel with no settings), and the Expo app lives at `apps/mobile/`. Brand assets: `apps/mobile/assets/` (icon, adaptive icon, splash, watermark, wordmark, tagline) and `public/` (favicons, logo, wordmark, tagline).

## System overview

```
┌────────────────────────┐        ┌────────────────────────┐
│  Mobile app (Expo)     │        │  Web console (Next.js) │
│  USER + OWNER          │        │  SUPERADMIN only       │
│  apps/mobile           │        │  repo root (Vercel)    │
└───────────┬────────────┘        └───────────┬────────────┘
            │  supabase-js (anon key)         │  @supabase/ssr (anon key)
            │                                 │
            ▼                                 ▼
┌──────────────────────────────────────────────────────────┐
│ Supabase                                                 │
│  • Auth (GoTrue): email+password, JWT sessions           │
│  • PostgREST: tables + RPC functions                     │
│  • Postgres: data + ROW LEVEL SECURITY = the RBAC brain  │
└──────────────────────────────────────────────────────────┘
```

Both clients use the **same anon key**. The server decides what each request may
see based on the caller's JWT (`auth.uid()`) and their `profiles.role`. Nothing
about authorization lives only in client code — tampering with the app cannot
escalate privileges.

## Data model

```
auth.users ─1:1─ profiles (role: USER|OWNER|SUPERADMIN, shop_id, is_blocked)
                    │ (OWNER)
                    └─1:1─ shops (status: PENDING|ACTIVE|SUSPENDED)
                              │
        ┌─────────────────────┼──────────────────────┐
     customers            products              invites
        │  (user_id nullable → walk-in until they join)
   ┌────┴─────┐
 bills     payments        (insert ONLY via RPCs)

 app_config  (mobile force-update + platform flags — world readable, superadmin writable)
 audit_logs  (append-only, written by RPCs, superadmin readable)
```

Key decisions:

- **`customers` is the join between an app account and a shop's khata.** The
  owner creates it with a name+phone (walk-in friendly, `user_id NULL`). When
  that person installs the app and calls `join_shop_by_phone`, the row links to
  their auth user.
- **`bills.items` is JSONB** — a bill is an immutable snapshot of names/prices,
  so product edits never rewrite history.
- **Partial unique index** `(shop_id, phone) WHERE phone <> ''` — one khata per
  phone per shop, but multiple anonymous walk-ins allowed.

## The three-role RBAC (defense in depth)

Enforcement happens at **four** layers:

1. **RLS policies** (per table, default-deny) — the real gate.
   `my_role()`, `my_shop_id()`, `is_superadmin()` are `SECURITY DEFINER`
   helpers so policies never recurse.
2. **Guard triggers** — `profiles.role/shop_id/is_blocked` and `shops.status`
   can only be changed by superadmin; owners editing their own profile cannot
   touch them.
3. **RPC-only mutations** — `bills`/`payments` INSERT is revoked from the
   `authenticated` role entirely; they are created by `create_bill()` /
   `record_payment()` which verify ownership, check shop is ACTIVE, decrement
   stock atomically and write the audit row. `audit_logs` is likewise
   RPC-write-only.
4. **Client gates** (UX, not security) — mobile role router, web middleware +
   server component role checks.

### Role matrix

| Table | USER | OWNER (own shop) | SUPERADMIN |
|---|---|---|---|
| profiles | own row (no role fields) | own row (no role fields) | all |
| shops | active shops where customer | own (not status) | all + status via RPC |
| customers | rows linked to self | own shop CRUD | read |
| products | active products of own shops | CRUD | CRUD |
| bills | own (read) | own shop, void, **insert via RPC** | read, delete |
| payments | own (read) | own shop, **insert via RPC** | read, delete |
| app_config | read | read | read + update |
| audit_logs | — | — | read (via RPC too) |

### Session identity

Mobile: `supabase-js` with AsyncStorage session persistence.
Web: cookie sessions via `@supabase/ssr`; middleware refreshes tokens and
checks role on every request; pages re-check server-side (layout guard) so a
stale cookie can't render protected HTML.

## OTA update flow (expo-updates)

- `app.json → updates.checkAutomatically: "ON_LOAD"` — on every cold start the
  app fetches the newest JS bundle for its EAS channel and applies it silently.
- `AuthContext` additionally runs `checkForUpdateAsync → fetchUpdateAsync` on
  mount; failures are swallowed (offline-first UX).
- `runtimeVersion.policy: "appVersion"` — JS updates only ship while
  `app.json.version` matches, so a native change automatically starts a fresh
  update lineage.
- **Blocking path:** `app_config.mobile.min_required_version` (console-editable).
  On boot the app compares its version; below the minimum → full-screen
  "Update Required" modal → Play Store link. Same screen doubles as
  maintenance-mode kill switch.

## Superadmin console pages

| Route | Purpose |
|---|---|
| `/shops` | KPIs (shops, udhaar, outstanding) + approve/suspend per shop (RPC, audited) |
| `/users` | all profiles; block/unblock; promote USER↔OWNER (RPC, audited) |
| `/bills` | paginated platform-wide bill explorer with items |
| `/config` | editors for `app_config` rows (force-update, maintenance, announcement, signup toggle) |
| `/audit` | paginated append-only audit trail of every privileged mutation |

## What is deliberately NOT in v1

Multi-shop per owner (schema ready: drop the `unique(owner_id)`), push
notifications (needs FCM + expo-notifications server), OTP phone auth
(needs Twilio/MSG91 + Supabase phone provider), per-owner plan billing.
