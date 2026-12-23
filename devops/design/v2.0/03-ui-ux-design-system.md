# 03 — UI/UX Design System & Experience Architecture

> **Planning Baseline:** `v2.0.0` | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

---

## 1. Visual Philosophy: "Calm Elevated Night-Mode, App-Grade Speed"

KalatPH feels like a crafted modern mobile reading & community app—never a dense 2012 PHP forum.

### Non-Negotiable UI Rules
1. **Dark-First Focus (`v0.1`–`v0.2` Dark-Only → `v1.0` Light Toggle):** Ship one **flawless elevated dark theme** first (`#0D0F14` → `#141821` → `#1C2230`, never harsh `#000000`). Because every component consumes semantic CSS variables, adding Light Mode in `v1.0` requires zero component rewrites.
2. **Strict 4pt / 8pt Spacing Scale:** Every margin, padding, gap, and size strictly uses `4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`—zero arbitrary magic numbers.
3. **Zero Raw Hex in Components:** Components strictly reference semantic tokens (`var(--surface-card)`, `var(--text-primary)`, etc.).
4. **Thumb-Zone Mobile Ergonomics:** All interactive controls meet ≥ `48×48px` hit targets; primary navigation lives in a sticky bottom bar on mobile; single primary CTA per view.
5. **WCAG 2.1 AA Contrast & Reduced Motion:** ≥ `4.5:1` contrast for body/caption text, ≥ `3:1` for large headings/controls, full keyboard focus rings, and `prefers-reduced-motion` compliance.

---

## 2. Semantic Design Tokens

| Semantic Token | Dark Mode (Default `v0.1+`) | Light Mode (`v1.0+`) | Usage |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#0D0F14` | `#F6F7F9` | Page canvas background |
| `--surface-card` | `#141821` | `#FFFFFF` | Thread cards, panels |
| `--surface-elevated` | `#1C2230` | `#F0F2F6` | Sticky bars, drawers, modals |
| `--border-subtle` | `#262E40` | `#E2E6EE` | 1px dividers |
| `--text-primary` | `#F1F5F9` | `#0F172A` | Titles & body text (> 12:1 contrast) |
| `--text-secondary` | `#A3B1C6` | `#475569` | Timestamps, meta (> 6.5:1 contrast) |
| `--accent-primary` | `#F43F5E` | `#E11D48` | Single primary CTA, active indicators |
| `--accent-primary-hover` | `#FB7185` | `#BE123C` | Hover/pressed state |
| `--accent-tonal` | `rgba(244, 63, 94, 0.14)` | `rgba(225, 29, 72, 0.10)` | Active filter chips |
| `--semantic-verified` | `#38BDF8` | `#0284C7` | Verified Creator & Established badges |
| `--semantic-vip` | `#F59E0B` | `#D97706` | VIP Supporter badge (`v2.0`) |
| `--semantic-success` | `#22C55E` | `#16A34A` | Save/Wards & EXIF-strip confirmation |
| `--semantic-warning` | `#EAB308` | `#CA8A04` | Content Warnings, spam guard nudges |
| `--semantic-danger` | `#EF4444` | `#DC2626` | Reports, bans, destructive actions |

---

## 3. Typography & Defensive Truncation

- **Fonts:** `Plus Jakarta Sans` (UI/Headings), `Inter` (Body legibility), `JetBrains Mono` (Invite codes, timestamps, case codes).
- **Scale:** Display `28/34px (700)` · Title `20/28px (600)` · Headline `16/22px (600)` · Body `15/23px (400)` · Caption `13/18px (500)`.
- **Overflow Protection:** Feed card titles cap at `line-clamp-2`, body excerpts at `line-clamp-3`, usernames/flairs use `truncate` so long Taglish handles never overflow at `360px` viewport width or `200%` text scaling.

---

## 4. Responsive App Shell & Privacy Controls

