# 02 — Core Features & Product Requirements (PRD)

> **Planning Baseline:** `v2.0.0` | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

Every core feature below specifies its **target software release**, **Given/When/Then acceptance criteria**, and **explicit out-of-scope boundaries** to keep engineering velocity razor-sharp.

---

## 1. Unified Smart Feed & Space Filtering (`v0.1.0`)

- **Core Behavior:** Users browse a single unified feed (`All Spaces` or filtered by any of the 5 flat Space chips + Flair filter).
- **Sort Modes:**
  - `v0.1.0`: **`Hot`** (time-invariant logarithmic score updated on engagement—zero cron decay drift) and **`New`** (strict keyset cursor chronological).
  - `v0.2.0`: Add **`Top (7d)`**.
- **Acceptance Criteria:**
  - **Given** a user scrolling any Space feed, **When** they reach the bottom of 20 threads, **Then** the next 20 load seamlessly via opaque Base64URL cursor pagination with zero duplicate/skipped rows even if new threads were just published.
  - **Given** a `Newcomer` tapping the `r4r` Space chip, **When** the route resolves, **Then** the API returns `403 FORBIDDEN` (never leaks thread titles/bodies) and the UI displays a clear **3-Gate `Established` Progress Card** explaining how to unlock it.
- **Out of Scope (`v0.1`):** ML "For You" ranking, custom feed builders, nested sub-forums.

---

## 2. Thread Composer & Hybrid 2-Level Discussions (`v0.1.0`)

- **Composer:** Clean Markdown editor + Preview tab, inline spoilers (`||hidden||`), optional Content Warning (`CW`), mandatory Flair selector, up to 5 tags, and a 1-tap **"Post as Throwaway Alias"** toggle in `confessions` (strips real `author_id` from all public DTOs & search).
- **Comments:** Capped at `depth <= 2` (top-level comments + 1 level of replies) so mobile screens never crush text. Includes `Best`, `Newest`, and **`OP Replies Only`** filter tabs.
- **Acceptance Criteria:**
  - **Given** a user submitting Markdown containing `<script>`, `javascript:` links, or external `![](https://...)` images, **When** processed by the server, **Then** unsafe HTML and external images are stripped completely before storing `body_html_safe`.
  - **Given** a `confessions` thread posted with `is_anonymous = true`, **When** any non-staff user fetches the thread, comments, or search results, **Then** the real `author_id` and `username` are completely absent from the JSON payload.
- **Out of Scope (`v0.1`):** TipTap rich WYSIWYG toolbar, Polls (deferred to `v2.0`), server-side draft syncing (localStorage draft only in `v0.1`).

---

## 3. Anti-Spam Wards (Bookmarks) & Low-Effort Reply Guard (`v0.1.0` → `v0.2.0`)

- **1-Tap Wards (`v0.1.0`):** Every thread card and detail header includes an optimistic `Save (Wards)` toggle and `Upvote` button (`0ms` perceived latency).
- **Low-Effort Reply Guard (`v0.1.0`):** Intercepts short comments (`< 10 chars`) matching spam tokens (`ty`, `ts`, `wards`, `bm`, `pasilip`, `pa-bm`, `up`, `salamat`) with a friendly inline nudge: *"Save this thread to Wards or tap Upvote instead—keep the conversation clean!"*
- **OP-Update Alerts (`v0.2.0`):** Bookmarked threads offer a 1-tap **"Notify when OP replies"** bell toggle backed by `idx_bookmarks_op_notify` + `pg-boss` fanout.
- **Acceptance Criteria:**
  - **Given** a logged-in user typing `"wards"` in a thread reply box, **When** they click `Reply`, **Then** the form pauses non-blockingly and presents 1-tap `Save to Wards` and `Upvote` actions (while still allowing them to write a real >10-char comment).
  - **Given** a user who enabled `notify_on_op_post` on a saved story, **When** the thread OP posts a new comment, **Then** the user receives an in-app/SSE notification within 5 seconds without blocking the OP's HTTP request.

---

## 4. 1-Tap Stealth Mode & PH Data-Saver (`v0.1.0` / `v0.2.0`)

