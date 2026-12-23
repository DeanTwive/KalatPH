# Planning & Architecture Changelog

All notable changes to KalatPH's planning documents, architecture blueprints, and release roadmaps are recorded here.

Format follows [Keep a Changelog](https://keepachangelog.com/) and Semantic Versioning (`vMAJOR.MINOR.PATCH`).

---

## [v2.0.2] — 2026-12-23

### Reorganized
- Renamed `planning/` → `devops/` and separated all docs cleanly into 5 engineering pillars:
  - `devops/design/` (Product Vision, Competitive Audit, UI/UX Design System, Marketing/Growth)
  - `devops/code/` (PRDs, Feature Specs, Software Release Specs `v0.1` → `v3.0`)
  - `devops/architecture/` (System Architecture, Database Schema, Trust/Safety & Security)
  - `devops/testing/` (Added `test-strategy-and-pyramid.md` & `quality-gate-checklist.md`)
  - `devops/deployment/` (Roadmaps, Scaling Triggers, plus new `firebase-and-prod-runbook.md`)
- Updated root `README.md` and `.agents/plugins/kalatph-team/rules/AGENTS.md` to reference `devops/`.

---

## [v2.0.1] — 2026-12-22

### Added / Changed
- **ADR-007 (v0.1 Dev/Prototype Data Adapter — Firebase Firestore):** Implemented the `v0.1.0` Core MVP web application (`Next.js 15 + React 19 + Tailwind CSS v4`) using **Firebase Firestore & Firebase Auth** (`mero-dev-903e3`) cleanly behind `src/infrastructure/firebase/` repository adapters so domain logic (`src/domain/`) stays 100% decoupled and swappable.
- Added `firestore.rules` (authored via `firestore-rules-author`), `firestore.indexes.json`, `firebase.json`, and updated root `README.md` with localhost startup commands.
- *Compliance Note:* Before enabling real-person explicit media in `v1.0+`, verify adult-content ToS / migrate explicit media & high-scale workloads via the adapter boundary per `v2.0/04-architecture-and-development.md`.

---

## [v2.0.0] — 2026-12-22

> **Major Planning Upgrade** — Produced via 4-way parallel audit by `kalatph-architect`, `kalatph-product-manager`, `kalatph-security-trust`, and `kalatph-growth-sales`. `planning/v1.0/` is now frozen as historical baseline; `planning/v2.0/` is the active source of truth.

### Architectural Simplifications (6 ADRs — `v2.0/04`)
- **ADR-001 (Single App Runtime):** Merged Next.js App Router + Hono REST API (`/api/v1/*`) + `packages/core` into one Node 22 container, cutting Phase 1 from 7+ services down to **3 containers (`Caddy` + `kalatph-app` + `PostgreSQL 16`)** (~$24–$45/mo on 1 Singapore VPS, 0–25k MAU).
- **ADR-002 (PostgreSQL 16 Multi-Purpose Core):** Replaced Day-1 Redis, BullMQ, and Meilisearch with `pg-boss` transactional queues, `tsvector('simple')` + `pg_trgm` Taglish search, and DB-backed revocable `sessions` behind swappable `Ports & Adapters`.
- **ADR-003 (HTTP/2 SSE Before Centrifugo):** Replaced Day-1 Centrifugo with SSE (`/api/v1/stream`) backed by PG `LISTEN/NOTIFY` for better PH 4G NAT reliability.
- **ADR-004 (Time-Invariant `hot_score`):** Eliminated 60s Redis ZSET cron decay sweeps in favor of logarithmic time-invariant SQL scoring.
- **ADR-005 (Orthogonal Access Model):** Replaced overloaded `user_rank` ENUM with orthogonal `trust_tier` (`0=newcomer, 1=established`), `role` (`user|moderator|admin`), `is_verified_creator`, and future `entitlements` (VIP).
- **ADR-006 (Lean Observability):** Replaced Day-1 Prometheus/Grafana stack with PII-scrubbed `pino` JSON logs + Sentry + `/api/v1/health/*` endpoints.

### Security & Database Hardening (10 Audit Fixes — `v2.0/05`)
- Added missing `sessions`, `auth_tokens`, `notifications`, `user_blocks`, `takedown_requests`, and `legal_escalations` tables; fixed `invite_codes` multi-use race condition & `bookmarks` OP-notify full-table scan.
- Replaced unsalted `email_hash` with keyed `email_hmac` + `email_key_version` for AES-256-GCM rotation.
- Upgraded PDQ blocklist matching from exact string equality to native PG 16 `BIT(256)` Hamming distance (`bit_count(pdq_bits # $1) <= 31`).
- Prohibited all external Markdown `<img>` embeds (blocks IP-grabbers); added server-enforced 18+ middleware, SFW-only OpenGraph cards, `Referrer-Policy: no-referrer`, `/takedown` circuit breaker, and `REVOKE UPDATE, DELETE ON mod_audit_logs`.
- Separated Day-1 Non-Negotiable controls (text-only newcomers, raster-only non-explicit images in `v0.2`) from `v1.0+` scale-up KYC/PhotoDNA/HLS adapters.

### Product & UX Tightening (`v2.0/01–03`, `07`)
- Trimmed 8–12 launch boards to **5 flat, high-density Spaces** (`tambayan`, `confessions`, `ask-advice`, `originals`, `r4r`) and 6 ranks to **3 clear tiers** (`Newcomer` → `Established` → `Verified Creator`, plus orthogonal `VIP`).
- Pulled KalatPH's signature anti-XenForo UX (**1-Tap Wards + Low-Effort Spam Guard + Dark-Only Elevated UI + Stealth Mode w/ "Start in Stealth"**) directly into the **3-week `v0.1.0` Core MVP**.
- Added **PH Data-Saver Toggle** (`v0.2.0`) and consolidated speculative `v3.0` items into Objective Post-`v2.0` Scaling Triggers.

### Top-Level Marketing, Growth & Monetization (`v2.0/06`)
- Added flagship Go-To-Market & Monetization playbook featuring Taglish/English positioning & landing copy, interactive *"Test Stealth Mode Now"* hero proof, **5-Engine Ad-Ban-Proof Organic Distribution Stack**, **Founding 500 + Wave Drops + Founding 50 Creators** launch playbooks, PHP-calibrated VIP pricing (`₱149/mo` | `₱399/qtr` | `₱1,399/yr`), **Dual-Rail PH Checkout** (Adult Cards + Compliant Prepaid Vouchers), 10k/50k/150k MAU break-even math, and D1/D7/D30 retention rituals.

---

## [v1.0.1] — 2026-12-22

### Added
- Created workspace-scoped Antigravity production team plugin at `.agents/plugins/kalatph-team/` (`v1.0.0`) with 9 specialist agents and team routing rules.

---

## [v1.0.0] — 2026-12-22

### Added
- Initial planning baseline (`planning/v1.0/` — 8 documents) and initial release specs (`planning/releases/v0.1` through `v3.0`).
