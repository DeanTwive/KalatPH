# 03 — System Architecture Blueprint

> **Doc Version:** `v1.0.0` | **Status:** Baseline Draft | **Last Updated:** `2026-12-22`

---

## 1. Architectural Philosophy

KalatPH follows a **Pragmatic Modular Monolith** architecture from `v0.1` through `v2.0`, designed with strict internal module boundaries so high-load subsystems (Media Pipeline, Real-Time Gateway, Search/Ranking) can be extracted into independent services in `v3.0` **only when profiling proves it is needed** (avoiding premature microservice overhead).

### Core Architectural Principles
- **Strict Layer Decoupling:** `Presentation (Next.js UI)` → `Application / Domain Services (Use Cases)` → `Data Layer (Repositories & External Adapters)`.
- **Dependency Inversion:** Domain services depend on interfaces (`MediaStoragePort`, `HashScannerPort`, `SearchIndexPort`, `PaymentGatewayPort`), allowing seamless provider swaps (critical for adult/18+ hosting & payment flexibility).
- **Feature-Driven Vertical Slices:** Code organized by domain (`auth`, `spaces`, `threads`, `media`, `reputation`, `invites`, `moderation`, `realtime`, `billing`).
- **Typed Error Handling:** Fallible operations return explicit `Result<T, DomainError>` types instead of leaking unhandled exceptions.
- **Unidirectional Data Flow & SSOT:** Server state owned by TanStack Query caches; ephemeral UI state localized in components.

---

## 2. High-Level System Topology

```mermaid
flowchart TB
    subgraph Client["Client Layer (Mobile-First Web & PWA)"]
        Web["Next.js 15+ App Router (React 19 + TS)"]
        SW["Service Worker (PWA Cache + Push)"]
    end

    subgraph Edge["Edge & Security Layer"]
        CDN["Adult-Friendly Edge CDN / WAF\n(Rate Limit, DDoS, Turnstile, Media Cache)"]
    end

    subgraph AppCore["Application Core (Modular Monolith — TypeScript / Fastify or NestJS)"]
        API["REST / tRPC API Gateway"]
        WS["Real-Time WebSocket Server\n(Notifications, Presence, DMs)"]
        subgraph Modules["Domain Modules"]
            MAuth["Auth & Sessions"]
            MComm["Spaces & Threads"]
            MRep["Reputation & Invite Tree"]
            MMod["Trust, Safety & Mod Queue"]
            MMedia["Media Orchestrator"]
            MBill["VIP & Creator Billing"]
        end
    end

    subgraph Workers["Async Worker Pool (BullMQ)"]
        WMedia["Media Worker\n(EXIF Strip, AVIF/WebP, FFmpeg HLS)"]
        WSafety["Safety Worker\n(Perceptual Hash / CSAM-NCII Scan)"]
        WSearch["Search Indexer Worker"]
        WNotif["Notification & Digest Worker"]
    end

    subgraph Data["Data & Storage Layer"]
        PG[("PostgreSQL 16+\n(Primary SSOT + ltree + JSONB)")]
        Redis[("Redis / Valkey\n(Cache, Rate Limits, Queues, Hot Feeds)")]
        Search[("Meilisearch\n(Taglish Typo-Tolerant Search)")]
        Obj[("S3-Compatible Object Storage\n(Private Quarantine + Public Processed)")]
    end

    Web --> CDN
    SW --> CDN
    CDN --> API
    CDN --> WS
    CDN --> Obj
    API --> Modules
    WS --> Redis
    Modules --> PG
    Modules --> Redis
    Modules --> Search
    Modules --> Obj
    Redis --> Workers
    WMedia --> Obj
    WMedia --> PG
    WSafety --> Obj
    WSafety --> PG
    WSearch --> Search
    WNotif --> WS
```

---

## 3. Recommended Tech Stack (With Trade-Offs)