### Mobile Shell (< 768px — Primary Experience)
- **Top Bar (`56px`):** Brand/Feed title · Search trigger · **1-Tap Stealth Shield** (`48×48px`) · Notifications bell.
- **Space Filter Strip:** Horizontal scrollable pill strip showing the **5 flat Spaces** (`All`, `Tambayan`, `Confessions`, `Ask & Advice`, `Originals`, `R4R`).
- **Virtualized Feed Viewport:** Elevated cards with `8px` spacing gaps, 60fps scrolling, BlurHash→AVIF progressive images.
- **Sticky Bottom Nav (`64px` + safe-area):** `Feed` · `Spaces` · **`+ Post`** (primary CTA) · `Wards` · `Me`.

### Desktop Shell (≥ 1280px)
- **Left Rail (`240px`):** Main feeds (`Hot`, `New`, `Wards`), the 5 Spaces, Stealth Mode toggle.
- **Center Stream (`680px` max):** Sort bar, Flair chips, Virtualized Thread Stream.
- **Right Rail (`300px` sticky):** Transparent **3-Gate `Established` Progress Card** (for Newcomers), Weekly Ritual Spotlight, Quick Rules & `/takedown` link.

### Stealth Mode & PH Data-Saver UX
- **Zero-Hydration-Flash Stealth:** Inline tiny blocking script in `<head>` reads `localStorage.kalat_stealth` before first paint and applies `data-stealth="true"` on `<html>` so explicit thumbnails NEVER flash for even 1 frame on reload!
- **Start in Stealth:** Checkbox directly on the 18+ interstitial gate for safe public-transit entry.
- **Data-Saver (`v0.2`):** Optional header/settings toggle serving lightweight thumbnails on 4G; tap to load full AVIF.

---

## 5. Mandatory 5-State Completeness Matrix

Every screen MUST ship all five states before `kalatph-ui-auditor` signs off:

| View | 1. Ideal | 2. Loading (Skeleton) | 3. Empty | 4. Error | 5. Offline / Partial |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Feed** | Virtualized cards + optimistic Upvote/Wards | 3–4 exact-geometry shimmer cards | Icon + *"No threads match this filter"* + `Reset Filters` / `Start Thread` CTA | *"Couldn't load feed"* + `Retry` button | Top subtle pill (*"Offline — showing cached threads"*) |
| **Thread** | Body + 2-level comments + sticky reply bar | Title + body lines + 3 comment skeletons | *"Be the first to share a real reply (use Wards to bookmark!)"* | *"Thread unavailable"* + `Retry` / `Back` | Cached thread body + local unsent reply draft preserved |
| **Wards** | Saved threads + OP-update unread dots | Compact list shimmer rows | *"Tap Wards on any thread to save it here instead of commenting 'bm'"* + `Explore Feed` CTA | Inline error card + `Retry` | Offline-readable saved titles & excerpts (`v1.0` PWA) |
| **Search (`v0.2`)** | Grouped Threads & Tags with highlighted matches | Compact row skeletons after `300ms` debounce | *"No matches for 'xyz'"* + suggested popular flairs | *"Search temporarily unavailable"* + `Retry` | Falls back to recent local searches & saved Wards |
| **Uploader (`v0.2`)** | Preview + *"EXIF stripped ✓"* badge | Chunked upload % + *"Scanning & optimizing..."* | Dropzone with 10MB raster limit + 18+ consent attestation checkbox | Actionable message (*"Max 10MB"* / *"JPG/PNG/WebP only"*) + `Retry` | Graceful pause + `Resume` on reconnect |

---

## 6. Motion & Interaction Budget
- **Micro-feedback:** `150ms` press/toggle transitions; `220ms` (`cubic-bezier(0.16, 1, 0.3, 1)`) drawers/modals; `180ms` exits.
- **Optimistic UI:** Upvotes, Wards, and Stealth Mode update in `0ms` with automatic toast rollback on API error.
- **Initial JS Budget:** `< 150KB` gzipped first-load JS for sub-1.8s LCP on PH 4G.
