# 04 — Database & Data Model Design

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Data Modeling Principles

1. **PostgreSQL 16+ as Single Source of Truth (SSOT):** All relational integrity, financial/reputation ledgers, permissions, and moderation audit trails live in PostgreSQL.
2. **UUIDv7 Primary Keys:** Time-ordered 128-bit IDs (`uuid_generate_v7()` or application-generated UUIDv7) prevent sequential ID enumeration/scraping *while* preserving B-Tree index locality (no random UUIDv4 page-split penalty!).
3. **Strict Cursor-Based Pagination:** Every list query indexes `(partition_col, created_at DESC, id DESC)` — zero `OFFSET` scans on deep pages.
4. **Immutable Ledgers for Reputation & Moderation:** Never simply `UPDATE users SET karma = karma + 1` without a source-of-truth ledger; store append-only events so scores can be audited, rolled back, or recalculated if anti-gaming formulas evolve.
5. **Soft Deletes + Hard Legal Purge:** Standard user deletions use `deleted_at` (preserving thread structure); NCII/CSAM/legal takedowns perform **cryptographic hard purge** from DB, object storage, CDN cache, and search index.

---

## 2. Core Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ INVITE_CODES : generates
    USERS ||--o| USERS : invited_by
    USERS ||--o{ THREADS : authors
    USERS ||--o{ COMMENTS : authors
    USERS ||--o{ REACTIONS : casts
    USERS ||--o{ BOOKMARKS : saves
    USERS ||--o{ REPUTATION_LEDGER : earns
    USERS ||--o{ REPORTS : submits
    SPACES ||--o{ THREADS : contains
    THREADS ||--o{ COMMENTS : contains
    THREADS ||--o{ MEDIA_ASSETS : attaches
    THREADS ||--o{ THREAD_TAGS : tagged_with
    TAGS ||--o{ THREAD_TAGS : applied_to
    USERS ||--o{ CONVERSATION_MEMBERS : participates
    CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : includes
    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS ||--o{ MOD_AUDIT_LOGS : performs
```

---

## 3. Core PostgreSQL Schema Definitions

### 3.1 Identity, Security & Invite Tree (`auth` & `invites`)

```sql
CREATE TYPE user_rank AS ENUM (
  'newcomer',      -- Newly registered; read public, limited comments, no media upload
  'member',        -- Verified email + basic activity
  'established',   -- Earned trust score + account age (replaces legacy XenForo "Established")
  'contributor',   -- High-signal creator/poster with proven history
  'verified',      -- Identity/consent-verified original creator (private KYC hash only)
  'vip',           -- Active supporter tier (stacks orthogonally via entitlements table)
  'moderator',
  'admin'
);

CREATE TABLE users (
  id                UUID PRIMARY KEY,                     -- UUIDv7
  username          CITEXT UNIQUE NOT NULL,               -- 3-24 chars, alphanumeric + underscore
  display_name      VARCHAR(40) NOT NULL,
  email_hash        CHAR(64) UNIQUE NOT NULL,             -- SHA-256 for dedupe without exposing raw email
  email_encrypted   BYTEA NOT NULL,                       -- AES-256-GCM encrypted at rest
  password_hash     TEXT,                                 -- Argon2id (nullable if passkey-only)
  rank              user_rank NOT NULL DEFAULT 'newcomer',
  trust_score       INTEGER NOT NULL DEFAULT 0,
  reputation_points INTEGER NOT NULL DEFAULT 0,
  invited_by_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  invite_depth      SMALLINT NOT NULL DEFAULT 0,          -- Tracks invite tree depth for abuse containment
  age_confirmed_at  TIMESTAMPTZ NOT NULL,
  is_verified_creator BOOLEAN NOT NULL DEFAULT FALSE,
  dm_policy         VARCHAR(20) NOT NULL DEFAULT 'established_only', -- everyone | established_only | mutuals | nobody
  stealth_default   BOOLEAN NOT NULL DEFAULT FALSE,       -- Auto-blur media on login
  shadow_banned_at  TIMESTAMPTZ,
  suspended_until   TIMESTAMPTZ,
  banned_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE invite_codes (
  code              VARCHAR(24) PRIMARY KEY,
  issuer_id         UUID NOT NULL REFERENCES users(id),
  claimed_by_id     UUID UNIQUE REFERENCES users(id),
  max_uses          SMALLINT NOT NULL DEFAULT 1,
  uses_count        SMALLINT NOT NULL DEFAULT 0,
  expires_at        TIMESTAMPTZ NOT NULL,
  revoked_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

> **Invite-Tree Accountability:** Because `users.invited_by_id` forms a verifiable tree, if a spam ring or NCII leaker is banned, moderators can inspect sibling accounts from the same inviter and automatically throttle or revoke the inviter's invite quota.

---

### 3.2 Spaces, Threads, Comments & Tags (`community`)

```sql
CREATE TABLE spaces (
  id                UUID PRIMARY KEY,
  slug              VARCHAR(48) UNIQUE NOT NULL,          -- e.g. 'confessions', 'discussions', 'r4r-manila'
  name              VARCHAR(64) NOT NULL,
  description       TEXT NOT NULL,
  parent_id         UUID REFERENCES spaces(id),
  min_read_rank     user_rank NOT NULL DEFAULT 'newcomer',
  min_post_rank     user_rank NOT NULL DEFAULT 'member',
  is_nsfw_media     BOOLEAN NOT NULL DEFAULT TRUE,        -- Controls default blur in Stealth Mode
  requires_flair    BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order        SMALLINT NOT NULL DEFAULT 0,
  rules_markdown    TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE threads (
  id                UUID PRIMARY KEY,                     -- UUIDv7
  space_id          UUID NOT NULL REFERENCES spaces(id),
  author_id         UUID NOT NULL REFERENCES users(id),
  slug              VARCHAR(120) NOT NULL,
  title             VARCHAR(180) NOT NULL,
  body_markdown     TEXT NOT NULL,
  body_html_safe    TEXT NOT NULL,                        -- Pre-sanitized via strict allowlist (zero XSS)
  content_warning   VARCHAR(64),                          -- Optional CW badge
  flair             VARCHAR(32),
  access_tier       VARCHAR(24) NOT NULL DEFAULT 'public', -- public | established | supporter
  is_pinned         BOOLEAN NOT NULL DEFAULT FALSE,
  is_locked         BOOLEAN NOT NULL DEFAULT FALSE,
  status            VARCHAR(20) NOT NULL DEFAULT 'published', -- draft | pending_scan | published | quarantined | removed
  upvotes_count     INTEGER NOT NULL DEFAULT 0,
  comments_count    INTEGER NOT NULL DEFAULT 0,
  bookmarks_count   INTEGER NOT NULL DEFAULT 0,
  hot_score         DOUBLE PRECISION NOT NULL DEFAULT 0,  -- Time-decayed ranking score
  last_activity_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Fast feed queries (Hot, New, Space-scoped)
CREATE INDEX idx_threads_space_hot ON threads (space_id, is_pinned DESC, hot_score DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_global_hot ON threads (hot_score DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_space_new ON threads (space_id, created_at DESC, id DESC) WHERE status = 'published' AND deleted_at IS NULL;
CREATE INDEX idx_threads_author ON threads (author_id, created_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE comments (
  id                UUID PRIMARY KEY,                     -- UUIDv7
  thread_id         UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  author_id         UUID NOT NULL REFERENCES users(id),
  parent_id         UUID REFERENCES comments(id),
  root_id           UUID REFERENCES comments(id),         -- Enables 2-level flat-nested rendering cleanly
  depth             SMALLINT NOT NULL DEFAULT 0 CHECK (depth <= 2),
  body_markdown     TEXT NOT NULL,
  body_html_safe    TEXT NOT NULL,
  upvotes_count     INTEGER NOT NULL DEFAULT 0,
  is_op_reply       BOOLEAN NOT NULL DEFAULT FALSE,       -- Fast filter for "OP Replies"
  status            VARCHAR(20) NOT NULL DEFAULT 'published',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

CREATE INDEX idx_comments_thread_top ON comments (thread_id, root_id NULLS FIRST, upvotes_count DESC, id ASC) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_thread_op ON comments (thread_id, created_at ASC) WHERE is_op_reply = TRUE AND deleted_at IS NULL;
```

---

### 3.3 Media Assets & Perceptual Hash Safety (`media`)

```sql
CREATE TABLE media_assets (
  id                UUID PRIMARY KEY,
  uploader_id       UUID NOT NULL REFERENCES users(id),
  thread_id         UUID REFERENCES threads(id) ON DELETE SET NULL,
  media_type        VARCHAR(16) NOT NULL,                 -- image | video | audio
  status            VARCHAR(24) NOT NULL DEFAULT 'uploading', -- uploading | scanning | transcoding | ready | blocked | purged
  sha256_hash       CHAR(64) NOT NULL,                    -- Exact dedupe & blocklist match
  perceptual_hash   VARCHAR(128),                         -- PDQ / PhotoDNA / vHash for NCII/CSAM match
  blurhash          VARCHAR(64),                          -- Instant 30-byte placeholder before image loads
  width             INTEGER,
  height            INTEGER,
  duration_sec      INTEGER,
  variants_json     JSONB NOT NULL DEFAULT '{}',          -- { avif_sm, avif_lg, webp_lg, hls_master }
  exif_stripped     BOOLEAN NOT NULL DEFAULT FALSE,
  consent_attested  BOOLEAN NOT NULL DEFAULT FALSE,       -- Uploader explicit 18+ consent attestation
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_media_sha256 ON media_assets (sha256_hash);
CREATE INDEX idx_media_uploader ON media_assets (uploader_id, created_at DESC);

CREATE TABLE blocked_media_hashes (
  id                UUID PRIMARY KEY,
  hash_type         VARCHAR(16) NOT NULL,                 -- sha256 | pdq | photodna
  hash_value        VARCHAR(128) NOT NULL,
  reason            VARCHAR(32) NOT NULL,                 -- ncii_takedown | csam | dmca
  added_by_id       UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hash_type, hash_value)
);
```

---

### 3.4 Engagement, Bookmarks ("Wards") & Reputation Ledger

```sql
CREATE TABLE reactions (
  user_id           UUID NOT NULL REFERENCES users(id),
  target_type       VARCHAR(16) NOT NULL,                 -- thread | comment
  target_id         UUID NOT NULL,
  kind              VARCHAR(16) NOT NULL DEFAULT 'upvote', -- upvote | helpful | fire | heart
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, target_type, target_id)           -- 1 reaction per user per target (prevents farming)
);

CREATE TABLE bookmark_folders (
  id                UUID PRIMARY KEY,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              VARCHAR(48) NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE bookmarks (
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  thread_id         UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  folder_id         UUID REFERENCES bookmark_folders(id) ON DELETE SET NULL,
  notify_on_op_post BOOLEAN NOT NULL DEFAULT FALSE,       -- Replaces legacy "wards" replies!
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, thread_id)
);

CREATE TABLE reputation_ledger (
  id                UUID PRIMARY KEY,
  user_id           UUID NOT NULL REFERENCES users(id),
  delta             INTEGER NOT NULL,
  reason_code       VARCHAR(32) NOT NULL,                 -- thread_upvote | helpful_comment | daily_visit | mod_strike
  source_ref_id     UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rep_ledger_user ON reputation_ledger (user_id, created_at DESC);
```

---

### 3.5 Moderation, Reports & Immutable Audit Logs

```sql
CREATE TABLE reports (
  id                UUID PRIMARY KEY,
  reporter_id       UUID NOT NULL REFERENCES users(id),
  target_type       VARCHAR(16) NOT NULL,                 -- thread | comment | user | message | media
  target_id         UUID NOT NULL,
  category          VARCHAR(32) NOT NULL,                 -- ncii | underage | doxxing | scam | spam | harassment | dmca
  severity          SMALLINT NOT NULL,                    -- 1 (Critical/Auto-Quarantine) to 4 (Low)
  notes             TEXT,
  status            VARCHAR(20) NOT NULL DEFAULT 'open',  -- open | in_review | actioned | dismissed
  assigned_mod_id   UUID REFERENCES users(id),
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_queue ON reports (status, severity ASC, created_at ASC) WHERE status IN ('open', 'in_review');

CREATE TABLE mod_audit_logs (
  id                UUID PRIMARY KEY,
  actor_id          UUID NOT NULL REFERENCES users(id),
  action            VARCHAR(40) NOT NULL,                 -- quarantine_thread | hard_purge_media | ban_user | revoke_invites
  target_type       VARCHAR(16) NOT NULL,
  target_id         UUID NOT NULL,
  reason_code       VARCHAR(32) NOT NULL,
  metadata_json     JSONB NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 4. Data Retention & Backup Strategy

- **Point-in-Time Recovery (PITR):** Continuous WAL archiving to encrypted offsite S3 storage (30-day retention).
- **Legal Hard-Purge Hook:** When a `blocked_media_hashes` entry is triggered for NCII/CSAM, an automated script purges the media object, invalidates CDN edge URLs, removes Meilisearch documents, and logs the purge certificate in `mod_audit_logs` without retaining the offending media.
- **Zero-PII Analytics:** Product telemetry strips IPs (stores daily rotating salted hashes only for anti-abuse rate limiting, purged after 30 days).