| Layer | Recommended Choice | Why It Fits KalatPH | Swappable Alternative |
| :--- | :--- | :--- | :--- |
| **Frontend & PWA** | **Next.js (App Router) + React 19 + TypeScript** | Hybrid SSR (SEO for SFW landing/public boards) + fast SPA transitions, streaming suspense skeletons, strong PWA support | Remix / React Router v7 or SvelteKit |
| **Styling & UI** | **Tailwind CSS v4 + Radix UI Primitives** | Accessible primitives (WCAG 2.1 AA focus traps, dialogs, popovers), zero runtime CSS-in-JS overhead, CSS custom properties for semantic theming | Ark UI / Panda CSS |
| **Client State** | **TanStack Query + Zustand (minimal)** | SSOT for server data, cursor infinite scroll, optimistic updates, automatic stale-while-revalidate | SWR |
| **Backend API** | **Fastify (or NestJS) + TypeScript + Zod** | Ultra-low latency, shared types/schemas with frontend via monorepo (`packages/shared`), clean DI & plugin modularity | Go (Fiber/Chi) for extreme concurrency |
| **Database** | **PostgreSQL 16+ with Drizzle ORM** | Rock-solid ACID transactions (critical for reputation, invites, billing), `ltree` for threaded replies, `pg_trgm`, partial indexes, zero ORM bloat | Prisma / Kysely |
| **Cache & Queues** | **Valkey / Redis + BullMQ** | Sub-millisecond hot-feed caching, sliding-window rate limiting, WebSocket pub/sub, reliable background job retries | DragonflyDB |
| **Search** | **Meilisearch** | Instant search-as-you-type, built-in typo tolerance, custom Filipino/Taglish synonyms, rich facet filtering | Typesense / OpenSearch |
| **Real-Time** | **Centrifugo** (or Socket.IO + Redis Adapter) | Decouples WebSocket connection holding from Node API memory; effortless horizontal scaling | Native `ws` + Redis pub/sub |
| **Observability** | **OpenTelemetry + Sentry + Prometheus/Grafana** | End-to-end traces, structured JSON logs, crash breadcrumbs, p95 latency alerts | Datadog / Axiom |

---

## 4. Critical Infrastructure Strategy: Adult-Content ToS Compliance

> **IMPORTANT REAL-WORLD ARCHITECTURAL CONSTRAINT:**  
> Many mainstream SaaS providers (Vercel, Cloudflare Stream/Images for explicit media, Stripe, PayPal, Firebase, standard AWS Amplify) **prohibit or restrict sexually explicit content** in their Terms of Service. Building on ToS-incompatible hosts risks abrupt account termination and total data loss.

KalatPH solves this via **Provider Abstraction (`Ports & Adapters`)** and **Adult-Permissive Infrastructure** from Day 1:

| Component | Avoid (ToS Risk for 18+ Media) | Recommended Legal 18+-Friendly Options |
| :--- | :--- | :--- |
| **Compute / Hosting** | Vercel (explicit content), Render/Heroku free tiers | **Self-managed Docker / Kubernetes on OVHcloud, Hetzner (verify current AUP), DigitalOcean, Scaleway, or dedicated bare-metal (Leaseweb / Worldstream / Singapore POP for low PH latency)** |
| **Object Storage** | Standard consumer buckets with strict AUP | **Wasabi, Backblaze B2, MinIO on dedicated NVMe storage, or Bunny Storage** (verify legal 18+ compliance & zero-CSAM policy) |
| **Media CDN** | Cloudflare Image/Stream (explicit video restricted on free/pro plans) | **BunnyCDN** (explicitly allows legal adult content, has **Manila & Singapore Edge POPs** for ultra-fast PH delivery!) |
| **Transactional Email** | Strict consumer SMTPs | **Postmark / Amazon SES / Mailgun** (pure transactional OTP/password resets—no explicit images in emails) |
| **Payment Gateways (v2.0)** | Stripe, PayPal, standard PayMongo | **High-risk/adult-compliant processors**: CCBill, Segpay, Epoch, Verotel, or compliant local voucher/crypto gateways after legal review |

---

## 5. Secure Media Upload & Processing Pipeline

Never serve raw user-uploaded files directly. Every upload passes through an isolated **Quarantine → Scrub → Scan → Transcode → Publish** pipeline:

