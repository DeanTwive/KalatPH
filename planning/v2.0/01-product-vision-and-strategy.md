# 01 — Product Vision, Strategy & Differentiation

> **Planning Baseline:** `v2.0.0` (Supersedes frozen `v1.0`) | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

---

## 1. Executive Vision

**KalatPH** is the **modern, privacy-first, mobile-native Filipino 18+ community platform**—purpose-built to replace outdated, ad-bloated XenForo forums (`nsfwph.org` / PHCorner archetype) and chaotic Telegram/Discord groups with an experience that is **faster to use, simpler to build, safer by design, and engineered for organic growth**.

### Why `v2.0` Simplifies `v1.0`
`v1.0` established the right principles, but prescribed too many launch boards (8–12), too many user ranks (6), and too many Day-1 infrastructure services (7+). **`v2.0` strips away every ounce of premature complexity** while elevating **development ergonomics, architectural resilience, security, and marketing/monetization** to top-tier production standards.

---

## 2. The 4 Unfair Moats Over Legacy PH Forums

| Moat | Legacy XenForo (`nsfwph.org` Archetype) | KalatPH `v2.0` Breakthrough |
| :--- | :--- | :--- |
| **1. Zero `"ty ts / wards"` Spam** | Reply-to-Unlock hacks & post-count ranks fill threads with 400+ meaningless `"pasilip / bm / ty ts"` comments. | **1-Tap Wards (Bookmark + OP-Update Alerts)** + **Low-Effort Reply Guard** + **Upvote-Earned `Established` Rank** shipped on **Day 1 (`v0.1.0`)**. |
| **2. Instant Public Discretion** | Bright cluttered pages, explicit thumbnails, obvious browser tab titles. | **1-Tap Stealth Mode (`< 50ms`)**: blurs media (`28px`), collapses feed to compact text, disguises tab/favicon (`"Notes — Workspace"`), plus a **"Start in Stealth Mode"** option on the 18+ gate. |
| **3. PH-4G Mobile App Speed** | Heavy PHP pages, tiny desktop links, malware pop-under ads, dead external file hosts. | **Zero pop-up ads**, elevated dark-mode PWA, `< 1.8s` LCP on Globe/Smart/DITO 4G, EXIF-stripped AVIF/WebP images, BlurHash placeholders, and **Data-Saver Mode**. |
| **4. Consent & Trust as a Brand** | Unverified leaks, doxxing, scammers, constant domain/ISP heat. | **100% consensual 18+ positioning**, mandatory Verified Creator KYC for real-person explicit media, automated EXIF wipe + perceptual hash blocking, and an account-free `/takedown` portal. |

---

## 3. Target Personas

1. **Mobile Reader ("Juan", 24, NCR):** Browses on prepaid Android 4G/5G during commute/night. Wants fast dark mode, 1-tap Stealth Mode, Data-Saver thumbnails, and Wards instead of scrolling past spam.
2. **Active Member ("Mika", 27, Cebu):** Loves candid confessions, mature Q&A, relationship advice, and regional r4r. Wants 2-level threaded replies, `OP Replies Only` filter, throwaway confession aliases, and clean DM privacy.
3. **Verified Filipino Creator ("Alex", 25, Davao):** Writes original Taglish erotica, draws digital art, or creates verified 18+ showcases. Wants zero shadowbans, anti-impersonation verification, auto-EXIF wipe, anti-leak watermarks, and fair PHP-friendly creator payouts.
4. **Community Moderator ("Mod_K", 31):** Enforces rules across high-velocity boards. Wants a keyboard-driven blurred Mod Queue, 1-click quarantine/hard-purge, and invite-tree accountability.

---

## 4. Tightened 5-Space Launch Architecture (Flat, High-Density)

To prevent the **cold-start ghost-town trap**, `v2.0` launches with **5 flat, unmistakable Spaces** (zero nested sub-forums) powered by mandatory flairs and tags:

