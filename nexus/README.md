# NEXUS AI

A private, single-owner personal intelligence platform. NEXUS consolidates
communications, coursework and commitments into one command surface, filters
them for what actually needs attention, and connects to external applications
through explicit, revocable, read-first permissions.

> **Status: three operating modes, live where credentials allow.**
> Authentication, server-side owner enforcement, the RLS schema, text chat,
> browser voice, the agent engine (planning, approvals, cancellation, verified
> writes), the **proactive scheduler**, the **modules hub** and the **NEXUS
> Finance terminal** (live GBP market data, indicators, backtests, paper trading)
> and the **read-only Google connectors** (Gmail, Classroom, Calendar) are
> implemented. 62 unit tests pass and the production build succeeds. Live
> sign-in, persistence, model calls and scheduled runs still need the owner's
> Supabase and provider keys; the UI states that plainly instead of simulating it.
>
> Not built yet: daily mail summaries and deadline-to-task promotion, scheduled
> finance reports, the Productivity and Intelligence modules, and the local
> computer agent.

- Current state and gaps: [`docs/PROGRESS.md`](docs/PROGRESS.md)
- Modes, voice and agent engine: [`docs/VOICE_AND_AGENT.md`](docs/VOICE_AND_AGENT.md)
- Proactive autonomy: [`docs/AUTONOMY.md`](docs/AUTONOMY.md)
- NEXUS Finance: [`docs/FINANCE.md`](docs/FINANCE.md)
- API reference: [`docs/API.md`](docs/API.md)
- Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Implementation plan and stage acceptance criteria: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- Security model and threat notes: [`docs/SECURITY.md`](docs/SECURITY.md)
- Integration scope, Gmail/Classroom constraints, official WhatsApp limits: [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md)

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, Server Actions) |
| Language | TypeScript, `strict` |
| Styling | Tailwind CSS v4 (CSS-first tokens), custom glass design system |
| Database | Supabase PostgreSQL + Row Level Security |
| Auth | Supabase Auth — passwordless magic link only |
| Validation | Zod at every trust boundary |
| Hosting target | Any Node host or Vercel; deployment is Stage 10 |

## Quick start

```bash
npm install
cp .env.example .env.local     # then fill in the values below
npm run check:env              # confirms which stages are configured
npm run dev                    # http://localhost:3000
```

Without Supabase credentials the app starts and shows the login page in a
"configuration required" state instead of crashing. That is intentional: the
build never depends on secrets being present.

### Supabase setup (required for sign-in)

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough).
2. **SQL Editor** → paste and run `supabase/migrations/0001_init.sql`.
3. Add your own address to the allowlist (the migration leaves this commented
   out so no email ships in the repo):

   ```sql
   insert into public.owner_allowlist (email, note)
   values ('you@example.com', 'owner');
   ```

4. **Authentication → Providers → Email**: enable Email. Turn **off**
   "Allow new users to sign up" — NEXUS never creates accounts from the UI, and
   a database trigger rejects any auth user whose email is not allowlisted.
5. **Authentication → URL Configuration**: set Site URL to your deployment URL
   and add these redirect URLs:

   ```
   http://localhost:3000/auth/callback
   http://localhost:3000/auth/confirm
   https://<your-domain>/auth/callback
   https://<your-domain>/auth/confirm
   ```

6. Create the owner account once, from the Supabase dashboard
   (**Authentication → Users → Add user**, same email as the allowlist). The
   `on_auth_user_created` trigger then creates the profile, preferences and
   module rows.
7. Copy **Project URL**, **anon/publishable key** and **service_role key** from
   **Project Settings → API** into `.env.local`.

### Magic-link email template (recommended)

The default Supabase link uses PKCE, which only works in the browser that
requested it. For links opened on a phone, set **Authentication → Email
Templates → Magic Link** to:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard">
  Sign in to NEXUS
