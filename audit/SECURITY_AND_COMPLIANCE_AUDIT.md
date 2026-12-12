# Security and compliance audit (13 December 2026)

Scope: the whole repository (Next.js static app, Capacitor Android app, Firebase rules, Cloud Functions) and its git history. All testing used the local Firebase emulators (project `demo-raksha`). Nothing was deployed.

Raksha has no web server of its own, no admin area and no password storage of its own. Most "website" checklist items therefore map onto Firebase security rules, Firebase Authentication and the Android app. Where an item does not apply, this report says so.

## Findings and what was done

| # | Area | Finding | Severity | Status |
|---|---|---|---|---|
| S-1 | Secrets | `.env.local` holds a real Gemini key named `NEXT_PUBLIC_GEMINI_API_KEY`. Any `NEXT_PUBLIC_*` value that code references is copied into the app every user downloads. The key is **not** referenced anywhere, is **not** in the built app (`out/`, Android assets checked) and is **not** in git history. | Medium (latent) | Build now warns about secret-looking `NEXT_PUBLIC_*` names (`next.config.ts`). **Owner action:** revoke the key in Google AI Studio and delete the line. The AI chat is designed to use a Cloud Functions secret instead (`functions/ai-chat.js`). |
| S-2 | Secrets | Firebase web API keys (`AIza…`) in `lib/firebase.ts`, `Endpoints.java` and `google-services.json` are in git history. | Info | Not secret by design: they identify the project, and access is enforced by the security rules. **Recommended:** in Google Cloud Console → Credentials, restrict the Android key to package `com.raksha.sos` + your signing SHA-1, and the browser key to your domain, each limited to the Firebase APIs it uses. |
| S-3 | Secrets | History scan for private keys, service-account JSON, keystores, GitHub/Slack/AWS/OpenAI-style tokens. | — | None found. One `sk-…` match is an emulator one-time code in a test log (fake project). |
| S-4 | Exposed files | `android/.idea/` (Android Studio settings) was not ignored. | Low | Added to `android/.gitignore`. Already ignored: `.env*`, `*.pem`, `*.jks`, `*.keystore`, `keystore.properties`, `local.properties`, debug logs, build output. |
| A-1 | Admin routes | No admin pages or admin APIs exist. `app/_ai-chat` is a private folder (not routed). | — | Nothing to hide. |
| A-2 | Authentication | Firebase Authentication; email **and** phone must be verified before alerts, messages or contact requests (enforced in rules, not only in the UI). Email/phone changes require the current password and re-verification. | — | In place (tested). |
| A-3 | Access control | Realtime Database denies everything by default. Each user reads only their own data; contacts can write only after the other person accepted, and not when blocked. Consent history is append-only. | — | 61 rules tests, 7 storage-rules tests pass. |
| A-4 | Password hashing | Account passwords are hashed by Firebase Authentication (scrypt); the app never sees or stores them. | — | In place. |
| A-5 | Safety PIN | Stored only on the phone as a salted SHA-256 hash. A 4–6 digit PIN could be brute-forced offline by someone who has already extracted the app's private storage (rooted phone). Online guessing is limited by the lockout. | Low | Accepted for now. A slower hash (PBKDF2) would need a migration of existing PINs. |
| I-1 | XSS | No `innerHTML`, `eval` or `document.write`. The only raw HTML is the fixed theme script in `app/layout.tsx`. React escapes all user text. Map links use numbers the rules validate. | — | Nothing to fix. |
| I-2 | Input validation | Every database field is validated server-side by the rules (types, lengths, server time). Forms check input client-side as well. | — | In place (tested). |
| I-3 | Rate limiting | Push notifications are rate-limited per sender in the Cloud Function, with a separate budget for red SOS. Sign-up/SMS abuse is limited by Firebase (Play Integrity, reCAPTCHA). | — | In place. **Recommended:** enable Firebase App Check before launch. |
| I-4 | API endpoints | No HTTP endpoints are deployed (only a database trigger and a scheduled job). `rakshaChat` exists in `functions/ai-chat.js` but is not exported. | — | Nothing exposed. |
| C-1 | CORS | No HTTP endpoints, so no CORS configuration applies. | — | N/A |
| C-2 | Security headers | Firebase Hosting sends HSTS, `nosniff`, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy and a CSP restricting framing, plugins, base and form targets. | — | In place. A full script CSP would need hashes for Next's inline scripts; not added. |
| C-3 | Debug mode | Release builds: WebView debugging off (Capacitor default), `allowBackup=false`, cleartext traffic off, emulator wiring removed from release bundles. | — | In place. |
| D-1 | Database access | See A-3. Live rules are **older** than the repository's (see "Action needed"). | — | — |
| D-2 | Vulnerable packages | `npm audit`: 0 vulnerabilities (app, dev tools, Cloud Functions). | — | — |
| D-3 | Outdated packages | Newer **major** versions exist (Capacitor 9, Firebase 13, ESLint 10, TypeScript 7). Minor updates exist for Tailwind, lucide and type packages. None fixes a known vulnerability. | Info | Not upgraded: majors need migration and testing (your earlier instruction: no unnecessary major upgrades). |
| D-4 | Unused packages | Every dependency is used. `@types/leaflet` was listed as a runtime dependency. | Low | Moved to devDependencies (same version). |

