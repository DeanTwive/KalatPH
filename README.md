# KalatPH (`v0.1.0` Core MVP)

A modern, privacy-first, mobile-native Filipino 18+ community platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Firebase Firestore + Firebase Auth**.

Designed from the active blueprint in [`devops/`](./devops/) to surpass legacy XenForo forums with:
- **Zero `"ty ts / wards"` spam** — 1-Tap **Wards** bookmarks + inline **Low-Effort Reply Guard**
- **1-Tap Stealth Mode (`Shift + B`)** — `< 50ms` blur + compact mode + `"Notes — Workspace"` tab disguise (with zero hydration flash)
- **5 Flat High-Density Launch Spaces** — `Tambayan`, `Confessions` (w/ Throwaway Alias), `Ask & Advice`, `Originals`, and `R4R & Meetups` (`Established+`)
- **Elevated Dark-Mode UI** — Strict 4pt/8pt spacing grid, WCAG 2.1 AA contrast, `48×48px` mobile touch targets, and 5-state UI completeness
- **Consent & Safety First** — 18+ Age Gate, `RTA` meta tag, zero external Markdown `<img>` IP-grabbers, anti-doxxing warnings, contextual reports, append-only mod audit log, and an account-free `/takedown` portal

---

## Running the Website on Localhost

### Prerequisites
- **Node.js 20+** (verified on Node `v24.14.1` and `npm 11+`)
- Firebase project configured (`mero-dev-903e3`) with **Cloud Firestore** and **Email/Password Authentication** enabled in the Firebase Console

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional — Pre-Configured for `mero-dev-903e3`)
Copy `.env.example` to `.env.local` if you want to override Firebase credentials:
```bash
cp .env.example .env.local
```

### 3. Run Development Server on Localhost
```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

> **First-Time Tip:** If your Firestore database is empty, sign up with an alias and click **"Load 4 Starter Threads"** on the homepage to populate sample threads across the Spaces immediately.

---

## Deploying Firestore Rules & Indexes

Before going live (or if Firestore returns `permission-denied`), deploy the included security rules and indexes to your Firebase project:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use mero-dev-903e3
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
```

Also enable **Email/Password** in:  
**Firebase Console → Authentication → Sign-in method → Email/Password → Enable**

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server on `http://localhost:3000` |
| `npm run build` | Create an optimized production build |
| `npm run start` | Serve the production build locally on `http://localhost:3000` |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run lint` | Run Next.js lint checks |

---

## Project Structure

- [`devops/`](./devops/) — Separated engineering & planning hub:
  - [`devops/design/`](./devops/design/) — Product vision, UI/UX design system, and marketing/monetization playbooks
  - [`devops/code/`](./devops/code/) — PRDs, feature specs, and software release specs (`v0.1` → `v3.0`)
  - [`devops/architecture/`](./devops/architecture/) — System architecture, database schema, and security/compliance blueprints
  - [`devops/testing/`](./devops/testing/) — Testing pyramid & 3-way Quality Gate checklist
  - [`devops/deployment/`](./devops/deployment/) — Release roadmaps, scaling triggers, and Firebase/production runbooks
- [`.agents/plugins/kalatph-team/`](./.agents/plugins/kalatph-team/) — 9-agent production team plugin
- [`src/domain/`](./src/domain/) — Pure business rules (5 Spaces, Hot Score, Low-Effort Spam Guard, safe zero-IP-grabber Markdown parser)
- [`src/infrastructure/firebase/`](./src/infrastructure/firebase/) — Swappable Firebase Firestore & Auth adapters
- [`src/components/`](./src/components/) & [`src/app/`](./src/app/) — App Router pages, Elevated Dark-Mode UI, Stealth Mode, Wards, Takedown, and Mod Queue
- [`firestore.rules`](./firestore.rules), [`storage.rules`](./storage.rules) & [`firestore.indexes.json`](./firestore.indexes.json) — Cloud Firestore & Storage security rules + composite indexes