</a>
```

Both flows are implemented: `/auth/callback` (PKCE code exchange) and
`/auth/confirm` (token-hash verification, works cross-device).

## Environment variables

See [`.env.example`](.env.example) for the annotated list. Summary:

| Variable | Needed | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Stage 2 | Supabase project URL (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Stage 2 | Publishable key; safe only because RLS is on |
| `OWNER_EMAIL` | Stage 2 | The single authorised identity |
| `SUPABASE_SERVICE_ROLE_KEY` | Stage 4 | Server-only; encrypts/reads connector tokens |
| `TOKEN_ENCRYPTION_KEY` | Stage 4 | 32-byte base64 key (`openssl rand -base64 32`) |
| `AI_*` | Stage 8 | Provider-agnostic runtime model access (Freebuff API) |
| `CRON_SECRET` | Stage 7 | Shared secret for `/api/cron/tick`; unset means schedules refuse to run |
| `SOLANA_RPC_URL` | Stage 10 | Optional dedicated Solana RPC for the read-only wallet view; keyless public nodes serve SOL but often refuse token/history queries |
| `FINANCE_*_BASE_URL/API_KEY/MODEL` | Stage 10 | Three independent analyst slots; each optional |
| `GOOGLE_*` | Stage 4 | Classroom + Calendar OAuth client (Gmail deferred) |

Run `npm run check:env` to see what is ready. Secrets are never printed.

## Scripts

```bash
npm run dev         # development server
npm run build       # production build (type-checks as part of the build)
npm run start       # serve a production build
npm run typecheck   # tsc --noEmit
npm run test        # 62 tests: agent, schedules, indicators, paper trading, backtest, consensus, stock analysis
npm run demo:agent  # run the approval/verification demo with fixture data
npm run check:env   # environment readiness report
```

`npm run demo:agent` needs no credentials: it prints a plan, pauses at a write
step, shows that nothing was written, then approves and verifies the result.

## Who can access it

- Only the email in `OWNER_EMAIL` **and** in `public.owner_allowlist`.
- Every private page and route handler calls a server-side guard
  (`requireOwner` / `authorizeApiRequest`). Redirects in the proxy are
  convenience only, never the security boundary.
- There is no registration route, no public sign-up, no shared invite link.
- Row Level Security is enabled on every table; `integration_tokens` and
  `rate_limits` have RLS enabled with **no** policies, so only the service role
  can touch them.

## What is deliberately not built yet

| Area | Stage | Notes |
| --- | --- | --- |
| Local computer agent + device management UI | 6–9 | Schema ready (`devices`, `device_jobs`); agent service not started |
| Browser automation / local file actions | 7–9 | Requires the local agent and per-action confirmation |
| Google Classroom + Calendar | 4 | Read-only; needs a Google Cloud OAuth client |
| Classification engine + priority inbox | 5 | Non-destructive scoring, validated on fixtures |
| Gmail / Drive / Outlook | 9 | Gmail deferred by owner; read-only scopes |
| Notifications centre UI | 7 | Table and generation exist; full page pending |
| Scheduled finance reports | 10 | Report tables exist; generation not implemented |
| NEXUS Productivity / Intelligence modules | 10+ | Scoped in the modules hub; not started |
| PWA service worker | 10 | Manifest ships; caching deferred so auth responses are never cached |

Live now: `/assistant` (chat, voice), `/agent` (runs, approvals, schedules),
`/modules` and `/modules/finance` (market data, chart, indicators, backtest,
paper portfolio, consensus status). Every unfinished surface is either marked
planned in the navigation or explicitly reports what is missing.

The navigation marks planned surfaces with `S<stage>` instead of linking to
empty pages. No mock emails, fake integrations or invented stats are rendered
anywhere.

WhatsApp is intentionally absent: the official Business Platform cannot read a
personal inbox, and unofficial clients are not acceptable, so the connector was
dropped rather than faked. See [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md).

## Manual verification performed

- `npm run build` passes (compiles, type-checks, prerenders, route table correct).
- `npm run typecheck` passes with `strict`.
- Unauthenticated `/dashboard` and `/integrations` redirect to `/login` (server
  guard), verified with an HTTP request.
- Login page renders with a "configuration required" notice when Supabase env is
  absent — verified in the running dev server.
- **Not verified:** a real magic-link round trip, because no Supabase project
  exists in this environment yet. Nothing about the auth flow is claimed as
  working until that test is run.
