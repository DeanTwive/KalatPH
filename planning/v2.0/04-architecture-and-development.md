# 04 — Lean System Architecture & Top-Level Development Standards

> **Planning Baseline:** `v2.0.0` | **Status:** Active Source of Truth | **Updated:** `2026-12-22`

---

## 1. Architectural Shift: From 7+ Moving Parts (`v1.0`) to 3 Containers (`v2.0`)

`v1.0` prescribed Next.js + Fastify + BullMQ Worker + PostgreSQL + Valkey + Meilisearch + Centrifugo on Day 1—creating dual-write bugs, ~6–8GB idle RAM waste, and heavy DevOps drag.

**`v2.0` adopts a Lean, Zero-Compromise Modular Monolith** powered by **PostgreSQL 16** and strict **`Ports & Adapters`**:
- **Phase 1 (`v0.1`–`v0.2` | 0–25k MAU):** Only **3 containers** (`Caddy`, `kalatph-app`, `PostgreSQL 16`) on a single 4 vCPU / 8 GB Singapore VPS (**~$24–$45/mo**) + Adult-Permissive S3 + BunnyCDN (Manila/SG POPs).
- **Zero-Rewrite Scaling:** Every infrastructure capability sits behind a TypeScript Port interface (`packages/core/ports/`). When objective traffic triggers fire, you swap adapters (`PostgresSearchAdapter` → `MeilisearchAdapter`, `SsePgNotifyAdapter` → `CentrifugoAdapter`, `MemoryCacheAdapter` → `ValkeyCacheAdapter`) without touching a single line of business logic!

---

## 2. Phase 1 Lean System Topology

```mermaid
flowchart TB
    Client["Mobile Web / PWA (PH 4G)\nHTTP/3 QUIC + Zstd + BlurHash/AVIF"]
    CDN["BunnyCDN (Manila & SG POPs)\nSigned Media + Anon Edge Cache"]
    Obj[("Adult-Permissive S3\nQuarantine (24h TTL) + Public Bucket")]

    subgraph VPS["Single Singapore VPS (4 vCPU / 8 GB RAM — ~$24–$45/mo)"]
        Caddy["1. Caddy Reverse Proxy\n(Auto-TLS, HTTP/3, Zstd/Brotli)"]
        subgraph App["2. kalatph-app (Single Node 22 Container)"]
            Web["Next.js App Router (RSC / SSR)"]
            API["Hono REST API (/api/v1/*) + SSE (/api/v1/stream)"]
            Core["packages/core (Domain Use Cases + Ports)"]
            Worker["In-Process pg-boss Worker\n(OTP Email, Sharp EXIF/AVIF, PDQ Hash Check)"]
        end
        PG[("3. PostgreSQL 16+\nSSOT + tsvector/pg_trgm + pg-boss + LISTEN/NOTIFY + Sessions + BIT(256) PDQ")]
    end

    Client -->|Media / Static| CDN --> Obj
    Client -->|Direct Presigned PUT| Obj
    Client -->|HTML / API / SSE| Caddy --> App
    Web --> Core
    API --> Core
    Worker --> Core
    Core --> PG
    Worker --> Obj
```

---

## 3. Architecture Decision Records (ADRs — `v1.0` → `v2.0`)

| ADR | Decision | Why It Is Simpler & Strictly Better | Objective Trigger to Upgrade |
| :--- | :--- | :--- | :--- |
| **ADR-001** | **Unified Next.js App Router + Embedded Hono API (`/api/v1/*`)** | 1 container, 1 deploy, zero SSR localhost HTTP hop (saves 10–40ms on PH 4G), shared Zod contracts, zero cookie-forwarding friction. `apps/web` calls `packages/core` in-process. | Extract Hono into standalone container (>150k MAU) with ~20 lines of glue code. |
| **ADR-002** | **PostgreSQL 16 Multi-Purpose Core (`pg-boss` + `tsvector`/`pg_trgm` + DB Sessions)** | Eliminates Redis, BullMQ, and Meilisearch on Day 1. Enqueuing jobs via `pg-boss` (`SKIP LOCKED`) runs inside the **exact same ACID transaction** (true Transactional Outbox—zero ghost jobs!). Instant session revocation on ban. | Add **Valkey** when scaling to ≥2 app containers; swap `SearchPort` to **Meilisearch** only if >250k threads or PG search p95 > 80ms. |
| **ADR-003** | **HTTP/2 Server-Sent Events (SSE) + PG `LISTEN/NOTIFY`** | Traverses restrictive PH mobile carrier NATs cleaner than WebSockets, auto-resumes missed events via `Last-Event-ID`, uses ~2KB/connection. | Swap `RealtimePort` to **Centrifugo** when concurrent live connections exceed ~3,000–5,000. |
| **ADR-004** | **Time-Invariant Logarithmic `hot_score`** | Computed in SQL only when votes change: `LOG10(GREATEST(ABS(upvotes), 1)) * SIGN(upvotes) + (epoch - T0) / 45000.0`. Zero background decay cron jobs, zero dead-tuple churn, exact O(log N) cursor pagination. | Add short-TTL BunnyCDN/Valkey edge cache (`s-maxage=15, swr=60`) on anonymous feeds in Phase 2. |
| **ADR-005** | **Orthogonal Access Columns (`trust_tier` + `role` + `is_verified_creator`)** | Fixes `v1.0`'s broken `user_rank` ENUM so billing (`VIP`), staff RBAC (`mod/admin`), KYC (`verified`), and progression (`Established`) never collide or cause privilege escalation. | Add `entitlements` table in `v2.0` billing without altering `users`. |
| **ADR-006** | **Lean Observability (`pino` JSON + Sentry + Health Endpoints)** | Sub-hour setup, < 50MB RAM overhead (vs. 2GB for self-hosted Prometheus/Grafana), immediate crash & latency alerting with strict PII scrubbing. | Add OTel Collector + Grafana when running multi-node clusters. |