- **Stealth Mode (`v0.1.0`):**
  - Triggered via sticky top-bar Shield/Eye icon (`48×48px`), `Shift + B`, or the **"Start in Stealth Mode"** checkbox on the 18+ interstitial gate.
  - Instantly (`< 50ms`) blurs all media (`28px`, tap individual item to peek), collapses cards to Compact Text-Only mode, switches `<title>` and favicon to `"Notes — Workspace"`, and persists in `localStorage` (+ `users.stealth_default` when signed in).
- **Data-Saver Mode (`v0.2.0`):**
  - Loads ultra-light BlurHash + low-res thumbnails on prepaid mobile data; users tap to load full AVIF/WebP resolution.

---

## 5. 3-Gate `Established` Automation & Invite Tree (`v0.2.0`)

- **Automated Promotion:** Whenever a `Newcomer` earns upvotes or logs a daily visit, a lightweight check evaluates the 3 gates (`age >= 7d`, `active_days >= 5`, `net_upvotes >= 15 across >= 3 items`, `0 active strikes`). Upon passing—or upon redeeming a valid Invite Code—`trust_tier` atomically promotes to `Established` and emits a celebratory rank-up notification.
- **Invite Tree & Vouching Accountability:**
  - Registration mode controlled by single feature flag: `invite_only` (`v0.2` Closed Beta) → `invite_fast_track` (`v1.0` Public Launch: open `Newcomer` signup, or Invite Code skips directly to `Established`!).
  - `Established` members earn **1 Invite Code/month** (128-bit CSPRNG, HMAC-hashed, atomic redemption).
  - If an invitee receives a Severity-1/2 permanent ban within 30 days, the inviter's invite generation cools down for 60 days and moderators can view the sibling invite subtree in 1 click.

---

## 6. Taglish Instant Search (`v0.2.0`)

- **Engine (Phase 1):** Powered directly by **PostgreSQL 16 `tsvector('simple')` + `pg_trgm`** behind `SearchPort` (zero Meilisearch operational overhead until >250k threads!).
- **Taglish Normalizer:** Query preprocessor expands high-frequency Filipino/English synonyms (`kwento ↔ story`, `payo ↔ advice`, `hanap ↔ r4r`, `manila ↔ ncr`) before hitting Postgres.
- **UX:** Command Palette (`Ctrl+K` / `/`) + mobile search overlay with `300ms` debounce, `AbortController`, and facet pills (`Space`, `Flair`, `Tags`).

---

## 7. Native Media Pipeline, Verified Creators & Safe DMs (`v0.2.0` → `v1.0.0`)

- **Native Image Pipeline (`v0.2.0`):** Direct presigned S3 upload to private Quarantine bucket → `pg-boss` worker verifies magic bytes, strips 100% EXIF/GPS/XMP via `sharp`, checks SHA-256 & PDQ `BIT(256)` against `blocked_media_hashes`, generates AVIF/WebP + BlurHash → publishes to Public bucket. *(Raster images only ≤ 10MB; no SVG; no real-person explicit media until `v1.0` KYC!)*
- **Verified Creator Onboarding & Public CDN (`v1.0.0`):** Isolated 3rd-party 18+ KYC vendor unlocks real-person explicit media in `originals`, backed by external CSAM/NCII hash scanning (`HashScannerPort`) and BunnyCDN Manila/SG signed URLs.
- **Safe Opt-In DMs (`v1.0.0`):** `Established+` initiation only, default `dm_policy = 'established_only'`, Message Requests sandbox with **server-enforced rejection** of URLs, phone numbers, and media until accepted, daily new-conversation cap (5/day), and 1-tap `Block & Report`.

---

## 8. Ethical Creator & VIP Monetization (`v2.0.0`)

- **VIP Supporter (`₱149/mo` | `₱399/qtr` | `₱1,399/yr`):** Orthogonal entitlement unlocking 1080p HD playback, unlimited Wards folders, custom Stealth disguise packs, and cosmetic supporter badge.
- **Verified Creator Studio:** Multi-part Series/Chapters, Supporter-gated posts/collections, 1-tap tipping (`₱50–₱500`), dynamic anti-leak watermark overlay, 14-day chargeback escrow, and privacy-preserving analytics.
- **Short Video / HLS Transcoding (`v2.0.0`):** Unlocked once VIP/Creator revenue offsets FFmpeg worker and bandwidth cost.