## Compliance checklist

| Item | Status |
|---|---|
| Refund policy | N/A: Raksha is free, no payments or purchases. The Terms say so. |
| Cookie policy and banner | No tracking, analytics or ad cookies; only strictly necessary storage. Added a "Cookies and device storage" section to the Privacy Policy explaining why there is no banner. |
| Privacy policy and Terms | Rewritten for India (DPDP Act 2023, IT Act/Rules) at `/legal`. **Needs a lawyer's review** and your postal address in `lib/legal.ts`. |
| Form consents | Four separate, unticked, required confirmations at sign-up; re-asked when documents change; each acceptance recorded with versions and server time (append-only). |
| Data minimisation | Location only during an alert or walk, latest point only; alerts 30 days, messages 90 days. No ads or analytics SDKs. |
| Third-party SDKs | Firebase (Auth, Database, Storage, Functions, Messaging), Google Play services location, Leaflet + OpenStreetMap, YouTube (privacy-enhanced) on one screen. All are listed in the Privacy Policy. |
| Dark patterns, hidden fees | None found. Consent boxes start unticked; deletion is in-app and on the web. |
| Fake reviews, unsupported claims | None found. The app states that delivery cannot be guaranteed and that it is not an emergency service. |
| Alt text | No `<img>` elements without `alt`. |
| Colour contrast | Four colours were below WCAG AA (4.5:1): light-theme tertiary grey, green and red, and dark-theme tertiary grey. Adjusted to ≥4.6:1 (`app/globals.css`). |
| Keyboard navigation | Global visible focus outline (`:focus-visible`). The only `outline-none` is on the unrouted AI-chat page. |
| Business details | Operator name and contact email are shown in the legal pages. **Postal address is empty**: fill in `LEGAL.postalAddress` before publishing. |
| Age consent | 18+ only, confirmed at sign-up; the Privacy Policy says children's data is not knowingly processed. |
| Unsubscribe link | N/A: Raksha sends only account emails (verification, email change) through Firebase; no marketing email. |
| Licensed fonts and images | System fonts only (no font files). Icons from lucide (ISC licence). App icon and store images are project files; confirm you own them. |
| Data deletion | In-app (Profile → Edit) and at `/delete-account`, plus email request. |

## Action needed from you

1. **Deploy the new database rules before testing sign-up on your phone.** The live project still has the old rules. They reject the new consent fields and the consent history, so creating an account, or accepting the updated Terms, fails on the build now installed. Command (only when you approve): `firebase deploy --only database`.
2. Revoke the Gemini key and delete it from `.env.local` (S-1).
3. Restrict the Firebase API keys in Google Cloud Console (S-2) and enable App Check (I-3).
4. Have the legal documents reviewed and fill in the postal address.

## Tests (emulators and JVM, 13 December 2026)

| Suite | Result |
|---|---|
| Unit | 29/29 |
| Database rules | 61/61 |
| Storage rules | 7/7 |
| Cloud Functions | 27/27 |
| Native (JVM) | 34/34 |
| End-to-end (full run) | 55 passed, 1 opt-in skip. The one failure in that run (a dropped Privacy Policy sentence) was fixed and its tests re-run. |
| End-to-end after the audit changes (app + account specs) | 38 passed, 1 failed: "SOS reaches an accepted contact". It passed 3/3 when re-run alone, so it is intermittent and timing-related; not fixed. |

Physical device: the build is installed and launches on the vivo I2127 (Android 14). No features have been exercised on it yet.
