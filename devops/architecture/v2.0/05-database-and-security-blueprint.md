# 05 — Hardened Database Schema & Trust/Safety Blueprint

> **Planning Baseline:** `v2.0.0` | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

This document merges the **refined PostgreSQL 16 schema** with **10 critical security & compliance hardening fixes** identified during the `v1.0` security audit—delivering an ironclad Day-1 defense that stays simple for a lean team to build and operate.

---

## 1. Day-1 Non-Negotiables vs. Scale-Up Safety Adapters

| Layer | **Tier 1: Day-1 Non-Negotiable (`v0.1` / `v0.2`)** | **Tier 2: Scale-Up Adapters (`v1.0+` / `v2.0+`)** |
| :--- | :--- | :--- |
| **18+ Age Assurance & Metadata** | Server-enforced Next.js middleware 18+ gate (`kalat_age_ok=1`) + `<meta name="RATING" content="RTA-5042-1996-1400-1577-RTA" />` + `X-Robots-Tag: noindex, nofollow` on NSFW routes + **strictly SFW-only OpenGraph cards**. | Pluggable zero-knowledge/regulatory age-verification adapter (`v2.0+`) if statutory rules evolve. |
| **Auth, Sessions & RBAC** | Argon2id passwords; `__Host-kalat_sid` (`HttpOnly; Secure; SameSite=Lax`) backed by `sessions.token_hash`; strict `Origin` CSRF validation; orthogonal `trust_tier`, `role`, `is_verified_creator`; keyed `email_hmac` + key-versioned AES-256-GCM; synchronous session revocation on ban. | TOTP 2FA (`v1.0`) + optional WebAuthn Passkeys (`v2.0`). |
| **XSS & IP-Grabber Defense** | Server-side strict allowlist Markdown sanitizer (`body_html_safe`); **zero external `<img>` embeds** (blocks IP-grabber tracking pixels); `https:`-only links (`rel="noopener noreferrer ugc nofollow"`); strict `CSP` + **`Referrer-Policy: no-referrer`** + `HSTS`. | Automated periodic re-sanitization via `render_version` column. |
| **Media & Consent Safety** | **Newcomers are strictly text-only.** Day-1 media (`v0.2` for `Established+`) permits **raster images only** (`jpg/png/webp`, ≤ 10MB, no SVG, `limitInputPixels: 25M`), **strictly prohibiting real-person explicit media** until `v1.0` KYC. Mandatory **Quarantine (24h auto-expire) → Magic-Byte Check → Authoritative SHA-256 & PDQ `BIT(256)` Hamming Match → 100% `sharp` EXIF/GPS Strip → Signed CDN URL**. | Isolated 3rd-party **18+ KYC Vendor** (`v1.0`, zero raw IDs stored) unlocking `originals` real-person media; external **PhotoDNA / StopNCII / NCMEC** API wired into `HashScannerPort`; sandboxed FFmpeg HLS container (`v2.0`). |
| **Takedown & Legal Escalation** | Account-free **`/takedown` portal** backed by dedicated `takedown_requests` table + Turnstile/Altcha PoW + IP-hash rate limit + **auto-hide circuit breaker** (auto-hides NCII media claims only; < 15m/24h SLA). Hard-purge deletes S3 objects + CDN cache + inserts SHA-256/PDQ blocklist + preserves non-media forensic log in `legal_escalations` (RA 11930 compliant). | Automated StopNCII hash feed sync + two-person admin approval for Severity-1 unbans or legal exports. |
| **Privacy & Anti-Abuse (RA 10173)** | Pino/Sentry PII scrubbing; daily rotating salted `ip_daily_hash` (max 30d retention); Day-1 **Self-Service Account Erasure/Anonymization**; `user_blocks` table; anti-doxxing regex soft-hold (`09xx` / `+639xx` / social URLs); DB-enforced append-only `mod_audit_logs` (`REVOKE UPDATE, DELETE`); 128-bit atomic invite codes (no unauthenticated check oracle). | Safe DMs (`v1.0`: `established`-only initiation, server-rejected links/media in `pending` requests, 5/day cap); automated brigade slowmode (`v2.0`). |

---

## 2. Philippine & International Legal Alignment Checklist

