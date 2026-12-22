# 01 — Product Vision & Strategy

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Executive Vision

**KalatPH** aims to become the **premier, modern, privacy-first Filipino 18+ community platform**—replacing the fragmented, ad-ridden, desktop-era bulletin boards (exemplified by legacy XenForo forums like `nsfwph.org`) with an experience that combines:

1. **App-grade mobile ergonomics** (feels like a fast native social/community app, not a 2012 PHP forum).
2. **High-signal community curation** (smart reputation, meaningful engagement, zero `"ty ts / wards / bm"` reply spam).
3. **Consent, safety, and longevity by design** (strict anti-NCII, verified creators, EXIF stripping, and compliant infrastructure so the platform lasts).
4. **Resilient access & privacy** (installable PWA, discreet/stealth browsing mode, low-bandwidth optimization for Philippine mobile data networks).

---

## 2. Core Strategic Pillars

| Pillar | What It Means in Practice |
| :--- | :--- |
| **1. Mobile-First, PH-Network-Ready** | Over 80% of Filipino community traffic is on mobile data (Globe, Smart, DITO). KalatPH targets sub-1.5s LCP on 4G, aggressive AVIF/WebP image compression, blurhash previews, and offline-resilient PWA caching. |
| **2. Quality Over Noise** | Replace broken "Reply-to-Unlock" hacks with structured **Trust & Reputation Progression**, **Community Curation**, and **Quality-Weighted Unlocks** so threads stay readable and valuable. |
| **3. Privacy & Discretion by Default** | Users should feel safe browsing without exposing real identities or getting caught off-guard in public. Built-in **Stealth Mode** (instant blur/panic toggle, neutral tab title/icon), zero-EXIF uploads, anonymous-friendly onboarding (no real-name requirement for lurkers/members), and optional Passkeys/2FA. |
| **4. Consent & Safety as a Moat** | Legacy underground forums constantly face bans, takedowns, scams, and legal heat because they tolerate leaks and non-consensual content. KalatPH enforces **100% consensual 18+ standards**, automated hash checks, and rapid takedowns—building a trusted, defensible brand. |
| **5. Creator & Contributor Empowerment** | Give Filipino 18+ writers, artists, discussion hosts, and verified creators real tools: clean portfolios, series/collections, transparent tipping/VIP perks, and anti-impersonation verification badges. |

---

## 3. Target User Personas

### Persona A: The Everyday Mobile Reader ("Juan", 24, Metro Manila)
- **Context:** Browses late at night or during commutes on an Android phone over prepaid 4G/5G data.
- **Frustrations with legacy forums:** Slow loads, intrusive pop-up ads, tiny buttons, broken external file-host links, having to scroll past 400 `"pasilip / ty ts"` comments just to see a reply.
- **Needs:** Fast dark-mode feed, one-tap Stealth/Blur mode, clean filtering by tags/categories, bookmarks/collections, and reliable media loading.

### Persona B: The Regular Community Member & Discussion Starter ("Mika", 27, Cebu)
- **Context:** Enjoys mature discussions, confessions, Q&A, relationship advice, r4r/community banter, and curated spaces.
- **Frustrations:** Toxic hit-and-run trolls, unsolicited spam DMs, clunky BBCode formatting, hard-to-follow linear thread pagination.
- **Needs:** Nested/threaded replies, granular DM privacy controls ("Verified/Established only"), clean Markdown/rich editor, polls, and earned reputation ranks.

### Persona C: The Verified Creator / High-Value Contributor ("Alex", 25, Davao)
- **Context:** Shares original consensual art, stories, photography, or curated community content.
- **Frustrations:** Content stolen/reposted without credit, fake impersonators, zero analytics, sketchy monetization workarounds.
- **Needs:** Verified badge (privacy-preserving KYC vault), watermark/anti-scrape deterrence, follower notifications, pinned profile collections, and clean supporter/VIP perks.

### Persona D: The Community Moderator ("Mod_K", 31)
- **Context:** Volunteer or compensated moderator enforcing rules across high-volume boards.
- **Frustrations:** Clunky legacy mod queues, no bulk spam cleanup, hard to trace ban-evasion alt accounts or invite-abusers.
- **Needs:** Keyboard-driven triage queue, one-click shadow-ban/invite-tree revocation, automated risk flags, and transparent audit logs.

---

## 4. Product Positioning Matrix

```mermaid
quadrantChart
    title Community Platform Positioning (PH 18+ Market)
    x-axis Legacy Forum UX --> Modern App-Grade UX
    y-axis High Risk / Low Trust --> Consent-First / High Trust
    quadrant-1 KalatPH Target Zone
    quadrant-2 Mainstream Generic Apps
    quadrant-3 Legacy PH Forums (XenForo clones)
    quadrant-4 Unmoderated Chat Groups (TG/Discord)
    "KalatPH": [0.88, 0.86]
    "Legacy XenForo PH Forums": [0.22, 0.25]
    "Telegram/Discord Groups": [0.58, 0.18]
    "Reddit PH Subs": [0.70, 0.55]
    "Generic Link Aggregators": [0.30, 0.15]
```

---

## 5. North-Star & Health Metrics

| Category | Metric | Target (v1.0 Launch) |
| :--- | :--- | :--- |
| **Growth & Retention** | D7 / D30 Member Retention | ≥ 40% D7 / ≥ 22% D30 |
| **Signal Quality** | Meaningful Comment Ratio (non-spam replies > 15 chars) | ≥ 85% (vs. < 20% on reply-to-unlock forums) |
| **Performance** | Mobile 4G Largest Contentful Paint (LCP) | < 1.8s p75 |
| **Performance** | Interaction to Next Paint (INP) | < 150ms p75 |
| **Trust & Safety** | High-Severity Report Triage SLA (NCII/Dox/Underage) | < 15 minutes (automated quarantine < 10s) |
| **Reliability** | Uptime & Zero-Data-Loss Media Delivery | ≥ 99.9% |
| **Sustainability** | VIP / Supporter Conversion Rate | 2% – 4% of MAU |
