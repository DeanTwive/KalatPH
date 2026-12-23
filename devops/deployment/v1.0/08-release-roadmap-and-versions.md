# 08 — Versioned Release Roadmap & Execution Plan

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Software Versioning Strategy

KalatPH uses strict **Semantic Versioning (`vMAJOR.MINOR.PATCH`)** with milestone-gated releases so the product delivers real value early while keeping scope disciplined:

```mermaid
flowchart LR
    V01["v0.1.0\nFoundation MVP\n(Weeks 1–4)"] --> V02["v0.2.0\nCommunity Engine\n(Weeks 5–8)"]
    V02 --> V10["v1.0.0\nPublic Launch\n(Weeks 9–14)"]
    V10 --> V20["v2.0.0\nCreator Ecosystem\n(Months 4–6)"]
    V20 --> V30["v3.0.0\nScale & Intelligence\n(Months 7–12)"]
```

---

## 2. Master Version Comparison Matrix

| Version | Codename | Primary Goal | Target Audience | Key Exit Gate | Spec Link |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`v0.1.0`** | *Foundation MVP* | Core auth, 18+ gate, Spaces, Threads, 2-level comments, Stealth Mode v1, Basic Mod Queue | Internal Team & 20–50 Alpha Testers | Sub-1.8s LCP, zero critical security flaws, full CRUD + mod actions tested | [`v0.1-foundation-mvp.md`](../releases/v0.1-foundation-mvp.md) |
| **`v0.2.0`** | *Community Engine* | Reputation ledger, `Established` rank progression, Invite Tree, Bookmarks ("Wards"), Spam Guard, Meilisearch Taglish search | 200–1,000 Invite-Only Closed Beta Users | Meaningful comment ratio ≥ 80%, instant search < 80ms p95, zero invite exploits | [`v0.2-community-engine.md`](../releases/v0.2-community-engine.md) |
| **`v1.0.0`** | *Public Launch* | Full Quarantine→EXIF-Strip→Hash-Scan→CDN Media Pipeline, Verified Creator onboarding, Real-time WebSockets (Notifs + Safe DMs), Installable PWA + Discreet Push, `/takedown` Portal | Open / Invite-Fast-Track Public PH Launch (10k+ MAU) | Legal counsel sign-off, 99.9% uptime load-test pass, CSAM/NCII hash scan verified end-to-end | [`v1.0-public-launch.md`](../releases/v1.0-public-launch.md) |
| **`v2.0.0`** | *Creator Ecosystem* | VIP Supporter tiers, Creator Subscriptions & Tips (adult-compliant gateway), Series/Collections, Creator Analytics, Advanced Mod Automation | Growing Community (50k–150k MAU) + Verified Creators | Successful end-to-end billing/payout reconciliation, ≥ 2% VIP conversion | [`v2.0-creator-ecosystem.md`](../releases/v2.0-creator-ecosystem.md) |
| **`v3.0.0`** | *Scale & Intelligence* | Personalized For-You ranking, Multi-region edge, PostgreSQL partitioning, Service extraction (Media/Realtime), Public Mod/Bot API | High-Scale Platform (150k–1M+ MAU) | Sustained 10k+ concurrent WS users, p95 API < 120ms under 5x traffic spike | [`v3.0-scale-and-intelligence.md`](../releases/v3.0-scale-and-intelligence.md) |

---

## 3. Recommended Pre-Code Checklist (Before Starting `v0.1.0`)

Before writing the first line of application code, resolve these **5 foundational decisions** (and record any updates as Planning `v1.1.0`):

1. **Domain & Legal Entity Setup:** Register domain(s) with privacy-protected registrar; consult Philippine cyber/media counsel on Terms of Service, Privacy Policy (RA 10173), and RA 9995 / RA 11930 compliance workflows.
2. **Infrastructure Verification:** Confirm exact VPS/bare-metal host (Singapore POP), S3 object storage, and BunnyCDN account ToS for legal 18+ community media.
3. **Brand Identity & Initial Spaces:** Finalize the exact list of launch Spaces (start lean with **6–8 active Spaces** so the community feels lively rather than empty!).
4. **Founding Moderator Playbook:** Draft clear, fair community guidelines and recruit 3–5 trusted founding moderators before Closed Beta (`v0.2.0`).
5. **Monorepo Scaffold:** Initialize pnpm workspaces (`apps/web`, `apps/api`, `apps/worker`, `packages/db`, `packages/shared`, `packages/ui`) + Docker Compose (`postgres`, `valkey`, `meilisearch`, `minio`) + CI/CD checks (lint, typecheck, unit/integration tests).

---

## 4. Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation Built Into Architecture |
| :--- | :---: | :---: | :--- |
| **Host / CDN ToS Termination** | Medium | Critical | Adult-permissive providers selected upfront + `Ports & Adapters` abstraction + automated offsite PITR backups for < 4h migration. |
| **NCII / Underage Upload Incident** | Medium | Critical | Mandatory Verified Creator gate for real-person explicit media + automated pre-publish perceptual hash screening + public `/takedown` portal + instant quarantine. |
| **ISP DNS Filtering in PH** | Medium | High | Strict lawful consensual positioning + installable PWA + fast multi-domain redirect/mirror readiness + clear status page. |
| **Cold-Start / Empty Community** | High | High | Launch with only 6–8 focused Spaces (not 40 boards!), invite-only seed cohort (`v0.2.0`), founding creator partnerships. |
| **Reply Spam (`ty ts / wards`)** | High | Medium | Eliminated structurally via Bookmark+Notify ("Wards"), Trust-Score progression (not raw post count), and inline spam guard. |
