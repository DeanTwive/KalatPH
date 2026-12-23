# 06 — Trust, Safety & Legal Compliance Blueprint

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Why Trust & Safety Is KalatPH's #1 Competitive Moat

Most underground 18+ forums eventually collapse due to:
1. **Non-Consensual Intimate Imagery (NCII / "leaks")** leading to severe harm, criminal liability, and ISP/domain takedowns.
2. **Zero protection against CSAM / underage exposure**, triggering immediate infrastructure termination and prosecution.
3. **Rampant scammers, catfishers, and doxxers** driving away genuine members and creators.

KalatPH treats **Trust, Consent, and Safety as core Tier-0 architecture**, not a bolt-on moderation tab.

---

## 2. Legal & Regulatory Compliance Baseline (Philippines & International)

> *Note: This architectural checklist must be reviewed by qualified Philippine & international cyber/media legal counsel prior to public launch (`v1.0`).*

| Law / Standard | Scope | KalatPH Technical & Operational Controls |
| :--- | :--- | :--- |
| **RA 9995** *(Anti-Photo and Video Voyeurism Act of 2009, PH)* | Prohibits sharing intimate photos/videos without consent of the depicted person(s) | Mandatory consent attestation on upload; **Verified Creator** requirement for real-person explicit media; rapid NCII takedown portal (accessible **without** needing an account); permanent perceptual-hash blacklisting (`blocked_media_hashes`). |
| **RA 11930** *(Anti-OSAEC & Anti-CSAEM Act, PH)* & Global CSAM Laws | Strict zero-tolerance criminal liability for any minor exploitation material | **Automated pre-publish hash scanning** (PhotoDNA / Thorn Safer / NCMEC integration); instant quarantine + zero-storage hard purge + mandatory statutory reporting workflow; strict 18+ verification for all creators. |
| **RA 10173** *(Data Privacy Act of 2012, PH)* | Protection of user personal information & KYC data | Data minimization (members only need alias + encrypted email); creator KYC handled via isolated 3rd-party privacy-preserving verification vendor (KalatPH stores only a verification token + `age_verified=true`, never raw government IDs in main DB!); automated EXIF/GPS stripping on every upload. |
| **RA 10175** *(Cybercrime Prevention Act, PH)* & DMCA | Defamation, doxxing, copyright infringement | Anti-doxxing regex/entity filters (blocks phone numbers, real addresses, FB profile links in sensitive boards); dedicated `/takedown` DMCA & privacy removal endpoint with < 24h SLA. |
| **18+ Age Assurance** | Preventing minors from accessing adult spaces | Mandatory hard interstitial 18+ age gate on first visit, `RTA` (`Rating: RTA-5042-1996-1400-1577-RTA`) HTML meta tag for parental-control filters, `robots.txt` / no-index on NSFW media routes, and future-ready pluggable age-verification adapter. |

---

## 3. Defense-in-Depth Safety Architecture

### Layer 1: Preventive Gates (Before Content Exists)
- **Age Gate + RTA Meta Tag:** `<meta name="RATING" content="RTA-5042-1996-1400-1577-RTA" />` on all pages so device/router parental filters automatically protect minors.
- **Permission Tiering for Media:**
  - `Newcomer` accounts **cannot** upload images/videos or send DMs.
  - Only `Established` or `Verified Creator` accounts can upload original media; explicit real-person self-media requires `Verified Creator` status (18+ ID + liveness check via isolated verification vendor).
- **Zero-EXIF Mandatory Processing:** Every image/video is re-encoded server-side (`sharp` / `ffmpeg`) stripping GPS coordinates, device serials, timestamps, and ICC/XMP metadata.

### Layer 2: Automated Pre-Publish & Real-Time Scanning
- **Hash-Matching Pipeline:** Every uploaded file is checked against:
  1. Internal `blocked_media_hashes` (previously removed NCII/DMCA hashes — stops re-uploads instantly!).
  2. External CSAM/NCII hash databases (PhotoDNA / StopNCII.org hash partnership).
- **Anti-Doxxing & Anti-Scam Text Scanner:** Flags posts/DMs containing Philippine mobile numbers (`09xx` / `+639xx`), GCash account solicitation patterns in non-authorized boards, Telegram/external phishing links, or real-name doxxing patterns for automated hold.
- **Anti-Bot & Brigading Protection:** Cloudflare Turnstile (or self-hosted Altcha PoW) on sign-up and burst posting; Redis sliding-window velocity limits.

### Layer 3: Community & Public Reporting
- **One-Tap Contextual Reporting:** Available on every thread, comment, profile, and DM with structured severity tiers:
  - **Severity 1 (Critical — Auto-Quarantine on Threshold / Instant Alert):** Suspected underage/CSAM, Non-consensual leak (NCII), Doxxing/real identity exposure.
  - **Severity 2 (High — < 1h SLA):** Scamming, impersonation, harassment/threats.
  - **Severity 3 (Medium — < 12h SLA):** Unmarked content warnings, wrong Space, copyright/repost without credit.
  - **Severity 4 (Low — Automated/Community):** Low-effort spam (`ty ts / wards`), off-topic derailment.
- **Public Non-Member Takedown Portal (`/takedown`):** Anyone (even without an account) can submit an NCII, privacy, or DMCA removal request with URL/hash; triggers immediate temporary hide pending rapid mod verification.

### Layer 4: Moderator Workbench & Invite-Tree Accountability
- **Keyboard-First Mod Queue:** Sorted strictly by `severity ASC, created_at ASC`. Mods can `Approve`, `Quarantine`, `Hard Purge + Hash Block`, `Shadow-Ban`, or `Nuke Invite Subtree` with mandatory reason codes.
- **Two-Person Rule for Sensitive Actions:** Unbanning a Severity-1 ban or exporting any legal compliance log requires Admin + Audit Trail entry.
- **Mod Safety & Well-Being:** Mod queue displays **blurred thumbnails by default** with click-to-reveal and grayscale preview options to minimize moderator exposure fatigue.

---

## 4. Anti-Scam & DM Safety Controls
- **Default-Closed DMs:** New accounts have DMs defaulted to `established_only` (can tighten to `mutuals` or `nobody`).
- **First-Message Request Sandbox:** Messages from non-mutuals land in a **Message Requests** folder with media auto-blurred and links unclickable until accepted.
- **No Unsolicited Solicitation:** Strict policy against unverified escort/scam/crypto-drain DMs with instant one-tap `Report & Block`.
