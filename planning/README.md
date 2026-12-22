# KalatPH — Master Planning & Architecture Hub

> **Active Planning Baseline:** **`v2.0.0`** (Updated: `2026-12-22`)  
> **Historical Archive:** `planning/v1.0/` *(Frozen — preserved for version history)*  
> **Target Product:** **KalatPH** — The modern, privacy-first, mobile-native Filipino 18+ community platform engineered to be **simpler to build, ironclad in security & architecture, and top-level in organic marketing & monetization**.

---

## 1. Dual Versioning Model

| Track | Path | Purpose | Status |
| :--- | :--- | :--- | :--- |
| **Active Master Plan** | [`planning/v2.0/`](./v2.0/) | Streamlined, hardened 7-doc blueprint (3-container Lean Modular Monolith, 5 Spaces, 3 Tiers, 10 security fixes, flagship GTM & Monetization) | **Active (`v2.0.0`)** |
| **Previous Baseline** | [`planning/v1.0/`](./v1.0/) | Original initial draft (8 docs) | **Frozen (`v1.0.1`)** |
| **Software Release Specs** | [`planning/releases/`](./releases/) | Actionable engineering milestones (`v0.1.0` → `v2.0.0`) | **Aligned to `v2.0.0`** |
| **Change Log** | [`CHANGELOG.md`](./CHANGELOG.md) | Version history & ADR summary across all planning versions | **Active** |

---

## 2. Active Blueprint — `planning/v2.0/` (Read These First)

1. [`01-product-vision-and-strategy.md`](./v2.0/01-product-vision-and-strategy.md) — Vision, the 4 Anti-XenForo moats, personas, **5 flat Launch Spaces**, **3-tier + orthogonal VIP** model, and north-star KPIs.
2. [`02-core-features-and-prd.md`](./v2.0/02-core-features-and-prd.md) — Concrete PRDs with Given/When/Then ACs (Feed, Composer, Wards/Spam Guard, Stealth Mode, 3-Gate `Established`, Invite Tree, Taglish Search, Safe DMs) and Out-of-Scope boundaries.
3. [`03-ui-ux-design-system.md`](./v2.0/03-ui-ux-design-system.md) — Dark-First elevated tokens, 4/8pt spacing grid, mobile thumb-zone shell, zero-flash Stealth Mode + PH Data-Saver UX, and 5-State Completeness Matrix.
4. [`04-architecture-and-development.md`](./v2.0/04-architecture-and-development.md) — **Lean 3-Container Modular Monolith** (`Caddy` + `Next.js/Hono/core` + `PostgreSQL 16`), **6 ADRs**, swappable `Ports & Adapters`, adult-permissive infra, 5s local DX, testing pyramid, CI/CD, and zero-downtime migrations.
5. [`05-database-and-security-blueprint.md`](./v2.0/05-database-and-security-blueprint.md) — Hardened 14-table PostgreSQL 16 DDL (UUIDv7, `tsvector`/`pg_trgm`, native `BIT(256)` PDQ Hamming matching, `takedown_requests`, `legal_escalations`, `sessions`, `user_blocks`), Day-1 Non-Negotiables vs. `v1.0+` Adapters, and RA 9995/11930/10173 compliance.
6. [`06-marketing-growth-and-monetization.md`](./v2.0/06-marketing-growth-and-monetization.md) — **Top-Level GTM & Sales Playbook**: Taglish/English brand positioning & landing copy, 5-Engine Ad-Ban-Proof Organic Distribution, Founding 500 + Wave Drops + Founding 50 Creators, PHP-calibrated VIP (`₱149/mo`), Dual-Rail PH Checkout, Break-Even Unit Economics, and D1/D7/D30 Retention Rituals.
7. [`07-release-roadmap-and-scaling-triggers.md`](./v2.0/07-release-roadmap-and-scaling-triggers.md) — Streamlined 4-Release Plan (`v0.1` → `v2.0`), Pre-Code 5-Decision Checklist, Risk Register, and Objective Post-`v2.0` Scaling Triggers.

---

## 3. Software Release Specifications (`planning/releases/`)
- [`v0.1-foundation-mvp.md`](./releases/v0.1-foundation-mvp.md) — **3-Week Core MVP:** 3-container stack, 5 Spaces, Wards + Spam Guard, Dark-Only UI + Stealth Mode, hardened auth & mod queue.
- [`v0.2-community-engine.md`](./releases/v0.2-community-engine.md) — **Community & Image Beta:** Founding 500, 3-Gate `Established`, Invite Tree, EXIF-stripped Image Pipeline + Data-Saver, Postgres Taglish Search, SSE Wards alerts.
- [`v1.0-public-launch.md`](./releases/v1.0-public-launch.md) — **Public Launch GA:** Verified Creator KYC, External Hash Scan, `/takedown`, BunnyCDN, Installable PWA + Discreet Push, Light Mode, Safe DMs, Legal + `k6` load test.
- [`v2.0-creator-ecosystem.md`](./releases/v2.0-creator-ecosystem.md) — **Creator Ecosystem & Scale:** Dual-Rail PH VIP (`₱149/mo`), Creator Studio/Tips/Watermarks, Revenue-Funded HLS Video, Threshold-Triggered Infra Upgrades.
- [`v3.0-scale-and-intelligence.md`](./releases/v3.0-scale-and-intelligence.md) — *Archived (replaced by objective scaling triggers in `v2.0/07`).*

---

## 4. Workspace Production Agent Team (`.agents/plugins/kalatph-team/`)
- [`README.md`](../.agents/plugins/kalatph-team/README.md) — 9-agent production team (Architect, Product Manager, Frontend, Backend, UI Auditor, Bug Hunter/QA, Security/Trust, DevOps/SRE, Growth/Marketing & Sales).
- [`AGENTS.md`](../.agents/plugins/kalatph-team/rules/AGENTS.md) — Automatic delegation and 3-way pre-merge quality gate rules.
