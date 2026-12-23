# 05 — UI/UX Design System & Experience Architecture

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Design Philosophy: "Modern Editorial Night-Mode, Not 2010s Forum Clutter"

Legacy PH forums overwhelm users with dense tables, harsh borders, flashing banner ads, and unreadable dark-on-black contrast. KalatPH is designed around **calm, elevated dark-mode ergonomics**, **mobile thumb-zone efficiency**, and **discreet privacy controls**.

### Core Design Tenets
1. **Dark-First Elevated Surfaces:** Designed primarily for evening/night mobile reading using rich layered charcoal & slate surfaces (`#0D0F14` → `#141821` → `#1C2230`) instead of harsh `#000000`. Full high-contrast Light Mode also supported via semantic tokens.
2. **Strict 4pt / 8pt Spacing Grid:** All paddings, gaps, margins, and layout rhythm strictly use `4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`—zero arbitrary magic numbers.
3. **One Primary Visual Anchor & CTA per View:** Clean Gestalt grouping with generous breathing room.
4. **Thumb-Zone Ergonomics:** Primary navigation and frequent actions (Feed, Spaces, Create, Search, Saved/Profile) live in a sticky bottom navigation bar on mobile with ≥ `48×48px` hit targets.
5. **WCAG 2.1 AA Accessibility:** ≥ `4.5:1` contrast for normal body text, ≥ `3:1` for large headings/UI controls, full keyboard navigation, and `prefers-reduced-motion` compliance.

---

## 2. Semantic Color Token System (Dark-First + Light Theme)

> **Rule:** UI components must NEVER reference raw hex codes—only semantic CSS custom properties (`var(--surface-base)`, `var(--text-primary)`, etc.).

| Semantic Token | Dark Mode (Default) | Light Mode | Role & Usage |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#0D0F14` | `#F6F7F9` | Page background canvas |
| `--surface-card` | `#141821` | `#FFFFFF` | Primary thread cards & panels |
| `--surface-elevated` | `#1C2230` | `#F0F2F6` | Modals, popovers, active cards, sticky bars |
| `--border-subtle` | `#262E40` | `#E2E6EE` | 1px card/section dividers |
| `--text-primary` | `#F1F5F9` | `#0F172A` | Headings & primary body copy (Contrast > 12:1) |
| `--text-secondary` | `#A3B1C6` | `#475569` | Metadata, timestamps, secondary text (Contrast > 6.5:1) |
| `--accent-primary` | `#F43F5E` (Warm Crimson/Rose) | `#E11D48` | Single primary CTA, active indicators, brand pulse |
| `--accent-primary-hover` | `#FB7185` | `#BE123C` | Interactive hover/pressed tint |
| `--accent-tonal` | `rgba(244, 63, 94, 0.14)` | `rgba(225, 29, 72, 0.10)` | Secondary chips, active pill backgrounds |
| `--semantic-verified` | `#38BDF8` | `#0284C7` | Verified Creator / Established trust badges |
| `--semantic-vip` | `#F59E0B` | `#D97706` | VIP / Supporter badges |
| `--semantic-success` | `#22C55E` | `#16A34A` | Save confirmations, clean scan states |
| `--semantic-warning` | `#EAB308` | `#CA8A04` | Content warnings, rate-limit nudges |
| `--semantic-danger` | `#EF4444` | `#DC2626` | Reports, destructive actions, bans |

---

## 3. Typography Scale

- **Font Family:** `Plus Jakarta Sans` (Display/UI) + `Inter` (Long-form body legibility) + `JetBrains Mono` (Invite codes, timestamps, mod audit IDs).
- **Responsive Fluid Type Scale & Line Heights:**
  - `Display`: `28px / 34px` (`1.21x`), `700` — Space headers & onboarding
  - `Title`: `20px / 28px` (`1.40x`), `600` — Thread detail title
  - `Headline`: `16px / 22px` (`1.38x`), `600` — Feed card titles & section headers
  - `Body`: `15px / 23px` (`1.53x`), `400` — Thread body & comments (optimal Taglish readability)
  - `Caption / Meta`: `13px / 18px` (`1.38x`), `500` — Author rank, time ago, counts
- **Defensive Truncation:** Thread card titles cap at `2 lines` (`line-clamp-2`), body previews at `3 lines`, usernames truncate cleanly with ellipsis so long handles never break mobile headers.

---

## 4. Signature UX Innovation: "Stealth Mode" (Discreet Browsing)

Filipino users frequently browse on commute, at coffee shops, or shared spaces. Stealth Mode is a **first-class, zero-latency privacy control**:

