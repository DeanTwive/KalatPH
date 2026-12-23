# 07 — Detailed Feature Specifications

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Unified Smart Feed & Spaces Architecture

### 1.1 Spaces (Replaces Clunky Nested Sub-Forums)
Instead of 40 deeply nested XenForo boards, KalatPH organizes content into **8–12 crisp top-level Spaces** enhanced by **Mandatory Flairs + Flexible Tags**:

| Space Slug | Focus | Access Level | Notes |
| :--- | :--- | :--- | :--- |
| `general-tambayan` | Casual mature banter, daily check-ins, polls | Public (18+) | Welcomes newcomers; builds early community warmth |
| `confessions` | Anonymous-toggle or alias candid stories & vents | Public (18+) | Supports optional "Throwaway Alias" per thread |
| `discussions-qa` | Sex-ed, relationships, health, honest advice | Public (18+) | Best-answer pinning + helpfulness karma bonus |
| `creative-hub` | Original erotica/stories, illustrations, digital art | Public (18+) | Chapter/series linking + rich typography reader mode |
| `verified-creators` | Verified original Filipino creators & showcases | Established+ (or Preview) | Strictly verified 18+ consent badge required to post |
| `r4r-meetups` | Consensual adult connections (filtered by region/flair) | Established+ | Strict anti-scam/anti-dox rules + region flairs (`NCR`, `Cebu`, `Davao`, etc.) |
| `curated-reviews` | Reviews of venues, wellness products, apps, books | Public (18+) | Structured rating cards |
| `meta-support` | Announcements, changelog, feature requests, appeals | Public (18+) | Transparent governance & community roadmap voting |

### 1.2 Feed Ranking Algorithm (`Hot Score`)
Replaces legacy "last-reply bump" (where a single `"up"` or `"wards"` reply unfairly hijacks page 1):

$$\text{HotScore} = \frac{\log_{10}(\max(1, \text{WeightedUpvotes} + 0.5 \cdot \text{MeaningfulComments} + 1.5 \cdot \text{Bookmarks}))}{(\text{AgeHours} + 2)^{1.5}}$$

- **Anti-Gaming:** Only upvotes from `member+` accounts carry full weight; `newcomer` votes carry `0.25x` weight until trust score matures.
- **Sort Modes:** `Hot` (default), `New`, `Top (24h / 7d / 30d / All)`, `Rising` (high velocity in last 2 hours), `Verified Only`.

---

## 2. Thread Composer & Hybrid Discussion Experience

### 2.1 Modern Editor (No More Raw BBCode)
- Clean **Markdown + Rich WYSIWYG toggle** (TipTap / ProseMirror) with:
  - Inline spoilers (`||hidden text||`) & Content Warning tags (`[CW: ...]`)
  - Drag-and-drop / paste native media upload with live EXIF-strip confirmation
  - Built-in **Polls** (single/multi-choice, vote-to-see-results, expiry timer)
  - Auto-saved local & server drafts every 10 seconds

### 2.2 Hybrid 2-Level Threaded Replies
- Top-level comments + 1 level of indented child replies (capped at `depth = 2` so mobile screens never crush text into 3-word vertical columns!).
- **Quick Filters on Every Thread:**
  - `Best` (wilson-score weighted) | `Newest` | `Oldest` | `OP Replies Only` (huge UX upgrade for story/Q&A threads!).
- **Spam Reply Guard:** Inline non-blocking helper catches `< 10 char` spam replies (`wards`, `bm`, `ty ts`, `pasilip`) and offers one-tap `Bookmark + Notify on OP Update` or `Upvote` instead.

---

## 3. Reputation, Ranks & Invite Tree System

### 3.1 Earned Rank Progression (Transparent Progress UI)
Users can always inspect their exact progress bar on their profile—no opaque forum mystery:

| Rank | Requirements | Key Unlocks |
| :--- | :--- | :--- |
| **Newcomer** | 18+ confirmed + email verified (or invite claimed) | Browse public spaces, upvote (0.25x weight), bookmark, post limited comments (max 10/day) |
| **Member** | ≥ 3 days old + ≥ 20 threads read + ≥ 3 meaningful comments + 0 strikes | Create threads in public spaces, full upvote weight, polls, custom bookmark folders |
| **Established** | ≥ 14 days old + Trust Score ≥ 100 (received upvotes + consistent visits) + 0 active strikes | Access `Established+` spaces, unlock `r4r-meetups`, send DM requests, generate **1 invite code / month** |
| **Contributor** | ≥ 60 days old + Trust Score ≥ 500 + ≥ 10 high-signal threads/guides | Custom flair, higher upload quotas, **3 invite codes / month**, beta feature access |
| **Verified Creator** | Passed privacy-preserving 18+ identity & consent verification | Blue/Cyan Verified badge, post in `verified-creators`, creator portfolio & collections, eligible for v2.0 monetization |
| **VIP Supporter** | Active supporter subscription (orthogonal to Trust Rank—cannot buy immunity from rules!) | Ad-free/patron badge, custom profile theme/banner, larger bookmark folders, higher media HD bitrate, priority support |

### 3.2 Controlled Invite Tree (Anti-Spam Growth Valve)
- Registration Mode is **dynamically switchable by Admins** via feature flag:
  1. `invite_only` (early beta / high-spam defense)
  2. `open_with_probation` (open sign-up, newcomers start restricted until earning `Member/Established`)
  3. `invite_fast_track` *(Recommended Default for v1.0)*: Anyone 18+ can join as `Newcomer`, OR joining with a valid Invite Code skips straight to `Member` status!
- **Vouching Accountability:** If an invitee is permanently banned for Severity-1/2 abuse within 30 days, the inviter loses `25` trust points and their invite generation is cooled down for 60 days.

---

## 4. Taglish-Aware Instant Search (Meilisearch)

Legacy forum search fails Filipino users because posts mix English, Tagalog, and slang. KalatPH configures Meilisearch with:
- **Curated Taglish Synonym Dictionary** (e.g., `kwento ↔ story`, `payo ↔ advice`, `hanap ↔ looking for`, `manila ↔ ncr ↔ metro manila`).
- **Typo Tolerance:** Enabled on 4+ character tokens (`1` typo for 4–8 chars, `2` typos for 9+ chars).
- **Rich Facets:** Filter simultaneously by `space`, `flair`, `tags`, `has_media`, `is_verified_author`, `date_range`, and `sort`.
- **Keyboard-First Command Palette (`Ctrl+K` / `/`):** Instant jump to Spaces, Tags, Creators, or Threads.

---

## 5. Bookmarks ("Wards") & Notifications

- **Folders + Update Subscriptions:** Users can organize saved threads into private folders (e.g., *"Read Later"*, *"Favorites"*) and toggle **"Notify me when OP updates"** — completely eliminating `"wards"` comment clutter.
- **Granular Notification Controls:** In-app real-time badge + optional Web Push (PWA) with **Discreet Push Mode** enabled by default (push notification reads `"New activity in your workspace"` instead of revealing explicit titles on a user's lock screen!).

---

## 6. Creator & VIP Ecosystem (Planned for `v2.0`)

- **Zero-Pop-Up Monetization:** Strictly no malicious pop-unders, fake download buttons, or intrusive overlays.
- **Platform VIP Membership:** Cosmetic perks, HD video playback, custom bookmark limits, stealth icon packs, supporter badge.
- **Creator Collections & Tips:** Verified creators can publish multi-part series, optional supporter-only bonus chapters/albums, and receive tips via adult-compliant payment rails (escrow/payout hold to prevent chargeback fraud).
