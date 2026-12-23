# KalatPH Testing Strategy & Automated Test Pyramid

> **Folder:** `devops/testing/` | **Baseline:** `v2.0.2` | **Owner:** `kalatph-bug-hunter` + `kalatph-security-trust`

---

## 1. Automated Testing Pyramid

| Tier | Share | Tooling | What It Verifies | Speed Budget |
| :--- | :---: | :--- | :--- | :---: |
| **1. Unit Tests** | 70% | Vitest | `src/domain/`: `computeHotScore`, `isLowEffortSpamReply`, `detectDoxxingWarning`, `sanitizeMarkdownInput` / `parseSafeMarkdownBlocks` (OWASP XSS + external `<img>` IP-grabber vectors), 3-Gate `Established` checks | `< 3s` |
| **2. Integration & Rules Tests** | 25% | Firebase Firestore Emulator (`@firebase/rules-unit-testing`) | `firestore.rules` & `storage.rules`: default-deny root, zero RBAC self-escalation (`role`, `trustTier`, `isVerifiedCreator`), atomic vote transaction bounds, `r4r` tier gating, append-only `mod_audit_logs`, public `/takedown` schema validation | `< 15s` |
| **3. End-to-End (E2E) & Load** | 5% | Playwright + `k6` | Critical user journeys (18+ gate w/ Start in Stealth, Alias signup, create thread, Throwaway confession, Low-Effort Spam Guard nudge, 1-tap Wards, Report -> Mod Queue quarantine) + PH 4G latency simulation (`80–150ms` RTT) | `< 90s` |

---

## 2. Core Verification Commands

```bash
# 1. Strict TypeScript type-checking
npm run typecheck

# 2. Production Next.js build + route bundle check
npm run build

# 3. Validate Firestore rules syntax (requires Firebase CLI login)
npx -y firebase-tools@latest deploy --only firestore:rules --dry-run

# 4. Run local Firestore & Auth Emulators for isolated security rule testing
npx -y firebase-tools@latest emulators:start --only firestore,auth
```

---

## 3. Mandatory Regression Scenarios (`v0.1.0`)

1. **Zero-Flash Stealth Mode:** Enable Stealth (`Shift + B`), hard-reload page → confirm tab stays `"Notes — Workspace"`, sensitive body remains blurred until explicit tap-to-peek, and `localStorage.kalat_stealth` stays `"1"`.
2. **Anti-Spam Reply Guard:** Type `"wards"`, `"ty ts"`, `"bm"`, or `"pasilip"` in a thread reply → confirm inline nudge appears offering idempotent `Save to Wards` / `Upvote OP` without posting spam or undoing an existing vote/ward.
3. **Throwaway Privacy Integrity:** Post in `confessions` with Throwaway Alias ON → confirm `authorId === null`, `authorHandle` matches `Throwaway_XXXX`, and public `users/{uid}.meaningfulPostsCount` does not increment.
4. **External `<img>` IP-Grabber Defense:** Submit `![pixel](https://evil.test/track.png)` in a thread → confirm stripped to `[external image removed for privacy]` and zero `<img>` elements exist in rendered DOM.
5. **Moderation & Takedown Flow:** Submit a `/takedown` request while logged out → receive `TD-XXXXXX` code → sign in as moderator at `/mod` → confirm request appears in Public Takedown Requests and state transition logs to `mod_audit_logs`.
