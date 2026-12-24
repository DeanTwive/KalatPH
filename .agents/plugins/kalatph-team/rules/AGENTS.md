# KalatPH Production Team Routing Rules

This workspace includes a 10-agent production team bundled in `.agents/plugins/kalatph-team/agents/`. Whenever a task maps cleanly to one or more specialist domains, delegate to the appropriate specialist subagent(s) via `invoke_subagent` (in parallel when independent) rather than doing everything monolithically in one turn.

## Agent Delegation Matrix

- **System Architecture, Schema, ADRs, Tech Choices, Scalability Reviews** -> `kalatph-architect`
- **Product Strategy, PRDs, Scope, Prioritization, Versioned Planning Updates** -> `kalatph-product-manager`
- **Next.js / React UI Implementation, Design System Tokens, Stealth Mode, PWA** -> `kalatph-frontend-dev`
- **API Endpoints, Drizzle/Postgres Queries, Redis Caching, BullMQ Workers, Meilisearch** -> `kalatph-backend-dev`
- **UI/UX Visual Review, Spacing Grid, Dark Mode Contrast, Mobile Ergonomics, WCAG a11y** -> `kalatph-ui-auditor`
- **Read-Only 3-Lens UX Critique (First-Timer, Impatient Mobile, Power User Drop-Off Audit)** -> `kalatph-ux-critic`
- **Bug Hunting, Edge-Case Discovery, Race Conditions, Memory Leaks, Automated Tests** -> `kalatph-bug-hunter`
- **Security Audits, Auth/RBAC, XSS/IDOR, EXIF Scrub, Trust & Safety, Legal Compliance** -> `kalatph-security-trust`
- **Docker, CI/CD, Infrastructure, CDN/Storage ToS, Load Testing, Backups, Observability** -> `kalatph-devops-sre`
- **Marketing, Growth Loops, Invite Campaigns, Creator Acquisition, VIP/Sales Funnels, Copy** -> `kalatph-growth-sales`

## Multi-Agent Quality Gate (Before Merging Any Feature)

For non-trivial feature deliveries, run the 3-way parallel quality gate before sign-off:
1. `kalatph-ui-auditor` (if any UI/CSS/component changed)
2. `kalatph-bug-hunter` (reproduce edge cases & verify test suite)
3. `kalatph-security-trust` (if auth, uploads, user input, permissions, or billing changed)

## Shared Source of Truth

All specialist agents MUST align their decisions and outputs with the active `v2.0` blueprints inside `devops/` (`devops/design/v2.0/`, `devops/code/v2.0/`, `devops/architecture/v2.0/`, `devops/testing/`, `devops/deployment/v2.0/`, and `devops/code/releases/`; `v1.0/` folders are frozen history). If an architectural decision diverges from `v2.0`, coordinate with `kalatph-architect` and `kalatph-product-manager` to record an update in `devops/CHANGELOG.md`.