---

## 4. Clean Monorepo Layout & Layer Enforcement

```text
KalatPH/
├── apps/
│   └── web/                    # Presentation + HTTP Shell (Next.js App Router + Hono /api/v1/* + SSE + worker.ts)
├── packages/
│   ├── core/                   # STRICT DOMAIN LAYER (vertical slices: auth, spaces, threads, comments, media, reputation, invites, moderation, notifications)
│   │   ├── ports/              # Swappable interfaces (SearchPort, RealtimePort, JobQueuePort, CachePort, RateLimitPort, MediaStoragePort, HashScannerPort, PaymentGatewayPort)
│   │   ├── adapters/           # Phase 1 implementations (pg-search, pg-boss, sse-pg-notify, memory-cache, s3-storage, sharp-media, postmark-email)
│   │   └── modules/            # Use cases + policy guards + Result<T, DomainError>
│   ├── db/                     # Drizzle ORM schema, lock-safe SQL migrations, UUIDv7 helper, seed script
│   ├── shared/                 # Pure Zod DTOs, cursor helpers, Markdown sanitizer allowlist, error codes
│   └── ui/                     # Semantic design tokens, Tailwind v4 + Radix primitives
├── infra/
│   ├── docker/                 # 1 multi-stage Node 22 Dockerfile + local docker-compose.yml (ONLY postgres:16-alpine + minio!)
│   └── deploy/                 # Production Caddyfile, compose.prod.yml, WAL-G backup & restore scripts
└── scripts/                    # k6 PH-4G load tests, legal hard-purge CLI
```

**Strict Architectural Boundary:** Enforced via lint rules—`apps/web` **cannot import `@kalatph/db` directly**. All data access flows through `@kalatph/core` use cases; all `@kalatph/core/modules/*` depend exclusively on `@kalatph/core/ports/*`.

---

## 5. Adult-Permissive Infrastructure Strategy (Zero ToS Ban Risk)

Mainstream PaaS/SaaS providers (Vercel, Stripe, PayPal, PayMongo, Cloudflare Stream) prohibit sexually explicit platforms. KalatPH uses ToS-compatible infrastructure behind swappable Ports from Day 1:

| Component | Phase 1–2 Production Provider | Why |
| :--- | :--- | :--- |
| **Compute** | Self-managed Docker on **Singapore VPS / Bare Metal** (OVHcloud SG / DigitalOcean / Leaseweb) | Low PH RTT (~35–55ms), full control, zero PaaS sudden takedown |
| **Object Storage** | **Backblaze B2 / Wasabi / Bunny Storage** (S3-compatible) | Legal 18+-permissive AUP, low storage cost, private Quarantine + Public buckets |
| **Media CDN** | **BunnyCDN** (Manila + Singapore Edge POPs) | Explicitly permits legal 18+ content, blazing PH speeds, HMAC signed URLs |
| **Transactional Email** | **Postmark / Amazon SES** | Pure text OTP/reset emails (zero explicit content in emails) |
| **Payments (`v2.0`)** | **CCBill / Segpay** + **Compliant Prepaid Supporter Vouchers** | Dual-rail checkout solves PH non-credit-card friction safely |

---

## 6. Top-Level Development Engineering Standards

### 6.1 5-Second Local DX
- **Toolchain:** `pnpm` workspaces + `Turborepo` + **Biome** (fast unified linter/formatter) + TypeScript `strict: true`.
- **Local Boot:** `docker compose up -d` starts **ONLY `postgres:16-alpine` + `minio`** (~250MB RAM). `pnpm dev` runs Next.js + Hono + in-process `pg-boss` worker with deterministic `pnpm db:seed` (5 Spaces, test accounts across all tiers/roles, 50 Taglish threads).

### 6.2 Automated Testing Pyramid
1. **Unit Tests (70% — Vitest, < 3s):** `packages/core` domain logic (`hot_score`, 3-gate `Established` check, RBAC policies, cursor codecs, OWASP XSS & external-image Markdown sanitization suite).
2. **Integration & Concurrency Tests (25% — Vitest + ephemeral Postgres 16):** Drizzle migration checks, keyset pagination stability under concurrent writes, **`Promise.all` invite-code race condition test**, transactional `pg-boss` rollback test, horizontal/vertical IDOR denial tests.
3. **E2E & Load Tests (5% — Playwright + k6):**
   - Playwright critical paths: 18+ gate, Stealth Mode (`Shift+B`), signup, thread + 2-level comment, Wards + low-effort spam guard, Mod quarantine.
   - `k6` scripts simulating PH 4G latency (80–150ms RTT) before every release gate.

### 6.3 CI/CD, Zero-Downtime Migrations & Backups
- **PR CI (< 4 min):** `biome check` → `tsc --noEmit` → Unit + OWASP XSS suite → Postgres 16 integration suite + `drizzle-kit check` → Next.js build + `< 150KB` JS bundle check.
- **Zero-Downtime Migrations (Expand-and-Contract):** Never rename/drop columns in one deploy. Every migration runs with `SET lock_timeout = '3s'; SET statement_timeout = '30s';` and uses `CREATE INDEX CONCURRENTLY` for large tables.
- **Rolling Deploy & Rollback:** 1 multi-stage Node 22 Alpine image (runs web or `worker.js` via env flag) → pre-deploy migration → Caddy healthcheck (`/api/v1/health/ready`) → automatic rollback if unhealthy within 30s.
- **Disaster Recovery:** Continuous encrypted WAL archiving (`WAL-G`) to offsite S3 (30-day PITR) + automated monthly restore drill (< 2h RTO).
