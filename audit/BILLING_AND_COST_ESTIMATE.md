# Billing, quotas and abuse (Phase 2)

Date: 12 Dec 2026. These are **estimates from stated assumptions, not measurements.** No load test was run against the live project, as instructed. Prices were read on 12 Dec 2026 from firebase.google.com/pricing, the RTDB billing and limits docs, and the Cloud Run and Cloud Scheduler pricing pages. Check them in the console before relying on them.

## Prices used
| Service | Free | Paid (Blaze) | Source / confidence |
|---|---|---|---|
| Realtime Database storage | 1 GB | $5 / GB-month | Firebase pricing, read |
| RTDB download (incl. TLS/protocol overhead, including denied operations) | 10 GB/month (360 MB/day) | $1 / GB | Firebase RTDB billing doc, read |
| RTDB simultaneous connections | **Spark: 100.** Blaze: 200,000 per database | — | RTDB limits doc, read |
| RTDB writes | 1,000/s per database, 64 MB/min | — | RTDB limits doc, read |
| Cloud Storage (`*.firebasestorage.app`) | 5 GB stored, 100 GB/month download, 5k uploads, 50k downloads, **US regions only** | Cloud Storage rates (about $0.026/GB, $0.12/GB egress for legacy buckets) | Firebase pricing, read. Bucket region not checked (owner). |
| Cloud Functions (2nd gen / Cloud Run) | 2M invocations, 400k GB-s, 200k CPU-s, 5 GB egress / month | $0.40/M invocations; about $0.000024/vCPU-s, $0.0000025/GiB-s | Firebase pricing read; Cloud Run rates from search results only |
| Cloud Scheduler | 3 jobs per billing account | $0.10 / job / month | Search result, consistent across pages |
| FCM | Free | Free | Firebase pricing, read |
| Auth (email/password) | 50k MAU | **Price above 50k MAU not retrieved** | Firebase pricing, read |
| Auth phone (SMS) | — | Per SMS; **India rate not retrieved** (Identity Platform page didn't load) | Check the Identity Platform pricing page |

## Assumptions per active user per month
| Item | Assumption | Billed volume |
|---|---|---|
| App opens | 20 opens, each about 30 KB (handshake, profile, contacts, last messages capped by `INBOX_LIMIT`, alerts, activeSos) | about 600 KB download |
| SOS sessions | 0.5 (incl. tests), 15 min, 2 contacts, walking pace: about 50 throttled writes per contact | Native REST: 100 writes × about 4 KB (worst case: a fresh TLS handshake each time) = about 400 KB. Contacts' listeners: about 10 KB each. |
| Safe walks | 4 walks: set + remove | Negligible |
| Server walk check | 1 run/min for the whole project = 43,200 runs/month, about 1 KB each when idle | about 43 MB/month total (not per user) |
| Push function | 1 invocation per alert per receiver: about 1 per user per month | |
| Evidence clips | 0.3 red SOS × about 1.5 MB, each downloaded by 2 contacts. **No automatic retention on clips yet.** | about 0.45 MB stored (cumulative), about 0.9 MB downloaded |
| DB size | about 20 KB per user (profile, contacts, 30-day alerts, 90-day messages) | |
| New users | 20% of users are new each month; 1.3 SMS each | |

About **1 MB of RTDB download per user per month** typical, and about 3 MB worst case (short connections, many SOS tests).

## Estimate (USD per month, Blaze)
| | 100 users | 1,000 | 10,000 | 100,000 |
|---|---|---|---|---|
| RTDB download (1 MB / 3 MB per user) | 0 / 0 | 0 / 0 | 0 / about $20 | about $90 / about $290 |
| RTDB storage | 0 | 0 | 0 | about $5 |
| Cloud Storage (after 12 months of clips, no retention; egress) | 0 | 0 | about $1–10 | about $15 storage + about $10 egress. Higher if the bucket is outside the US free regions. |
| Functions (push + walk check) | 0 | 0 | 0 | about $0–5 (within the free tier unless instances stay warm) |
| Cloud Scheduler (1 job) | 0 | 0 | 0 | 0 (≤3 free per billing account) |
| FCM | 0 | 0 | 0 | 0 |
| Auth MAU | 0 | 0 | 0 | **Unknown above 50k MAU** (price not retrieved) |
| SMS for new users (20 / 200 / 2k / 20k users × 1.3) | Unknown; at an **illustrative** $0.05/SMS: about $1.30 | about $13 | about $130 | about $1,300 |
| **Total (excluding Auth MAU)** | **about $0–2** | **about $13** | **about $150–170** | **about $1,450–1,650** |

SMS dominates at every scale, and it is also the main abuse vector (see below). The SMS rate is a placeholder until you check it.

## What happens at limits
| Limit | Effect on emergencies | What to do |
|---|---|---|
| **Spark plan: 100 simultaneous RTDB connections** | Connection 101 is refused, so SOS writes queue on the phone and the screen shows "Sending…", not "sent". With a few hundred active users this can happen. | **Stay on Blaze** for any public release. |
| Spark plan: no Cloud Functions or Scheduler | No push to contacts, no server walk check | Blaze required (F-26: the trial ends 13 Mar 2027) |
| Spark download quota exceeded | Database stops serving until the next period | Blaze |
| Blaze RTDB 200k connections / 1,000 writes/s | Far above the estimates; at 100k users a mass event (e.g. a city-wide incident) could reach thousands of writes/s only with tens of thousands of simultaneous SOSes | Shard if needed; monitor |
| `notifyIncomingAlert` `maxInstances: 3` | 2nd-gen functions handle up to 80 concurrent requests per instance, so about 240 concurrent pushes. Beyond that, events wait for capacity and delivery is delayed. | Raise to 10–20 before 10k users. It is cheap, because it scales to zero. |
| `checkSafeWalks` 100 walks per run | More than 100 expiring in the same minute: the rest are handled in the next minute(s) | Fine to about 6,000 expiries per hour; raise BATCH if needed |
| Push rate limit (12 red / 6 other per sender→receiver per 10 min) | The alert is still stored and shown in the app; only extra pushes are skipped. The limiter **fails open** (on error, it sends). | Intentional |
| SMS quota or region block | New users can't finish sign-up. **Existing users are unaffected**: the phone claim stays on their account. | Turn on the SMS region policy (India only) and watch quota |
| Billing account disabled / card fails | Functions, Scheduler and Blaze-only features stop; RTDB falls back to Spark limits | Billing alerts to two people; a backup payment method |
| Budget alert | **Doesn't cap anything** (RTDB billing doc) | Use for alerting only |

## No arbitrary spending caps
Raksha does **not** add automatic billing shutdown (e.g. a budget-triggered "disable billing" function). That would silently turn off push and the server walk check during an emergency. Instead, abuse is limited per user, so one account can't run up the bill:
- Push: per sender→receiver budgets (red protected). An accepted contact can still write many DB entries (F-29), but each write is small and the receiver can remove or block them.
- Native retries: exponential backoff capped at 60 s; one pending fix, never a queue; 12 h TTL per session.
- WorkManager: network-constrained with backoff; unique work names (no duplicate jobs).
- Functions: `retryCount: 0` for the scheduler (no retry storms); the push function has no retries.
- Queries: all bounded. The walk check uses an indexed `deadline` query with `limitToFirst(100)`; client sweeps use `limitToFirst(100)`; the inbox uses `limitToLast(INBOX_LIMIT)`. No unbounded list queries were found in `lib/Store.tsx`.
- Gemini: the AI chat is excluded from routes and functions. The key in `.env.local` must be revoked (F-18). No Gemini calls ship.

## Abuse risks and controls
| Risk | Current state | Recommendation (owner, console) |
|---|---|---|
| Automated account creation | Auth default per-IP limits only; App Check not enforced (F-20) | App Check (Play Integrity) for Auth, Database, Storage and Functions, after a monitoring period |
| **SMS pumping / OTP toll fraud** | Phone sign-in is open to any number Firebase allows | **SMS region policy: allow only +91** (or your markets). Enable App Check on Auth. Watch SMS volume daily for the first month. |
| Notification spam | Push limit per pair; rules allow alerts only from accepted, unblocked, verified contacts | Same |
| Storage traffic | Clips ≤ size limit, only for the owner's alerts, contacts read via the download URL | Add a retention rule (e.g. delete clips after 90 days via Storage lifecycle) |
| Background writes | Only during an active SOS (native) or while the app is open | Same |
| Denied operations still billed | An attacker could hammer the DB with denied requests | App Check enforcement; Cloud Armor isn't available for RTDB |