| Regulation | Core Requirement | KalatPH Technical Control |
| :--- | :--- | :--- |
| **RA 9995** *(Anti-Photo & Video Voyeurism Act, PH)* | Zero non-consensual intimate imagery (NCII) | Mandatory Verified Creator KYC for real-person explicit media; account-free `/takedown`; permanent SHA-256 + PDQ `BIT(256)` Hamming (`<= 31` bits) blocklist stopping cropped/re-saved re-uploads. |
| **RA 11930** *(Anti-OSAEC & Anti-CSAEM Act, PH)* | Zero minor exploitation material + mandatory statutory reporting | Pre-publish Quarantine hash scanning; **immediate hard-purge of illegal media bytes** while preserving **non-media forensic metadata** (`user_id`, `ip_daily_hash`, `sha256`, timestamps) in restricted `legal_escalations` for PNP-ACG / DOJ-OOC / NCMEC reporting. |
| **RA 10173** *(Data Privacy Act, PH)* & NPC Circular 16-03 | PII minimization, security, Right to Erasure, 72h breach notice | Alias-only accounts; keyed `email_hmac` + encrypted email; zero raw KYC IDs in main DB; 100% EXIF/GPS strip; self-service account erasure; DPO contact (`dpo@kalatph.com`). |
| **RA 10175** *(Cybercrime Act, PH)* & DMCA | Anti-doxxing & copyright safe harbor | Anti-doxxing soft-hold filters, zero external image IP-grabbers, `takedown_requests` portal with < 24h SLA. |

---

## 3. Hardened PostgreSQL 16 Schema (Phase 1 — 14 Core Tables)

