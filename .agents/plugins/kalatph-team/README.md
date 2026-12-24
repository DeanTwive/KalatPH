# KalatPH Production Team Plugin (`v1.0.0`)

A workspace-scoped Antigravity plugin providing a complete **10-agent software production team** tailored for designing, building, auditing, critiquing, securing, deploying, and growing **KalatPH**.

---

## Team Roster

| Agent Name | Role | Primary Ownership |
| :--- | :--- | :--- |
| `kalatph-architect` | **Principal Systems & DB Architect** | Modular monolith boundaries, PostgreSQL schema/indexes, ADRs, API contracts, performance & scaling architecture |
| `kalatph-product-manager` | **Product Manager & Release Planner** | Versioned `devops/` roadmaps (`v0.1` → `v3.0`), PRDs, acceptance criteria, scope discipline |
| `kalatph-frontend-dev` | **Senior Frontend & PWA Engineer** | Next.js App Router, React 19, Tailwind semantic tokens, Stealth Mode, virtualized feeds, 5-state UI |
| `kalatph-backend-dev` | **Senior Backend & Data Engineer** | Fastify/NestJS API modules, Drizzle ORM, Valkey/Redis, BullMQ workers, Meilisearch, WebSockets |
| `kalatph-ui-auditor` | **UI/UX & Accessibility Inspector** | 4pt/8pt spacing grid, WCAG 2.1 AA contrast, 48px touch targets, dark-mode tokens, responsive & Stealth Mode audits |
| `kalatph-ux-critic` | **Read-Only 3-Lens UX Critic** | Evaluates screens/flows through First-Timer, Impatient Mobile, and Veteran Forum/Reddit Power User lenses (strictly read-only, 5-second drop-off focus) |
| `kalatph-bug-hunter` | **QA & Bug Hunter Engineer** | Edge cases, race conditions, memory leaks, state bugs, unit/integration/E2E test coverage, root-cause reproduction |
| `kalatph-security-trust` | **Security, Trust & Safety Auditor** | OWASP Top 10, RBAC/IDOR checks, EXIF stripping, CSAM/NCII hash screening, RA 9995/11930/10173 compliance |
| `kalatph-devops-sre` | **DevOps, Infra & Performance SRE** | Docker Compose, CI/CD, adult-friendly hosting/CDN ToS, PITR backups, k6 load testing, OpenTelemetry/Sentry |
| `kalatph-growth-sales` | **Growth, Marketing & Monetization** | PH community GTM, invite-tree growth loops, founding creator acquisition, VIP/Supporter conversion funnels, retention copy |

---

## Standard Production Workflow (Multi-Agent Handoff)

```text
1. Plan & Scope    : kalatph-product-manager + kalatph-architect
2. Implement       : kalatph-frontend-dev + kalatph-backend-dev + kalatph-devops-sre (in parallel)
3. Quality Gate    : kalatph-ui-auditor + kalatph-bug-hunter + kalatph-security-trust (in parallel)
4. Launch & Growth : kalatph-growth-sales + kalatph-devops-sre
```

All agents reference the versioned blueprint in `planning/v1.0/` and release specs in `planning/releases/`.