- **Activation:** Single tap on the header eye/shield icon OR keyboard shortcut `Shift + B` (desktop) / two-finger double-tap (mobile optional).
- **Immediate Effects (< 50ms client-side):**
  1. Applies `backdrop-filter / blur(28px)` + neutral label overlay over all NSFW media thumbnails and inline images (tap individual item to peek temporarily).
  2. Switches `<title>` and `<link rel="icon">` dynamically to a neutral disguise (e.g., `"Workspace Notes — Docs"` with a minimal neutral icon).
  3. Switches feed cards to **Compact Text-Only List Mode** (hides media previews completely while keeping text discussions readable!).
  4. Persisted per-device in `localStorage` and synced optionally to `users.stealth_default`.

---

## 5. Layout Architecture (Responsive 3-Column → Single-Column App Shell)

### Desktop (≥ 1280px)
- **Left Rail (`240px` fixed):** Brand mark, Main Feeds (`Home`, `Hot`, `Fresh`, `Saved`), Pinned Spaces, Stealth Toggle.
- **Center Column (`680px` max, fluid):** Feed sort bar (`Hot | New | Top | Verified`), Space filter chips, Virtualized Thread Stream.
- **Right Rail (`300px` sticky):** User Trust/Rank Progress Card (visual bar toward `Established`), Trending Tags, Quick Rules & Safety Notice (zero pop-up ads!).

### Mobile (< 768px — Primary Experience)
- **Top Compact Header (`56px`):** Space/Feed Switcher dropdown + Search trigger + **Stealth Mode Toggle** + Notification Bell.
- **Main Scrollable Viewport:** Edge-to-edge elevated cards separated by `8px` spacing gaps, virtualized list for 60fps scrolling even with 500+ items loaded.
- **Bottom Navigation Bar (`64px` + safe-area inset):** 5 thumb-friendly `48×48px` targets:
  1. `Feed` (Home)
  2. `Spaces` (Boards/Categories)
  3. `+ Post` (Prominent single primary CTA)
  4. `Inbox` (Notifications + Opt-in DMs)
  5. `Me` (Profile, Bookmarks/"Wards", Rank Progress)

---

## 6. Mandatory 5-State Completeness Matrix

Every data-driven screen and component in KalatPH MUST implement all five UI states:

| Screen / Component | 1. Ideal State | 2. Loading State | 3. Empty State | 4. Error State | 5. Offline / Partial State |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Main / Space Feed** | Virtualized thread cards with BlurHash-to-AVIF progressive images | Exact-geometry shimmer skeleton cards (3–4 cards) | Friendly icon + *"No threads in this filter yet"* + CTA (*"Reset Filters"* or *"Start a Discussion"*) | Plain-language banner (*"Couldn't load feed"*) + Retry button | Subtle top pill (*"Offline — showing cached threads"*) from PWA cache |
| **Thread & Replies** | Rich body + 2-level nested comments + sticky reply composer | Header + body lines + 3 comment skeletons | *"Be the first to share a thoughtful reply"* (reminds users to use Bookmark instead of `"wards"`) | *"Thread unavailable or failed to load"* + Retry / Back to Space | Shows cached thread body; queues reply draft locally until reconnected |
| **Search Overlay** | Instant grouped results (Threads, Spaces, Tags, Creators) | Inline compact row skeletons during >150ms debounce | *"No matches for 'xyz'"* + suggested popular tags & typo correction | *"Search is temporarily unavailable"* + Retry | Falls back to recent local search history & bookmarked threads |
| **Bookmarks ("Wards")** | Organized folders with unread OP-update badges | Grid/list shimmer rows | *"Save threads here instead of commenting 'wards'"* + Explore Feed CTA | Inline error card + Retry | Fully readable offline for saved thread titles/excerpts |
| **Media Uploader** | Thumbnail preview + progress bar + *"EXIF stripped ✓"* badge | Chunked upload progress % + *"Scanning & optimizing..."* step indicator | Drag-drop / tap zone with clear allowed formats & 18+ consent checkbox | Specific actionable error (*"File exceeds 50MB"* / *"Unsupported format"*) + Retry | Pauses upload gracefully and offers Resume when network returns |

---

## 7. Motion & Micro-Interaction Guidelines
- **Duration:** `150ms` for button press/toggle feedback; `220ms` (`cubic-bezier(0.16, 1, 0.3, 1)`) for sheets/drawers/modals; `180ms` ease-in for exits.
- **Optimistic UI:** Upvotes, Bookmarks, and Stealth Mode update UI instantaneously (`0ms` perceived latency) and rollback gracefully with a toast if the API fails.
- **Reduced Motion:** All scale/slide transitions respect `@media (prefers-reduced-motion: reduce)` by degrading to instant opacity cross-fades.