All tables use **application-generated UUIDv7** primary keys (non-enumerable + B-Tree sequential locality), **strict cursor-based pagination** (zero `OFFSET`), and **zero unused extensions** (`pg_trgm` only; `ltree` dropped).

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. USERS (Orthogonal trust_tier + role + verified flag; keyed HMAC email; soft delete)
CREATE TABLE users (
  id                  UUID PRIMARY KEY,
  username            VARCHAR(24) NOT NULL,
  username_lower      VARCHAR(24) GENERATED ALWAYS AS (LOWER(username)) STORED,
  display_name        VARCHAR(40) NOT NULL,
  email_hmac          CHAR(64) NOT NULL,                     -- HMAC-SHA256(EMAIL_PEPPER, lower(email))
  email_encrypted     BYTEA NOT NULL,                        -- AES-256-GCM ciphertext
  email_key_version   SMALLINT NOT NULL DEFAULT 1,           -- Enables zero-downtime key rotation
  email_verified_at   TIMESTAMPTZ,
  password_hash       TEXT,                                  -- Argon2id
  trust_tier          SMALLINT NOT NULL DEFAULT 0 CHECK (trust_tier BETWEEN 0 AND 1),
  -- 0 = newcomer, 1 = established (orthogonal to staff role, KYC, and VIP!)
  role                VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  is_verified_creator BOOLEAN NOT NULL DEFAULT FALSE,
  active_days_count   INTEGER NOT NULL DEFAULT 0,
  net_upvotes_count   INTEGER NOT NULL DEFAULT 0,
  invited_by_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  invite_code_id      UUID,                                  -- FK added below
  invite_depth        SMALLINT NOT NULL DEFAULT 0,
  age_confirmed_at    TIMESTAMPTZ NOT NULL,
  dm_policy           VARCHAR(20) NOT NULL DEFAULT 'established_only'
                      CHECK (dm_policy IN ('everyone', 'established_only', 'mutuals', 'nobody')),
  stealth_default     BOOLEAN NOT NULL DEFAULT FALSE,
  shadow_banned_at    TIMESTAMPTZ,
  suspended_until     TIMESTAMPTZ,
  banned_at           TIMESTAMPTZ,
  deleted_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_users_username_lower ON users (username_lower) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_users_email_hmac ON users (email_hmac) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_invited_by ON users (invited_by_id) WHERE invited_by_id IS NOT NULL;

-- 2. SESSIONS & AUTH TOKENS (Instant revocation on ban; replaces Redis in Phase 1)
CREATE TABLE sessions (
  id                  UUID PRIMARY KEY,
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash          CHAR(64) UNIQUE NOT NULL,              -- SHA-256 of 256-bit cookie token
  ip_daily_hash       CHAR(64),                              -- Rotating daily salted hash (purged at 30d)
  user_agent_hash     CHAR(64),
  expires_at          TIMESTAMPTZ NOT NULL,
  last_active_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_user_active ON sessions (user_id) WHERE revoked_at IS NULL;
CREATE INDEX idx_sessions_expires ON sessions (expires_at);

CREATE TABLE auth_tokens (
  id                  UUID PRIMARY KEY,
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose             VARCHAR(24) NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
  code_hash           CHAR(64) NOT NULL,
  attempts            SMALLINT NOT NULL DEFAULT 0,
  expires_at          TIMESTAMPTZ NOT NULL,
  consumed_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_auth_tokens_lookup ON auth_tokens (user_id, purpose, created_at DESC) WHERE consumed_at IS NULL;

-- 3. INVITE CODES (128-bit HMAC-hashed; atomic race-safe multi-use)
CREATE TABLE invite_codes (
  id                  UUID PRIMARY KEY,
  code_hash           CHAR(64) UNIQUE NOT NULL,
  issuer_id           UUID NOT NULL REFERENCES users(id),
  max_uses            SMALLINT NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  uses_count          SMALLINT NOT NULL DEFAULT 0 CHECK (uses_count <= max_uses),
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_invite_codes_issuer ON invite_codes (issuer_id, created_at DESC);
ALTER TABLE users ADD CONSTRAINT fk_users_invite_code FOREIGN KEY (invite_code_id) REFERENCES invite_codes(id);

-- 4. SPACES (5 Flat Launch Spaces — Zero Nesting)
CREATE TABLE spaces (
  id                  UUID PRIMARY KEY,
  slug                VARCHAR(48) UNIQUE NOT NULL,
  name                VARCHAR(64) NOT NULL,
  description         TEXT NOT NULL,
  min_read_tier       SMALLINT NOT NULL DEFAULT 0 CHECK (min_read_tier BETWEEN 0 AND 1),
  min_post_tier       SMALLINT NOT NULL DEFAULT 0 CHECK (min_post_tier BETWEEN 0 AND 1),
  is_nsfw_media       BOOLEAN NOT NULL DEFAULT TRUE,
  allowed_flairs      TEXT[] NOT NULL DEFAULT '{}',
  sort_order          SMALLINT NOT NULL DEFAULT 0,
  rules_markdown      TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. THREADS (Time-invariant hot_score + PG Taglish FTS/trgm + Anonymous Confessions)
CREATE TABLE threads (
  id                  UUID PRIMARY KEY,
  space_id            UUID NOT NULL REFERENCES spaces(id),
  author_id           UUID NOT NULL REFERENCES users(id),
  is_anonymous        BOOLEAN NOT NULL DEFAULT FALSE,        -- Strips real author from non-staff DTOs & search
  anon_alias          VARCHAR(32),
  slug                VARCHAR(120) NOT NULL,
  title               VARCHAR(180) NOT NULL,
  body_markdown       TEXT NOT NULL,
  body_html_safe      TEXT NOT NULL,                         -- Pre-sanitized; ZERO external <img> tags
  render_version      SMALLINT NOT NULL DEFAULT 1,
  content_warning     VARCHAR(64),
  flair               VARCHAR(32) NOT NULL,
  tags                TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 5),
  is_pinned           BOOLEAN NOT NULL DEFAULT FALSE,
  is_locked           BOOLEAN NOT NULL DEFAULT FALSE,
  status              VARCHAR(20) NOT NULL DEFAULT 'published'
                      CHECK (status IN ('draft', 'pending_scan', 'published', 'quarantined', 'removed')),
  upvotes_count       INTEGER NOT NULL DEFAULT 0,
  comments_count      INTEGER NOT NULL DEFAULT 0,
  bookmarks_count     INTEGER NOT NULL DEFAULT 0,
  hot_score           DOUBLE PRECISION NOT NULL DEFAULT 0,
  search_tsv          TSVECTOR GENERATED ALWAYS AS (
                        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                        setweight(to_tsvector('simple', coalesce(flair, '')), 'B') ||
                        setweight(to_tsvector('simple', coalesce(body_markdown, '')), 'C')
                      ) STORED,
  last_activity_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);
CREATE INDEX idx_threads_space_hot ON threads (space_id, is_pinned DESC, hot_score DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_global_hot ON threads (hot_score DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_space_new ON threads (space_id, created_at DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_author ON threads (author_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_threads_search_tsv ON threads USING GIN (search_tsv) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_title_trgm ON threads USING GIN (title gin_trgm_ops) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_tags ON threads USING GIN (tags) WHERE status = 'published' AND deleted_at IS NULL;

-- 6. COMMENTS (2-level root_id + replies_count + zero-N+1 batch index)
CREATE TABLE comments (
  id                  UUID PRIMARY KEY,
  thread_id           UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  author_id           UUID NOT NULL REFERENCES users(id),
  is_anonymous        BOOLEAN NOT NULL DEFAULT FALSE,
  anon_alias          VARCHAR(32),
  parent_id           UUID REFERENCES comments(id),
  root_id             UUID REFERENCES comments(id),
  depth               SMALLINT NOT NULL DEFAULT 0 CHECK (depth BETWEEN 0 AND 2),
  body_markdown       TEXT NOT NULL,
  body_html_safe      TEXT NOT NULL,
  render_version      SMALLINT NOT NULL DEFAULT 1,
  upvotes_count       INTEGER NOT NULL DEFAULT 0,
  replies_count       INTEGER NOT NULL DEFAULT 0,
  is_op_reply         BOOLEAN NOT NULL DEFAULT FALSE,
  status              VARCHAR(20) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'quarantined', 'removed')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);
CREATE INDEX idx_comments_top_best ON comments (thread_id, upvotes_count DESC, id ASC) WHERE root_id IS NULL AND status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_comments_top_new ON comments (thread_id, created_at DESC, id DESC) WHERE root_id IS NULL AND status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_comments_root_replies ON comments (root_id, created_at ASC, id ASC) WHERE root_id IS NOT NULL AND status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_comments_thread_op ON comments (thread_id, created_at ASC, id ASC) WHERE is_op_reply = TRUE AND status = 'published' AND deleted_at IS NULL;

-- 7. MEDIA ASSETS & PERCEPTUAL HASH BLOCKLIST (PG 16 Native BIT(256) PDQ Hamming!)
CREATE TABLE media_assets (
  id                  UUID PRIMARY KEY,
  uploader_id         UUID NOT NULL REFERENCES users(id),
  thread_id           UUID REFERENCES threads(id) ON DELETE SET NULL,
  sort_order          SMALLINT NOT NULL DEFAULT 0,
  media_type          VARCHAR(16) NOT NULL CHECK (media_type IN ('image', 'video')),
  mime_type           VARCHAR(64) NOT NULL,
  file_size_bytes     INTEGER NOT NULL,
  quarantine_key      TEXT,
  status              VARCHAR(24) NOT NULL DEFAULT 'uploading'
                      CHECK (status IN ('uploading', 'scanning', 'transcoding', 'ready', 'blocked', 'purged')),
  client_sha256       CHAR(64) NOT NULL,
  verified_sha256     CHAR(64),                              -- Authoritative worker-computed SHA-256
  pdq_bits            BIT(256),                              -- Native PG 16 bit_count(pdq_bits # $1) <= 31
  blurhash            VARCHAR(64),
  width               INTEGER,
  height              INTEGER,
  variants_json       JSONB NOT NULL DEFAULT '{}',
  exif_stripped       BOOLEAN NOT NULL DEFAULT FALSE,
  consent_attested    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_media_thread ON media_assets (thread_id, sort_order ASC) WHERE thread_id IS NOT NULL AND status = 'ready';
CREATE INDEX idx_media_verified_sha256 ON media_assets (verified_sha256) WHERE verified_sha256 IS NOT NULL;
CREATE INDEX idx_media_uploader_active ON media_assets (uploader_id, status) WHERE status IN ('uploading', 'scanning');

CREATE TABLE blocked_media_hashes (
  id                  UUID PRIMARY KEY,
  sha256_hash         CHAR(64),
  pdq_bits            BIT(256),                              -- Matched via Hamming distance <= 31!
  reason              VARCHAR(32) NOT NULL CHECK (reason IN ('ncii_takedown', 'csam', 'dmca')),
  added_by_id         UUID REFERENCES users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_blocked_sha256 ON blocked_media_hashes (sha256_hash) WHERE sha256_hash IS NOT NULL;

-- 8. REACTIONS, WARDS (BOOKMARKS), BLOCKS & NOTIFICATIONS
CREATE TABLE reactions (
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type         VARCHAR(16) NOT NULL CHECK (target_type IN ('thread', 'comment')),
  target_id           UUID NOT NULL,
  kind                VARCHAR(16) NOT NULL DEFAULT 'upvote' CHECK (kind IN ('upvote', 'helpful', 'fire')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, target_type, target_id)
);

CREATE TABLE bookmarks (
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id           UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  notify_on_op_post   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, thread_id)
);
CREATE INDEX idx_bookmarks_op_notify ON bookmarks (thread_id, user_id) WHERE notify_on_op_post = TRUE;
CREATE INDEX idx_bookmarks_user_recent ON bookmarks (user_id, created_at DESC, thread_id DESC);

CREATE TABLE user_blocks (
  blocker_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE notifications (
  id                  UUID PRIMARY KEY,                      -- UUIDv7 (doubles as SSE Last-Event-ID)
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind                VARCHAR(32) NOT NULL,                  -- op_reply | comment_reply | media_ready | rank_up | mod_notice
  actor_id            UUID REFERENCES users(id) ON DELETE SET NULL,
  thread_id           UUID REFERENCES threads(id) ON DELETE CASCADE,
  comment_id          UUID REFERENCES comments(id) ON DELETE CASCADE,
  payload_json        JSONB NOT NULL DEFAULT '{}',
  read_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_feed ON notifications (user_id, id DESC);
CREATE INDEX idx_notifications_user_unread ON notifications (user_id) WHERE read_at IS NULL;

-- 9. REPORTS, ACCOUNT-FREE TAKEDOWNS, LEGAL ESCALATIONS & APPEND-ONLY AUDIT LOGS
CREATE TABLE reports (
  id                  UUID PRIMARY KEY,
  reporter_id         UUID NOT NULL REFERENCES users(id),
  target_type         VARCHAR(16) NOT NULL CHECK (target_type IN ('thread', 'comment', 'user', 'message', 'media')),
  target_id           UUID NOT NULL,
  category            VARCHAR(32) NOT NULL CHECK (category IN ('ncii', 'underage', 'doxxing', 'scam', 'spam', 'harassment', 'dmca')),
  severity            SMALLINT NOT NULL CHECK (severity BETWEEN 1 AND 4),
  notes               TEXT,
  status              VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'actioned', 'dismissed')),
  assigned_mod_id     UUID REFERENCES users(id),
  resolved_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_reports_queue ON reports (severity ASC, created_at ASC) WHERE status IN ('open', 'in_review');

CREATE TABLE takedown_requests (
  id                       UUID PRIMARY KEY,
  case_code                VARCHAR(16) UNIQUE NOT NULL,      -- Public tracking ID: TD-XXXXXX
  claim_type               VARCHAR(24) NOT NULL CHECK (claim_type IN ('ncii', 'csam', 'doxxing', 'dmca')),
  target_url               TEXT NOT NULL,
  target_media_id          UUID,
  claimant_email_encrypted BYTEA,
  claimant_ip_hash         CHAR(64) NOT NULL,
  notes                    TEXT,
  status                   VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'purged', 'rejected')),
  auto_quarantined         BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by_id           UUID REFERENCES users(id),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE legal_escalations (
  id                  UUID PRIMARY KEY,                      -- Restricted to admin role; stores ZERO media bytes
  suspect_user_id     UUID REFERENCES users(id),
  ip_daily_hash       CHAR(64),
  verified_sha256     CHAR(64),
  agency_report_ref   VARCHAR(64),                           -- PNP-ACG / DOJ-OOC / NCMEC ref
  status              VARCHAR(24) NOT NULL DEFAULT 'pending_report',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE mod_audit_logs (
  id                  UUID PRIMARY KEY,
  actor_id            UUID NOT NULL REFERENCES users(id),
  action              VARCHAR(40) NOT NULL,
  target_type         VARCHAR(16) NOT NULL,
  target_id           UUID NOT NULL,
  reason_code         VARCHAR(32) NOT NULL,
  metadata_json       JSONB NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_mod_audit_target ON mod_audit_logs (target_type, target_id, created_at DESC);

-- DB-enforced immutability for staff audit logs (applied in production migration):
-- REVOKE UPDATE, DELETE ON mod_audit_logs FROM kalatph_app;
```

---

## 4. Mandatory HTTP Security Headers (Caddy / Next.js Middleware)
- `Content-Security-Policy: default-src 'self'; img-src 'self' https://<cdn-host> data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Robots-Tag: noindex, nofollow, noarchive` *(strictly on all NSFW media & `originals`/`r4r` routes)*