| # | Slug | Display Name | Focus | Read / Post Gate | Mandatory Flairs |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `tambayan` | **Tambayan** | Casual mature banter, daily check-ins, hot takes, pinned staff meta/changelog | Read: 18+ / Post: `Newcomer+` (text) | `Chika`, `Usap`, `Hot Take`, `Meta` |
| **2** | `confessions` | **Confessions** | Candid stories, vents, late-night thoughts; supports 1-tap **Throwaway Alias** per thread | Read: 18+ / Post: `Newcomer+` | `Confession`, `Storytime`, `Vent`, `Throwaway` |
| **3** | `ask-advice` | **Ask & Advice** | Sex-ed, relationships, health, honest Q&A, plus wellness/venue/app reviews | Read: 18+ / Post: `Newcomer+` | `Advice`, `Relationships`, `Health/Sex-Ed`, `Review` |
| **4** | `originals` | **Originals** | Original consensual erotica, digital art, and **Verified Creator** showcases | Read: 18+ / Text & Art: `Established+` / **Real-Person Explicit Media: `Verified Creator` ONLY** | `Erotica`, `Art`, `Verified Showcase`, `Series` |
| **5** | `r4r` | **R4R & Meetups** | Consensual adult connections & regional meetups (strict anti-scam/anti-dox rules) | Read & Post: `Established+` | `NCR`, `Cebu/Visayas`, `Davao/Mindanao`, `Luzon`, `Online` |

*(Rules, Privacy Policy, and `/takedown` live in dedicated top-level system routes—never an empty forum board.)*

---

## 5. Simplified 3-Tier Progression + Orthogonal VIP

`v2.0` cleanly decouples **Trust Tier** (`trust_tier`), **Staff Role** (`role`: `user | moderator | admin`), **Creator KYC** (`is_verified_creator`), and **VIP Supporter** (`entitlements`) so billing or staff roles never collide with community trust:

| Tier | How You Earn It | Key Unlocks |
| :--- | :--- | :--- |
| **1. `Newcomer`** | Confirm 18+ + verify email OTP. | Read public Spaces, 1-tap **Wards**, Upvote, post text in public Spaces (rate-limited: 10 comments/day, 2 threads/day). *No image uploads, no `r4r`, no DMs.* |
| **2. `Established`** | **Simple 3-Gate Checklist** *(OR instant fast-track via Invite Code)*:<br>• Account age **≥ 7 days**<br>• Active on **≥ 5 distinct days**<br>• **≥ 15 net upvotes received** across ≥ 3 posts/comments + **0 strikes** | Iconic **`Established` badge**, unlocks **`r4r`**, text/art in **`originals`**, non-real-person/art image uploads (`v0.2`), **1 Invite Code/month**, opt-in DMs (`v1.0`). |
| **3. `Verified Creator`** | Privacy-preserving 18+ ID + liveness check via isolated 3rd-party KYC vendor (zero raw IDs in KalatPH DB). | Cyan **`Verified` badge**, exclusive permission to publish **real-person explicit original media** in `originals`, Creator Portfolio, eligible for `v2.0` tips & supporter gates. |
| **Optional `VIP` Badge** *(Orthogonal, `v2.0`)* | Active Supporter subscription (`₱149/mo` or `₱399/qtr`). | Cosmetic badge, custom Stealth disguise themes, unlimited Wards folders, 1080p HD playback. *Never buys `Established` early or moderation immunity.* |

---

## 6. North-Star KPIs (`v1.0` GA Targets)

| Dimension | Metric | Target |
| :--- | :--- | :--- |
| **Signal Quality** | Meaningful Comment Ratio (> 15 chars, non-spam) | **≥ 85%** |
| **Speed (PH 4G)** | Mobile LCP / INP / API p95 (SG Origin) | **< 1.8s** / **< 150ms** / **< 120ms** |
| **Retention** | D1 / D7 / D30 Cohort Retention | **≥ 55%** / **≥ 40%** / **≥ 22%** |
| **Habit Adoption** | Active Readers Using Wards or Stealth Mode | **≥ 30%** |
| **Safety SLA** | Automated Hash Quarantine / Sev-1 Mod Triage | **< 10s** / **< 15 min** |
| **Sustainability (`v2.0`)** | VIP Conversion Rate / Monthly Churn | **2.5% – 3.5% MAU** / **≤ 7%** |