```mermaid
sequenceDiagram
    participant U as User Browser
    participant API as KalatPH API
    participant Q as Quarantine Bucket (Private)
    participant W as Media & Safety Workers
    participant P as Public Media Bucket + BunnyCDN

    U->>API: 1. Request presigned upload URL (MIME, size, SHA-256)
    API->>API: Check rate limits, rank quota, banned hash blocklist
    API-->>U: 2. Short-lived presigned PUT URL (Quarantine)
    U->>Q: 3. Direct upload to Quarantine (zero API bandwidth hit)
    U->>API: 4. Notify upload complete
    API->>W: 5. Enqueue MediaSafetyJob (BullMQ)
    W->>Q: 6. Download & validate magic bytes (prevent spoofed MIME)
    W->>W: 7. Run perceptual hash check (CSAM/NCII blocklist)
    alt Blocked Match
        W->>Q: Delete immediately + trigger legal/mod escalation
    else Clean
        W->>W: 8. Strip ALL EXIF/IPTC/GPS/XMP metadata
        W->>W: 9. Generate AVIF/WebP variants + BlurHash + Video HLS (360p/720p/1080p)
        W->>P: 10. Upload sanitized assets (signed/token-gated URLs)
        W->>Q: 11. Purge raw quarantine file
        W->>API: 12. Mark media asset READY + push WS event
    end
```

### Key Performance & Security Wins
- **Direct-to-Storage Uploads:** API servers never buffer 50MB video uploads in RAM.
- **Zero EXIF Leakage:** Protects Filipino contributors from accidental GPS/camera-model doxxing.
- **Bandwidth Savings:** AVIF + responsive `srcset` reduces mobile image payload by **55–75%** vs. legacy forum JPEGs.
- **Hotlink Protection:** Short-lived HMAC-signed CDN tokens prevent external sites from leeching bandwidth.

---

## 6. Monorepo Codebase Layout

```text
KalatPH/
├── planning/                  # Versioned architecture & release plans (this folder)
├── apps/
│   ├── web/                   # Next.js App Router PWA (Presentation Layer)
│   ├── api/                   # Fastify/NestJS Modular Monolith API
│   └── worker/                # BullMQ Background Workers (Media, Safety, Search, Notifs)
├── packages/
│   ├── shared/                # Shared Zod schemas, DTOs, Result<T,E>, constants
│   ├── ui/                    # Design System components & semantic design tokens
│   ├── db/                    # Drizzle schema, migrations, repository interfaces
│   └── config/                # ESLint, TypeScript, Tailwind shared configs
├── infra/
│   ├── docker/                # Dockerfiles & local docker-compose (PG, Redis, Meili, MinIO)
│   └── deploy/                # Production compose / Terraform / Caddy/Nginx reverse proxy
└── scripts/                   # DB seeds, backup scripts, load testing (k6)
```

---

## 7. Performance & Caching Strategy

| Target | Strategy | Invalidation / TTL |
| :--- | :--- | :--- |
| **Hot / Trending Feeds** | Precomputed Redis Sorted Sets (`ZSET`) refreshed every 60s via decay score | 60s rolling refresh; cursor-based pagination |
| **Thread Detail + Top Replies** | Edge/Redis fragment cache for anonymous/standard views; personalized overlay (upvotes/bookmarks) hydrated per user | Event-driven invalidation on edit/delete/pin |
| **User Permissions & Rank** | Cached in Redis hash (`user:perm:{id}`) with `TTL = 5m` | Immediate eviction on role change, mute, or ban |
| **Pagination** | **Strict Keyset / Cursor Pagination** (`(created_at, id) < (cursor_ts, cursor_id)`) — zero `OFFSET` scans | N/A (O(log N) indexed seeks) |
| **Rate Limiting** | Redis token bucket per IP + per `user_id` + per action (`post`, `comment`, `dm`, `upload`, `report`) | Sliding window |

---

## 8. Evolution & Scaling Path (By Software Version)

- **`v0.1 – v0.2` (0 – 10k MAU):** Single Singapore VPS (8 vCPU / 16GB RAM) running Docker Compose (`web`, `api`, `worker`, `postgres`, `valkey`, `meilisearch`) + BunnyCDN + S3 object storage. Monthly cost: **~$60–$120/mo**.
- **`v1.0 – v2.0` (10k – 150k MAU):** Separate managed/dedicated PostgreSQL primary + read replica, dedicated Media Transcode Worker node (CPU/GPU), Centrifugo cluster, 2+ stateless API replicas behind load balancer. Monthly cost: **~$350–$900/mo**.
- **`v3.0` (150k – 1M+ MAU):** Multi-region read edge, partitioned PostgreSQL tables (comments, events, audit logs), extracted Media & Ranking microservices, ClickHouse analytics pipeline.
