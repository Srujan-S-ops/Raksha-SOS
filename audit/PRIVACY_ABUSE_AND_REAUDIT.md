# Phase 2: re-audit of Phase 1 fixes, and privacy and abuse review

Date: 12 Dec 2026. Method: each Phase 1 fix was re-read for alternate paths: direct Firebase writes with a raw client, the native REST path, rule interactions, and tests that pass because of mocks. Every new finding below has a test that was run.

## 1. Re-audit of Phase 1 fixes
| Fix | Re-check | Verdict |
|---|---|---|
| F-01 delivery status | Status is derived from server-acknowledged writes and receipts written by the receiver. Wording claimed "Seen", which overstates what a receipt proves (see receipts below). | **Changed:** "Opened on your contact's phone" / "…opened on M" |
| F-02 verification in rules | Direct-write tests (raw client) still deny unverified accounts. The native layer uses the same rules with the user's ID token; no bypass. **New gap found:** the receiver could rewrite their whole copy of an alert (status, level, location) as long as `fromUser` was kept (F-30). | Fixed further |
| F-03/F-04 safe walk and early SOS | The JS walk worked only while the app ran. Now also covered by the native alarm and the server. | Superseded by native + server |
| F-05 double trigger | Native start is idempotent per alert ID; a different ID is refused (`another_session`). A cross-device race is still possible (F-39). | OK, residual noted |
| F-08 push rate limit | **Could suppress a real SOS:** one shared bucket of 6 per pair per 10 min meant a few orange "share location" alerts used up the budget, and the red SOS that followed got no push (F-31). Only the sender's own activity fills its bucket; others can't drain it (test "another sender's spam doesn't touch budget"). | Fixed: red has its own budget of 12 |
| F-09/F-10 location throttle and age | The web throttle was fine. The native version had a distance filter that stopped the heartbeat (F-36). | Fixed (emulator A6) |
| F-11 evidence rules | Unchanged and re-run (storage 7/7). Old download URLs still work after revocation (F-22). | Residual, documented |
| F-13 sign-out notice | Native: sign-out calls `haltNative()`, so the service stops and nothing keeps writing after logout. Account disabled: B8. | OK |
| F-15 emulator code in release | The native emulator endpoints are refused in non-debuggable builds; the release bundle was inspected and has none. | OK |
| Location after stop | Stop left the last location in contacts' copies, and a late or queued write could add it back (F-32, F-34). | Fixed: stop clears it; rules accept location only while `status=='active'` |
| Alert IDs | Free-form IDs let a sender write the same ID to different contacts with different content, and stopped the walk paths from sharing one ID. | Fixed: `alert_{senderUid}_{digits}` enforced by rules (F-33) |
| Account deletion | Didn't end a running alert, remove `safeWalks/{uid}`, or stop the native session (F-38). | Fixed |

### Does the phone requirement prove ownership?
- The rules check `auth.token.phone_number != null`. `phone_number` is a reserved claim: a client can't set it. Only Firebase's SMS verification or the Admin SDK can, and Firebase allows one account per number (the emulator refused a duplicate with `PHONE_NUMBER_EXISTS`). So it proves **someone received an SMS to that number when it was verified**.
- It does **not** prove current ownership: recycled SIMs or a lost phone carry over. It is not re-checked later.
- **Test phone numbers** in Firebase Console → Authentication → Phone produce real claims without an SMS. The owner must make sure that list is empty in production.
- The number a user types for each *contact* (used for SMS backup and Call) is not verified, and nothing checks it against the contact's account. A typo sends the SMS backup, with location, to a stranger (F-43, Low).

### Do read receipts mean an authorized recipient viewed the alert?
- Only the receiving account can write `seen` (rules: `auth.uid === $uid`). The alert must exist, the value must be `true`, and the receiver can't change anything else. The app writes it only when the alert is on screen and the page is visible.
- It proves the **receiver's signed-in app displayed it**. It does not prove a human read it: the phone could be unattended, and a modified receiver client could write it without displaying. That is why the wording now says "Opened on…" and never "Seen by" or "Read by".

### Can the push limit suppress legitimate SOS pushes?
- Before Phase 2: yes, through the sender's own orange or yellow alerts (F-31).
- Now: red has a separate budget of 12 per sender→receiver per 10 min. Other senders can't touch it. When over budget, the alert is still stored and shown in the app (only the extra push is skipped), and the limiter fails open on errors. Tests: `functions/test/alertPush.test.js` ("orange burst cannot suppress red", "another sender's spam…").

## 2. Privacy and abuse review (stalking and harassment)
| Threat | Control | Status |
|---|---|---|
| **Continuous tracking** by a contact | Location is written only during an active alert. Native sharing runs only during an SOS, always with a visible notification, and has a 12 h TTL. No background location permission. Walks don't track. | OK |
| **Historical location** | Only the latest point is stored (overwritten), never a trail. It is cleared on stop, and the rules refuse location on a stopped alert. Alerts are deleted after 30 days by the contact's app (client sweep). | OK; residual: a contact who never opens the app keeps the stopped alert without location. Recommend a server-side retention job. |
| **Impersonation** ("Mom", "Police") | The alert shows the receiver's own saved name for the sender (Phase 1 e2e). Contact requests show a requester-chosen name (F-23). | F-23 still open: show the Safety ID on requests |
| **Unauthorized contact registration** | Linking needs the receiver's acceptance; the rules refuse self-made links (e2e "strangers…"). | OK |
| **Access after consent withdrawn** | Removing or blocking deletes the link; the rules then refuse writes. Native gets 401 and drops that contact (emulator B3). Existing alerts in the remover's own inbox are theirs to delete. | OK |
| **Old evidence links** | Download URLs keep working after revocation until the clip is deleted (F-22). | Documented. Recommend Storage lifecycle deletion (e.g. 90 days). |
| **Lock-screen exposure (sender)** | Native notification: no names, no location, private with a public version (emulator A4, D5). Duress uses a minimal "Raksha / Running" notification on a secret channel. Android requires a notification for an FGS; it can't be fully hidden. | OK, limitation documented |
| **Lock-screen exposure (receiver)** | The FCM push title includes the receiver's saved name for the sender, with channel visibility `public`. Anyone looking at the contact's locked phone can see "{name} needs help". | **Open (F-41, Low, product decision):** urgency vs privacy. Option: `private` with a public version "Raksha: emergency alert". |
| **Phone numbers** | Own number: verified, in Auth only; not shared with contacts. A contact's number is entered by the user and stored only in their own `contacts` node. | OK |
| **Notification spam** | Per-pair push budgets; blocking; alerts only from accepted, verified contacts. Unlimited DB writes from an accepted contact remain (F-29). | Residual |
| **Logs and crash reports** | No crash reporter. New native logs (`RakshaWalk`) contain timing and outcome only. The function logs counts and IDs, no location. | OK |
| **Retention** | Alerts 30 days, messages 90 days (client sweep). Fired walk records 24 h (server). Native state cleared on stop; token released. | Partial: evidence clips have no retention yet |
| **Device theft** | The refresh token is KeyStore-encrypted (D6) and removed when unused (D7). The Safety PIN lockout is from Phase 1. | OK |
| **Account deletion** | Now also ends a running alert (clears location in contacts' copies), removes `safeWalks`, and halts native. Copies of past alerts in contacts' inboxes have no location and expire through the sweep. | OK |

**Do contacts receive only what they are authorized to see?** Yes, in the rules tested:
- Only accepted, unblocked contacts receive alerts.
- Location only while the alert is active.
- No trail is kept.
- Messages are create-only.
- Receivers can't alter alert content.
- Native writes go through the same rules.
