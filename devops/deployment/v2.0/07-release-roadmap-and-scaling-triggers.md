# 07 — Streamlined Release Roadmap & Objective Scaling Triggers

> **Planning Baseline:** `v2.0.0` | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

---

## 1. Streamlined 4-Release Delivery Roadmap

`v2.0` trims speculative bloat and re-orders priorities so KalatPH's **4 killer differentiators** (Zero `"ty ts/wards"` spam, 1-tap Stealth Mode, 5 high-density Spaces, Elevated Dark Mode) ship in a **3-week Core MVP (`v0.1.0`)**:

```mermaid
flowchart LR
    V01["v0.1.0\nCore MVP\n(Weeks 1–3)"] --> V02["v0.2.0\nCommunity & Image Beta\n(Weeks 4–7)"]
    V02 --> V10["v1.0.0\nPublic Launch GA\n(Weeks 8–12)"]
    V10 --> V20["v2.0.0\nCreator Ecosystem & Scale\n(Months 4–6)"]
```

| Release | Timeline | Target Cohort | Core Deliverables (Summary) | Infra Footprint | Exit Gate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`v0.1.0`** *(Core MVP)* | **Weeks 1–3** | Internal + 20–50 Alpha Testers | Lean monorepo (`apps/web` + `packages/core/db/shared/ui`); 3-container stack (`Caddy` + `kalatph-app` + `PG 16`); 18+ middleware gate + "Start in Stealth" + RTA tag; Alias OTP Auth + `sessions`; **5 flat Spaces**; Cursor Feed (`Hot`, `New`); Markdown Composer (spoilers, CW, Throwaway alias, zero external `<img>`); 2-level comments (`Best`, `New`, `OP Replies`); **1-Tap Wards + Upvote + Low-Effort Spam Guard**; **Dark-Only Design System + Stealth Mode v1**; 5-State UX; Basic Mod Queue + append-only `mod_audit_logs` + `user_blocks`. | 1 SG VPS (~$24–$40/mo) | LCP < 1.8s on 4G, 0 OWASP XSS/IDOR fails, 7-day dogfood pass |
| **`v0.2.0`** *(Community & Image Beta)* | **Weeks 4–7** | Founding 500 → 1,000 Invite-Only Beta | **3-Gate `Established` automation** + Progress Card; **Invite Codes + Invite-Tree Accountability**; **Native Image Pipeline v1** (`pg-boss` Quarantine → `sharp` EXIF strip → AVIF/WebP + BlurHash + PG `BIT(256)` PDQ blocklist + **Data-Saver toggle**, non-explicit raster ≤ 10MB); **PG `tsvector`/`pg_trgm` Taglish Search**; Wards OP-Update SSE Notifications; `Top (7d)` sort; Anti-doxxing soft-hold + Shadow-ban + Keyboard Mod Queue. | Same 1 SG VPS + S3 + BunnyCDN (~$35–$55/mo) | Meaningful comment ratio ≥ 85%, PG search p95 < 60ms, 100% EXIF-stripped verified |
| **`v1.0.0`** *(Public Launch GA)* | **Weeks 8–12** | Open / Invite-Fast-Track Public PH Launch (10k+ MAU) | **Verified Creator 18+ KYC Onboarding** (isolated vendor) unlocking real-person explicit media in `originals`; **External CSAM/NCII Hash Scan** (`HashScannerPort`: PhotoDNA/StopNCII); **Account-Free `/takedown` Portal** (PoW + circuit breaker + hard-purge + `legal_escalations`); **BunnyCDN Signed URLs**; **Installable PWA** (offline Wards + **Discreet Web Push**); **Light Mode** token theme; **Safe Opt-In DMs** (server-blocked links/media in pending requests); TOTP 2FA; Legal review + `k6` PH-4G load test + PITR restore drill. | 1–2 App containers + PG 16 + S3 + BunnyCDN (~$80–$170/mo) | Legal sign-off, `< 10s` hash quarantine, `< 120ms` API p95 under 5k concurrent `k6` load |
| **`v2.0.0`** *(Creator Ecosystem & Scale)* | **Months 4–6** | 50k–150k MAU + Founding 50+ Creators | Orthogonal **VIP Supporter (`₱149/mo`)** via **Dual-Rail PH Checkout** (CCBill/Segpay + Compliant Prepaid Vouchers); **Creator Studio** (Series/Chapters, Supporter-gated posts, Tips & 14d Escrow Payouts, Dynamic Anti-Leak Watermarks, Privacy-Preserving Analytics); **Short Video / HLS Pipeline** (dedicated `worker.js` container, funded by revenue); Polls & Unlimited Wards Folders; Brigade Slowmode & Mod Appeals. | 2x App + Dedicated Worker + Valkey + PG Primary/Replica (~$250–$650/mo) | Zero billing ledger discrepancies, ≥ 2.5% VIP conversion, ≥ 50 active monetizing creators |

