# Pathshala — Project State (May 15, 2026)

## What's Done

### Core Features (All wired to Supabase)
1. **Auth** — Login, Signup, email confirmation callback, session management via proxy.ts
2. **Onboarding** — 3-step flow: exam type → date/target/daily hours → subjects. Creates goals, subjects, notification_prefs rows
3. **Dashboard** — Hero bar, today's study stats, streak, last test score, week chart, drift alerts, quick actions
4. **Daily Log** — Subject steppers, problems count, mood picker, sleep slider, notes section. Creates/updates daily_logs + log_entries
5. **Settings** — Profile editing, goals/subjects CRUD, notification toggles, guardian invite flow, appearance/data sections
6. **Analytics** — Range pills (week/month/all), bar chart, donut chart, radar chart, sleep/performance correlation, consistency score, test trend sparkline
7. **Tests** — Test list with stats, take-test flow (hardcoded questions), results view with Q-by-Q review
8. **Doubts** — Post doubts, mark solved, relative timestamps, answer counts
9. **Community** — Doubts tab (real data), Leaderboard + Challenges tabs (mock)
10. **Guardian** — Status banner, week cards, log feed, subject health, auto-generated tips

### Notifications
- `src/lib/email.ts` — Resend email utility (API key in .env.local)
- `/api/cron/daily-reminder` — Runs daily at 4PM UTC, emails users who haven't logged
- `/api/cron/drift-alert` — Runs Mondays at 3AM UTC, detects drift (missed days, below-target hours), emails student + guardian

### Infrastructure
- `vercel.json` — Cron job schedules
- `src/lib/supabase/proxy.ts` — Auth guard + onboarding redirect
- `src/app/auth/callback/route.ts` — Email confirmation handler

## Bug Fixes Applied Today
1. **Infinite re-fetch loops** — `createClient()` was in component body and added to useEffect deps. Moved inside useEffect/handlers, removed from deps. Files: `use-auth.ts`, `log/page.tsx`, `dashboard/page.tsx`, `guardian/page.tsx`
2. **PGRST116 errors** — `.single()` throws when no row exists. Changed to `.maybeSingle()` in `proxy.ts` and `guardian/page.tsx`
3. **Race conditions** — Added `cancelled` flag to async useEffects to prevent state updates after unmount. Files: `log/page.tsx`, `dashboard/page.tsx`, `guardian/page.tsx`
4. **Cron auth** — Changed cron routes from `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `SUPABASE_SERVICE_ROLE_KEY` (admin API needs service role)

## Database Schema (12 tables, 2 views)
**Tables**: profiles, goals, subjects, daily_logs, log_entries, tests, test_questions, error_log, guardian_links, doubts, doubt_answers, notification_prefs
**Views**: user_streaks, weekly_stats

## What's Remaining

### Must-Do Before Launch
- [ ] Add `SUPABASE_SERVICE_ROLE_KEY` to Vercel environment variables
- [ ] Add `CRON_SECRET` to Vercel environment variables
- [ ] Update Resend FROM address when custom domain is verified (currently `onboarding@resend.dev`)
- [ ] Test full flow end-to-end: signup → onboarding → log → dashboard

### Nice-to-Have (Phase 2)
- [ ] Data export (CSV/PDF download)
- [ ] Dark mode theming
- [ ] Leaderboard (needs materialized view or table)
- [ ] Challenges system (needs table + logic)
- [ ] Image uploads (avatars, doubt photos, rough work scans)
- [ ] AI Insights in analytics (currently mock)
- [ ] Milestone tracking in analytics (currently mock)
- [ ] Real test question banks (currently hardcoded)

## File Tree (Key Files)
```
src/
├── app/
│   ├── (auth)/login/page.tsx, signup/page.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/page.tsx
│   │   ├── log/page.tsx
│   │   ├── analytics/page.tsx
│   │   ├── tests/page.tsx
│   │   ├── doubts/page.tsx
│   │   ├── community/page.tsx
│   │   ├── settings/page.tsx
│   │   └── layout.tsx (sidebar)
│   ├── (guardian)/guardian/page.tsx, layout.tsx
│   ├── (onboarding)/onboarding/page.tsx
│   ├── auth/callback/route.ts
│   └── api/cron/daily-reminder/route.ts, drift-alert/route.ts
├── components/
│   ├── layout/sidebar.tsx
│   └── ui/progress-ring.tsx
├── hooks/use-auth.ts, use-counter.ts
├── lib/
│   ├── supabase/client.ts, server.ts, proxy.ts
│   ├── email.ts
│   └── constants.ts
└── types/database.ts
```
