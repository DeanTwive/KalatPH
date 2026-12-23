# KalatPH 3-Way Pre-Merge Quality Gate Checklist

> **Folder:** `devops/testing/` | **Baseline:** `v2.0.2` | **Owners:** `kalatph-ui-auditor`, `kalatph-bug-hunter`, `kalatph-security-trust`

Every non-trivial feature PR must pass all three specialist gates before release sign-off.

---

## Gate 1 — UI/UX & Accessibility (`kalatph-ui-auditor`)
- [x] Elevated Dark-Mode semantic tokens only (no harsh `#000000` background slabs, no raw hex in components)
- [x] WCAG 2.1 AA contrast verified (`≥ 4.5:1` body/buttons: `--accent-primary: #e11d48`, `--accent-text: #fb7185`, `--semantic-danger: #dc2626`, `--semantic-danger-text: #f87171`)
- [x] `48×48px` minimum mobile hit targets + `pb-[env(safe-area-inset-bottom)]` bottom nav safe-area
- [x] Zero-hydration-flash Stealth Mode (`<head>` script + `.stealth-hide`/`.stealth-only` + `hydratedRef`) & tap-to-peek only (no accidental hover unblur)
- [x] 5-State UI completeness (Ideal, Skeleton Loading, Empty+CTA, Error+Retry, Offline Banner)
- [x] Defensive truncation (`line-clamp`, `truncate`, `break-words`, `flex-wrap`) at `360px` viewport

## Gate 2 — QA & Bug Hunter (`kalatph-bug-hunter`)
- [x] `npm run typecheck` (`tsc --noEmit`) passes with 0 errors
- [x] `npm run build` compiles all App Router routes cleanly
- [x] Cursor pagination ref + deduplication prevents duplicate/skipped threads on Load More
- [x] Per-thread concurrency locks (`pendingVotesRef` / `pendingWardsRef`) + atomic Firestore transactions on votes & Wards
- [x] Request-sequence guards (`requestIdRef`) prevent out-of-order async UI overwrites
- [x] Mod Queue quarantines both reported `thread` AND `comment` targets via atomic `writeBatch`

## Gate 3 — Security, Trust & Safety (`kalatph-security-trust`)
- [x] Default-deny `firestore.rules` & default-deny `storage.rules` (text-only `v0.1` MVP)
- [x] Orthogonal `trustTier` / `role` / `isVerifiedCreator` (zero privilege self-escalation)
- [x] Zero PII in public `users/{uid}` (private fields isolated in `user_private/{uid}`)
- [x] Strict safe Markdown renderer (zero `dangerouslySetInnerHTML`, zero external `<img>` IP-grabbers)
- [x] HTTP security headers (`HSTS`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex` on `/t/*`, `/mod`, `/takedown`)
- [x] Account-free `/takedown` portal wired into `/mod` triage workbench
- [ ] **Pre-Public Launch (`v1.0`) Pending:** Deploy Cloud Functions / server Admin SDK for aggregate counters & automated `Established` promotion, add Firebase App Check + Turnstile on `/takedown`, and enforce server-side `r4r` read isolation + unique `usernames/{handle}` lock.
