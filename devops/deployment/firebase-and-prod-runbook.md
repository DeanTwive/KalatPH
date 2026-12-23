# KalatPH Deployment & Operations Runbook

> **Folder:** `devops/deployment/` | **Baseline:** `v2.0.2` | **Owner:** `kalatph-devops-sre`

---

## 1. Localhost Development Startup

```bash
# Install dependencies (Node.js 20+ required)
npm install

# Run Next.js dev server on http://localhost:3000
npm run dev
```

Environment variables are pre-configured in `.env.local` (copied from `.env.example`) targeting Firebase project `mero-dev-903e3`.

---

## 2. Firebase Provisioning & Rules Deployment (`v0.1.0` Prototype)

### 2.1 One-Time Firebase Console Setup
1. Open **Firebase Console** → select project **`mero-dev-903e3`**.
2. **Authentication → Sign-in method** → enable **Email/Password**.
3. **Authentication → Settings → Authorized domains** → verify `localhost` is listed.
4. **Firestore Database** → create Cloud Firestore database (Standard mode, Asia region recommended e.g., `asia-southeast1` Singapore for low PH latency).

### 2.2 Deploy Security Rules & Composite Indexes
```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use mero-dev-903e3
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes,storage
```

### 2.3 Promoting Your First Admin / Moderator Account
1. Register your alias account on `http://localhost:3000`.
2. In **Firebase Console → Firestore Database → `users/{your-uid}`**, manually set:
   - `role`: `"admin"` (or `"moderator"`)
   - `trustTier`: `1` (unlocks `R4R` & `Originals`)
3. Refresh `/mod` to access the Moderation & Public Takedown Workbench.

---

## 3. Production Infrastructure Path (`v1.0` → `v2.0` Adult-Permissive Scale)

> **Important ToS Reminder:** Firebase / mainstream PaaS providers restrict sexually explicit media in their Terms of Service. Keep `v0.1` strictly text-only on Firebase during development/prototyping. Before opening `v1.0` public media uploads, migrate behind the swappable repository layer (`src/infrastructure/`) to legal 18+-permissive infrastructure:

- **Compute:** Single Singapore VPS (4 vCPU / 8 GB RAM — OVHcloud SG / DigitalOcean / Leaseweb) running Docker Compose (`Caddy` + `kalatph-app` + `PostgreSQL 16`) — **~$24–$45/mo** for 0–25k MAU.
- **Object Storage & CDN:** Backblaze B2 / Wasabi (private Quarantine + Public buckets) + **BunnyCDN** (Manila & Singapore Edge POPs with HMAC signed URLs).
- **Backups & Disaster Recovery:** Continuous encrypted PostgreSQL WAL archiving (`WAL-G`) to offsite S3 (30-day PITR) + monthly restore drill (`< 2h` RTO).
- **Zero-Downtime Deploys:** Pre-deploy expand-and-contract migrations (`lock_timeout = 3s`) → rolling swap via Caddy healthcheck (`/api/v1/health/ready`) → auto-rollback on 30s health failure.
