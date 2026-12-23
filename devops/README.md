# KalatPH — Master DevOps, Design, Code, Architecture, Testing & Deployment Hub

> **Active Baseline:** **`v2.0.2`** (Updated: `2026-12-23`)  
> **Organization:** Separated into **5 engineering pillars** (`design/`, `code/`, `architecture/`, `testing/`, `deployment/`) with immutable `v1.0/` archives preserved alongside active `v2.0/` baselines.

---

## Folder Map

### 1. `devops/design/` — Product Vision, UX Design System & Marketing
- **Active (`v2.0/`):**
  - [`01-product-vision-and-strategy.md`](./design/v2.0/01-product-vision-and-strategy.md) — Vision, 4 Anti-XenForo moats, 5 flat Spaces, 3-tier + VIP model, KPIs.
  - [`03-ui-ux-design-system.md`](./design/v2.0/03-ui-ux-design-system.md) — Elevated Dark-Mode semantic tokens, 4/8pt grid, Stealth Mode, Data-Saver, 5-State Matrix.
  - [`06-marketing-growth-and-monetization.md`](./design/v2.0/06-marketing-growth-and-monetization.md) — Taglish/English positioning & copy, 5-Engine Organic Distribution, Founding 500 & Founding 50 Creators, PHP VIP (`₱149/mo`) & Dual-Rail Checkout, break-even math.
- **Archive (`v1.0/`):** [`01-product-vision-and-strategy.md`](./design/v1.0/01-product-vision-and-strategy.md), [`02-competitive-audit-and-differentiation.md`](./design/v1.0/02-competitive-audit-and-differentiation.md), [`05-ui-ux-design-system.md`](./design/v1.0/05-ui-ux-design-system.md).

### 2. `devops/code/` — PRDs, Feature Specs & Release Specifications
- **Active (`v2.0/`):** [`02-core-features-and-prd.md`](./code/v2.0/02-core-features-and-prd.md) — Concrete PRDs with Given/When/Then ACs & out-of-scope boundaries.
- **Release Specs (`releases/`):**
  - [`v0.1-foundation-mvp.md`](./code/releases/v0.1-foundation-mvp.md) — **Implemented** Core MVP
  - [`v0.2-community-engine.md`](./code/releases/v0.2-community-engine.md) — Community & Image Beta
  - [`v1.0-public-launch.md`](./code/releases/v1.0-public-launch.md) — Public Launch GA
  - [`v2.0-creator-ecosystem.md`](./code/releases/v2.0-creator-ecosystem.md) — Creator Ecosystem & Scale
  - [`v3.0-scale-and-intelligence.md`](./code/releases/v3.0-scale-and-intelligence.md) — *Archived (replaced by scaling triggers)*
- **Archive (`v1.0/`):** [`07-feature-specifications.md`](./code/v1.0/07-feature-specifications.md).

### 3. `devops/architecture/` — System Architecture, Database & Security
- **Active (`v2.0/`):**
  - [`04-architecture-and-development.md`](./architecture/v2.0/04-architecture-and-development.md) — Lean 3-Container Modular Monolith, 6 ADRs, swappable `Ports & Adapters`, adult-permissive infra, CI/CD standards.
  - [`05-database-and-security-blueprint.md`](./architecture/v2.0/05-database-and-security-blueprint.md) — Hardened DB schema, Day-1 Non-Negotiables vs. `v1.0+` adapters, RA 9995/11930/10173 compliance.
- **Archive (`v1.0/`):** [`03-system-architecture.md`](./architecture/v1.0/03-system-architecture.md), [`04-database-and-data-model.md`](./architecture/v1.0/04-database-and-data-model.md), [`06-trust-safety-and-compliance.md`](./architecture/v1.0/06-trust-safety-and-compliance.md).

### 4. `devops/testing/` — QA Strategy & 3-Way Quality Gate
- [`test-strategy-and-pyramid.md`](./testing/test-strategy-and-pyramid.md) — Vitest unit tests, Firestore Emulator rules tests, Playwright E2E, `k6` PH-4G load testing.
- [`quality-gate-checklist.md`](./testing/quality-gate-checklist.md) — Pre-merge UI/UX + Bug Hunter + Security/Trust sign-off checklist.

### 5. `devops/deployment/` — Release Roadmaps, Scaling Triggers & Runbooks
- [`firebase-and-prod-runbook.md`](./deployment/firebase-and-prod-runbook.md) — Localhost startup, Firebase Firestore/Auth/Storage rules deploy, admin promotion, and production VPS/BunnyCDN/PITR runbook.
- **Active (`v2.0/`):** [`07-release-roadmap-and-scaling-triggers.md`](./deployment/v2.0/07-release-roadmap-and-scaling-triggers.md) — 4-release roadmap, pre-code checklist, risk register, objective scaling triggers.
- **Archive (`v1.0/`):** [`08-release-roadmap-and-versions.md`](./deployment/v1.0/08-release-roadmap-and-versions.md).

### Governance & Agent Team
- [`CHANGELOG.md`](./CHANGELOG.md) — Full version & ADR changelog.
- [`../.agents/plugins/kalatph-team/README.md`](../.agents/plugins/kalatph-team/README.md) — 9-agent production team roster.