---

## 2. Pre-Code 5-Decision Checklist (Lock Before Day 1 of `v0.1.0`)

1. **Domain & Legal Review:** Register primary + mirror domain under privacy-protected registrar; schedule Philippine cyber/media counsel review of ToS, RA 10173 Privacy Policy, and RA 9995 / RA 11930 SOPs (required before `v1.0` GA).
2. **Infrastructure Account Verification:** Confirm Singapore VPS host (OVHcloud/DO/Leaseweb), S3 storage (B2/Wasabi/Bunny), and BunnyCDN ToS for legal 18+ media.
3. **Seed Cohort & Founding Mods:** Line up 3–5 trusted founding moderators and start a private waitlist for the **Founding 500** + **Founding 50 Creators** (per `06-marketing-growth-and-monetization.md`).
4. **Confirm Launch Registration Flag:** Start `v0.1` on `invite_only` (internal alpha), scale `v0.2` via Founding 500 waves, flip to `invite_fast_track` at `v1.0` GA.
5. **Kick Off Monorepo Scaffold:** Have `kalatph-devops-sre`, `kalatph-backend-dev`, and `kalatph-frontend-dev` scaffold `apps/web`, `packages/{core,db,shared,ui}`, `docker-compose.yml` (`postgres` + `minio`), and CI gates.

---

## 3. Master Risk Register

| Risk | Likelihood | Impact | `v2.0` Architectural / GTM Mitigation |
| :--- | :---: | :---: | :--- |
| **Host / Payment ToS Ban** | Medium | Critical | Adult-permissive providers + `Ports & Adapters` + Dual-Rail PH Checkout (Cards + Prepaid Vouchers) + 30-day offsite `WAL-G` PITR. |
| **NCII / Underage Upload** | Medium | Critical | Text-only newcomers; zero real-person explicit media until `v1.0` KYC; Quarantine + PG `BIT(256)` PDQ + external hash scan + `/takedown` circuit breaker + `legal_escalations`. |
| **Cold-Start Ghost Town** | Medium | High | Only **5 flat Spaces**; 80–100 pre-seeded threads 72h pre-beta; Founding 500 + Founding 50 Creators; 4 weekly community rituals. |
| **Ad-Network Acquisition Ban** | Certain | High | `$0` paid-ad budget; 5-Engine Organic Stack (SFW SEO, Creator Fast-Track links, Reddit/TG Bridges, Earned Invite Tree, Discreet PWA). |
| **ISP DNS Filtering (PH)** | Medium | High | Strict lawful consensual positioning + installable PWA + Telegram Broadcast alert channel + mirror-domain readiness. |

---

## 4. Appendix: Objective Post-`v2.0` Scaling Triggers (Replaces Speculative `v3.0`)

Do **not** pre-build microservices, ML feeds, or extra stateful databases. Trigger each upgrade **only when real production telemetry crosses its threshold**:

| Upgrade | Objective Trigger Threshold | Effort (Thanks to `Ports & Adapters`) |
| :--- | :--- | :--- |
| **Add `Valkey` (Redis)** | Scaling horizontally to ≥ 2 `kalatph-app` containers (needs shared rate-limit/cache/SSE pub-sub) | ~1 day (swap `CachePort`, `RateLimitPort`, `RealtimePort` pub-sub) |
| **Dedicated `worker.js` Container** | Launching FFmpeg HLS video (`v2.0`) OR image queue p95 wait > 5s | ~2 hours (same Docker image, flip `ENABLE_IN_PROCESS_WORKER=false`) |
| **Swap Search to `Meilisearch`** | `> 250,000` published threads OR Postgres search p95 > `80ms` | ~2 days (implement `MeilisearchAdapter` behind `SearchPort`) |
| **Swap Realtime to `Centrifugo`** | Concurrent active SSE/DM connections exceed `3,000–5,000` | ~3 days (implement `CentrifugoAdapter` behind `RealtimePort`) |
| **Lift Hono to Standalone `apps/api`** | Traffic > `150k MAU` needing independent API vs. Web SSR autoscaling | ~1 day (~20 LOC entrypoint extraction) |
| **PG Partitioning + `ClickHouse`** | `comments`/`notifications`/`mod_audit_logs` exceed 50M rows OR analytics hurt primary IOPS | ~1 week (monthly range partitions + async analytics sink) |
| **Personalized "For You" / Companion App** | Proven `150k+ MAU` retention opportunity + dedicated mobile/ML bandwidth | Dedicated `v3.0` planning cycle |
