# F17 staff security, session and recovery QA

Start from F16 commit `0cc75fa` with the uncommitted F17 files present. Use only synthetic accounts, documents and patients in an isolated database. Simulate storage and OCR failures. Keep live Vision off. Do not edit shared credentials or use real patient data. Use [the F17 brief](stitch/security-session-and-recovery-states-prompt.md) and only F17 design frames.

## Automated baseline

Run from a clean local copy with dependencies installed and a local MongoDB executable available. The existing harness starts a temporary database and a production HTTP server. Verify that the suite actually runs with no skipped tests.

```powershell
npm run lint
npm run build
npm run typecheck
$env:F09_MONGOD = (Get-Command mongod.exe -ErrorAction Stop).Source
node --test scripts/staff-access.test.mjs scripts/recovery-controls.test.mjs
git diff --check
```

If mongod is outside PATH, set F09_MONGOD to its full executable path instead. Expect 17 passes across both files. Run the following browser checks separately using the synthetic staff environment.

## Review fixes to retest

- Disconnect with a private record open and a session check in flight. Deliver its late successful response. The workspace must remain hidden. Revoke the account elsewhere, reconnect and verify no brief preview. Repeat without revocation, checking that only a fresh successful validation reveals the draft.
- Make an identity or clinical edit, switch to the original image on mobile, then use browser Back. Stay or Escape must keep the URL and draft. Repeat Back and choose Discard. Verify a single navigation to the intended previous page. Repeat after saving, with no prompt.
- Delay a write past timeout, return a negative receipt, then let the original commit before retry. The same save ID must recover the success after a 409. Simulate a status outage after that 409 and retry the check. With no matching receipt, expect Reload and compare.

## Browser checklist

1. **Role boundaries** — Exercise Doctor, Admin-level edit, Scan / limited edit and View only at 390 and 1440 px. Directly open /staff/users as a receptionist and /staff/uploads/new as View only. Verify safe destinations Back to dashboard and View uploads. Repeat without cookies and with a revoked session. Check that no private navigation or record appears during loading.
2. **Session loss** — With two independent sessions, open patient search, the private viewer, an identity draft and a capture draft in turn. In the second session change or disable the first account. Trigger focus or a protected request and also check the periodic session check. Test expiry using a short-lived synthetic session. Confirm the correct notice, closed dialogs, cleared previews and drafts, no discard prompt blocking sign-in, and no previous patient on browser Back or after signing in as someone else. Confirm revoked API calls fail immediately.
3. **Service failure** — Simulate a timeout or 503 on /api/v1/session while the viewer is open. Confirm the workspace disappears and keyboard focus cannot enter it. Retry once with the outage continuing, then restore the service and retry. Repeat with a revoked account before retry. Check manual recovery without repeated requests while paused.
4. **Records and documents** — In history and upload review simulate a temporary image failure, a missing or reassigned source, and access loss. Verify distinct messages, authorized Retry, safe navigation, no stale image, raw error, object key or signed link displayed. Repeat the F16 checklist below.
5. **Interrupted uploads** — On a physical phone capture synthetic pages. Go offline before sending and during transfer. Confirm private content is hidden offline. Reconnect and verify the draft in memory only after a successful session check. Drop a confirmation response after server success, then retry. Expect status checking and one receipt. Simulate a new reservation returning 429 with Retry-After, verify countdown and re-enable time, and check existing receipts remain accessible. Simulate the monthly OCR cap and confirm saved originals remain available without a second upload.
6. **Interrupted saves** — For both identity and clinical changes, double-click Save, block the write before delivery, and separately drop only the response after a commit. Block the status check once, then restore it. Verify Check save status, manual Retry save only when unconfirmed, one committed modification and one receipt. Use two tabs to create a 409. Reload and compare before saving, checking draft preservation and correct reviewer/time in IST. Confirm only affected clinical reviews reopen.
7. **Unsaved edits and accessibility** — Exercise Stay, Escape, Discard changes, navigation, refresh and tab close. Check first action focus, focus return, keyboard-only operation, announcements during checks and saves, 44 px touch targets, reduced motion, sticky actions and horizontal overflow. Repeat any failures after reconnecting.
8. **Carried regressions** — Complete the earlier matching, phone-only creation, ID/email search, staff/doctor review, attached-source reassignment, sibling isolation, multiple cards and same-day visit scenarios listed in the [tracker](../project-status.md) under consolidated F13–F15 QA.

Record passed, failed and untested cases separately with role, viewport, reproduction steps and sanitized evidence in project-status.md. Remove only fixtures created for this run. Backup and restore testing is deferred to V2-04. Keep the synthetic demo, privacy review and F07 benchmark separate from browser sign-off.

## F17 code review handoff

Review the complete working tree against `0cc75fa`. Run `git diff 0cc75fa` and `git ls-files --others --exclude-standard`. Open the untracked files separately, including save-marker.ts, save-status/route.ts, access-loss.ts, recovery.tsx, upload-recovery.tsx and recovery-checks.mjs.

- Trace signed session validation, account revision, expiry and server-side role checks through staff pages, private APIs and the viewer. Check for sensitive data in responses, browser restoration, caches, previews, failure messages and logs. Inspect the guard during outages, tab changes, redirects and late responses.
- Trace X-Save-ID from each editor into the same Mongo transaction as the mutation. Check actor isolation, access after revocation, the partial unique index, invalid IDs, concurrent replays, stale revisions, and rollback. Confirm status reads expose only a boolean and manual retry retains the original ID and revision.
- Inspect upload cancellation, reservation idempotency, retry timing and the distinction between storage failure and OCR limits. Check keyboard handling, dialog cleanup, draft lifetime, responsive styling and coverage in scripts. Verify the history test still asserts distinct IDs, pagination and the expected date.
- Report findings by severity with file, line, impact and reproduction steps. Identify any remaining test gaps. Leave F17 uncommitted for approval.

# F16 prescription history and secure document viewing

Use an isolated synthetic database. Keep the F13–F15 checks below and repeat any outstanding regressions during this pass. History is read-only. Use F14 and F15 to prepare a patient with two cards, a repeated photo showing the same visit, a same-day pair, an unknown visit date and at least one multi-page upload. Include a second patient with no cards. The automated suite simulates all external services.

1. Open Patients, search for a shared mobile, open a patient and return to results. Verify the previous search, position and focused row. Check the empty patient, multiple cards, identity status, latest upload times in IST, consultation dates and independent clinical review badges. Check the View card history link from F15.
2. Open a card. Verify Consultations and Uploaded copies at 390 px and 1440 px. Check newest visits first, same-day IDs distinct and undated visits last. One visit should have two source references without a second visit being created. Check pagination, incomplete extraction and no linked copies.
3. Open a visit, compare with a prior visit, then return. On desktop compare side by side. On mobile check the return control. Verify the same tab, position and keyboard focus on return. Check corrected values, unreadable vs absent fields, review attribution and re-review status.
4. Open a source on page two. Check patient, card, timestamp and page, switch copies, zoom in and out, fit the page, use keyboard controls and close with Escape. Verify focus returns to the opening button. Test offline, reconnect and Retry. Switch patients and ensure no previous preview remains.
5. Check all four roles. View only has no capture or review actions. Scan can capture. Doctor and Admin-level edit can view raw text and open clinical review. Check sign-out, expired and revoked sessions, wrong patient or card, and a reassigned upload using an old history link. The previous card must no longer serve that original. Confirm no storage credentials, object keys or public image links appear in history responses.

# Combined F14 and F15 handoff

The user confirmed F14 and F15 sign-off. Retain these cases for regression testing. Review F14 commit `bc21247` and the F15 commit together. Run the F13 manual follow-up and F14 checks below, then continue from a linked, completed synthetic upload. No live provider calls are required for the automated suite.

## F15 prescription cards, corrections and review

1. At 390 px and 1440 px, open Uploads → Review extracted text → Review identity → Continue to prescription card. Verify an unlinked upload directs you to identity review. Check keyboard access, mobile Original and Fields tabs, page selection, zoom, stale sessions, and cancel with unsaved edits.
2. Choose a new card, checking the patient and reference first. No card is preselected. Confirm the saved card remains available when you return later. Create another card for the same patient and check they stay separate.
3. Use a second upload showing an earlier visit plus new writing. Compare previous and current originals. Attach to the existing card and explicitly link the earlier visit by reference. Add a separate visit on the same day, leave another entry unresolved and later resolve it. Check that unknown dates stay unknown and that existing corrections survive linking.

   **P1 reassignment regression** — After verifying a shared consultation, open Review identity → Correct link on one attached upload. Select a different synthetic patient. Check both confirmations are required and cancel once. Confirm the move. The upload should return to Pending review with its original and OCR intact. Choose a card under the corrected patient. Verify the former card, other snapshots and consultations remain with the prior patient. Check the reassignment event, actor, time and previous mapping in the isolated database. Test stale confirmation and View only denial.
4. View only can read saved fields. Scan can attach a card but cannot reconcile, change or review clinical fields. Admin-level edit and Doctor can reconcile, correct and mark staff-reviewed. Only Doctor can verify. Check raw transcription stays restricted to Admin-level edit and Doctor. Check the original photo and machine transcription remain unchanged.
5. Save corrections separately from staff review. Mark a dose Unreadable and leave another optional field blank. Verify only readable fields as Doctor. Confirm actual reviewer, IST time, unresolved fields and review history. A consultation with no readable values cannot be verified.
6. Change a verified consultation shared between two uploads. Check Needs re-review, historical reviewer, Pending review on both uploads, and unchanged sibling consultations and identity verification. Edit only the identity and check clinical verification is preserved. Confirm repeated saves and simultaneous sessions cannot duplicate visits. Test a stale edit with Reload and compare and a lost response with Retry.

## Code review scope

Check the MongoDB transaction boundaries, role and origin checks, patient and card ownership, concurrent changes, duplicate submissions, read projections and the separation of clinical and identity histories. Include the upload-scoped card endpoint, dashboard invalidation and indexed lookups. F16 will provide the broader patient history view.

# F14 patient matching and identity resolution

Use synthetic fixtures and an isolated MongoDB replica set or Atlas development database. Patient creation and linking require transactions. The automated harness starts its own temporary single-node replica set. The F14 workflow opens from Uploads → View status or Review extracted text → Review identity. Complete the two F13 checks below in the same browser session.

1. Check 390 px mobile and 1440 px desktop. Inspect page selection, zoom, hide/show original and working values retained across pages. Test keyboard navigation, cancel with unsaved edits and return to a filtered list.
2. Compare with synthetic F11 fixtures. Search 00000 00000 and check PT-1042, PT-1043 and PT-1044 separately. Search Mira and check PT-1071 as well. No patient should be selected automatically. Use 1111111111 to test Show more matches. Search by ID or email without changing the working identity.
3. Confirm a link with missing email and verify the stored patient still has its original email and verification status. Inspect the dashboard and Needs identification queue. The upload should leave that filter and retain its clinical status. Correct a wrong link with explicit confirmation. Check that only the selected upload moves.
4. Create separate name-only and phone-only patients, including a shared number. Check that the generated IDs are distinct and unverified. With email alone, keep the upload in Needs identification. Try two simultaneous submissions of the same upload and confirm one result. Check Reload and compare after concurrent edits.
5. Check View only has no matching or edit actions. Scan and Admin-level edit can resolve, correct and staff-review identity. Only a doctor can doctor-verify. Correct a verified name or phone, confirm fresh identity review is needed and search by the new value. Confirm prescription review and the original have not changed.
6. Interrupt a save and try Retry. Confirm no duplicate creation, test revoked sessions and inspect audit metadata in the isolated database. The independent card and clinical review workflow belongs to F15.

# F13 manual follow-up during F14 QA

Start the F14 journey with a newly confirmed synthetic upload. Check that OCR starts automatically without pressing Start extraction. Interrupt the status fetch, restore connectivity and choose Reload status. Confirm the original reference, page count and one processing attempt, then continue into Review identity. Use simulated services unless a live test has been authorized.

# F13 processing and review queue

For the recovery regression, use simulated storage and Vision. Seed two unclaimed processing uploads and open Failed so both are hidden. One list request should recover both short jobs exactly once. For a longer backlog the browser should continue refreshing every eight seconds until global processing finishes, even on an empty filtered page. Without an open queue or another request, work left beyond the server time window waits for the next queue visit.

Use synthetic data only. F07 Stage B is still required before any real prescription. For a local run use the staff setup below and [private R2 setup](cloudflare-r2.md).

- Live extraction defaults off. Use `npm run dev` and open /staff/uploads. A new confirmed upload should show Original saved and Waiting to process. Its private original should open without Vision.
- For automated coverage run `npm run build`, set `F09_MONGOD` to the absolute path of a local mongod executable and run `node --test scripts/staff-access.test.mjs`. Expect thirteen passes and no skips. The production HTTP harness uses temporary MongoDB, simulated storage and a simulated Vision response. It also exercises concurrency, partial recovery, raw-text restrictions and the usage cap.
- Only for a separately authorized live synthetic test, configure Google Application Default Credentials on the server and set `OCR_ENABLED=true` and `OCR_MONTHLY_PAGE_LIMIT=1` in .env.local before restarting. Use a fresh, isolated database with no outstanding jobs. Use scripts/fixtures/vision-synthetic-card.png. Restore disabled mode and restart afterwards. Each attempted page can incur charges. The server counts reservations by UTC month per database, including provider errors. It accepts lower integer limits up to 500. Other databases, standalone smoke scripts and direct Google calls are outside this counter.

## Manual checks

1. At 390 and 1440 px check the receipt, dashboard chips, filters, overlapping statuses, empty results, keyboard focus, Previous and Next with over 20 uploads and Back to uploads. Check that queue rows have no clinical text or thumbnails.
2. With enabled synthetic processing, confirm a new upload starts automatically. Existing waiting uploads require Start extraction. Leave and reopen the queue. A queued job can be picked up when the queue or detail is read. A claim interrupted for five minutes should become Failed on the next read. Recovery depends on these requests when the original background function stops.
3. Compare each page with its read-only fields, including mobile Original and Extracted views, zoom, multiple dates, missing fields and unreadable text. Check that completing extraction leaves identification and review outstanding. No patient or verified record should be created.
4. Check all four access levels. Only doctors and Admin-level edit can access raw transcription. View only cannot start or retry. Revoke a session and check direct original and extraction URLs. Confirm no public storage links, private keys or transcripts in the list.
5. In isolated tests simulate a provider error after page one. Check that retry retains saved results and the original reference. Confirm two manual retries maximum, simultaneous retry safety, no retry after success and no provider call at the cap. Interrupt a status fetch and check Reload status does not create another attempt.

# F08 and F08A manual QA

Use Node 24 and a dedicated synthetic MongoDB database. From the project root run npm ci on a fresh checkout. Copy .env.example to .env.local if absent. Set MONGODB_URI with an explicit database name and STAFF_ORIGIN to http://localhost:3000 without a trailing slash. Generate STAFF_SESSION_SECRET locally with the following command and save the output only in .env.local.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Run npm run dev. Use localhost consistently. In a second terminal run

```powershell
node --env-file=.env.local scripts/invite-doctor.mjs doctor@example.invalid "Test Doctor"
```

The printed URL is a private one-time credential. Open the entire URL including the fragment in a browser. It expires after 24 hours. Use HTTPS for deployment.

Repeat the command with the same email in uppercase, then try an active doctor and a pending receptionist email. Each must exit with code 1 and print no setup link. Verify the original invitation still works and no account or invitation was replaced. An expired invitation also blocks a new invitation for that email.

1. Open /staff signed out. Expect sign-in. GET /api/v1/session should return 401.
2. Open the invitation. Confirm the fixed identity and set a password of 15–128 characters. Check mismatch and reuse errors. Sign in with the invited email. Expect the doctor workspace and a 200 session response.
3. Sign out and revisit /staff. Confirm access is denied. In a second tab check that focus refreshes the expired state. For a synthetic active account increment users.revision while signed in and check the next session request returns 401.
4. From /staff/login select Request staff access. Submit a different synthetic email and repeat with a different password. The original account should stay pending. Its original password should show pending guidance. The second password should fail. No role selector or private access should be available.
5. Check /staff/expired and /staff/denied, keyboard focus, narrow phone widths and desktop. Check the public homepage signed out. Record any failed steps without credentials, cookies or invitation links.

Account help is manual. No password reset service is configured.

## F12 · Prescription capture and upload

Use synthetic images only. Follow [private R2 setup](cloudflare-r2.md) for the live integration check. The isolated staff test uses a temporary MongoDB and a loopback object store with dummy credentials. It checks the API and signed header requirements without validating Cloudflare credentials or browser CORS.

1. At 390 and 1440 px, check /staff/uploads and /staff/uploads/new. Doctors, Scan and Admin-level edit receptionists can capture. View only can see the queue without capture or retry and is denied on direct navigation to capture. Signed-out and revoked sessions must lose access.
2. Test a real phone camera with a synthetic sheet over HTTPS. Check saved image selection when camera permission is denied. On desktop drag images in. Exercise JPEG, PNG and WebP, up to five pages of 10,000,000 bytes each. Reject an empty, unreadable or oversized file, PDF and a sixth page. Previous valid pages should remain. Use still images up to 64 megapixels.
3. Select thumbnails, enlarge and close, retake or replace a page, remove one, check the new count and cancel with Keep editing or Discard. Removing the last page returns to capture. No upload should occur before explicit submission.
4. Submit two pages. Check that editing and duplicate submission are unavailable. Interrupt the second transfer. Retry in the same tab and verify only the remaining page needs delivery. Simulate a lost confirmation and verify one upload reference, one snapshot, ordered pages and one creation event with actor and timestamp.
5. Confirm queue order, receipt fields and IST time. Check the reference appears once on the dashboard. Do not expect OCR results. Test more than 20 synthetic uploads for Previous and Next. The queue and receipt must omit filenames, object keys, credentials and signed URLs.
6. Confirm a direct anonymous read of a synthetic original is denied. Check session expiry, retry after a temporary outage, offline before submission, and lack of access to another account's unfinished transfer. Never include signed URLs, credentials or real patient content in QA evidence.
7. Use the isolated staff integration test for rate and body limits. Check that valid 4,096-byte JSON is accepted and larger requests return 413 with or without Content-Length. Only the first 20 distinct reservations per account within ten minutes should succeed. Check 429 and Retry-After for new keys, successful retries and confirmations at capacity, and independent limits for other users. Avoid generating bulk reservations in the connected bucket.

## F11 · Patient search and details

Use an isolated synthetic database with test staff accounts. Import [f11-patients.json](../scripts/fixtures/f11-patients.json) once into its empty `patients` collection as a JSON array. The automated staff test imports the same fixtures into its own temporary database. The app never seeds patient data on startup.

After importing, confirm that `MONGODB_URI` in your shell or `.env.local` selects the intended synthetic database. Run `npm run patients:index` from the repository root. It creates the compound MongoDB index and adds derived search fields in batches of 100 to records missing them. A second run should report zero updated records. Until setup finishes, searching should show a setup message instead of partial results. Retry after setup.

1. At 390 and 1440 px, check signed-out protection on /staff/patients and /staff/patients/PT-1042. Repeat the signed-in flow with a doctor and View only, Scan and Admin-level edit receptionists. All can search and view. Only doctors see Staff access.
2. Open Patients without a query. Expect no records. Try blank input, an unknown name, Edit search and Clear. Check visible keyboard focus and mobile safe areas.
3. Search from the dashboard for `00000 00000` and repeat with `+91 00000 00000`. Expect PT-1042, PT-1043 and PT-1044, a shared-number warning, no automatic selection and a missing-name label. The address bar and UI network request URL must omit the search text.
4. Search `mir` to find two Mira Sample records. Check the distinct IDs, the missing phone on PT-1071 and verified status on PT-1042. Search `mira@example.invalid` and `PT-1043` separately. Check optional email and unverified status. Details must be read-only.
5. Search `Page Fixture`. Confirm 10 results then 2, with no overlap. Open the second result on page two. Back to results should restore query, page, scroll and focus. Check Previous. Reload should clear the in-memory search.
6. Test delayed responses, Retry after a failed search and unavailable detail at /staff/patients/PT-missing. Revoke a test session and confirm access is lost. Patient API responses must be private and use no-store. Check that audit events contain actor, time and record references without query text, contact details or clinical data.
7. Search for `ira`, `ra Sam`, `PT-1042` and `MIRA@EXAMPLE.INVALID`. Confirm two name results and one exact result for each identifier. Check that `zra Sam` returns no results even though the final three letters match.

## F10 · Dashboard preview

Use synthetic data only. Compare the six F10 Stitch screens at 390 and 1440 px.

1. Visit /staff/dashboard signed out. Verify sign-in is required and successful login lands on the dashboard. Open Account, check the name and role, then sign out. Confirm that reloading the dashboard requires sign-in.
2. Check the desktop sidebar and mobile bottom navigation with a keyboard. Ensure navigation leaves the last row visible, focus is visible and no horizontal scrolling is needed.
3. Compare the doctor's pending count with Staff access. Check that view-only, scan and admin-level receptionists cannot see that count or link and cannot open /staff/users directly.
4. Confirm search opens Patients with the entered query. Capture is hidden for view-only accounts and opens /staff/uploads/new for upload-capable accounts.
5. Check Needs identification, Pending review, Processing and Failed against synthetic uploads. Each filter changes only Work queue. Check Clear filter, empty results and recent lists limited to five. Verify no raw OCR, storage keys or patient contact details are shown.
6. Check loading under throttling, empty lists on an empty database and Retry after restoring a simulated database outage in an isolated environment. Change a receptionist's permissions in another session and confirm the old dashboard session loses access on refresh.
7. Tab to Account in the navigation and press Enter. The account menu should open with focus on its summary. Press Tab to reach Sign out.
8. Confirm staff totals stay consistent during search and pagination. After an approval or rejection, reload the doctor dashboard and check the pending count immediately. Direct edits to synthetic fixtures can take up to 30 seconds followed by a refresh to appear in totals.

## F09 · Staff access

Use synthetic accounts only. Check at 390 px and 1440 px.

1. Sign in as a doctor and open Staff access from /staff. Check all four filters, search, empty results and keyboard navigation.
2. Review a pending request. Approval requires identity confirmation and a permission. Cancel the dialog and confirm nothing changed. Reject, reopen and verify sign-in stays blocked until approval.
3. Open the same request as both doctors. Approve with one doctor. The other doctor's stale decision should prompt a refresh. Check the responsible doctor and time.
4. Sign in as the approved receptionist in two browsers. Check that /staff/users goes to the denied screen and GET /api/v1/users returns 403, including with Admin-level edit.
5. Change permission as a doctor. Both existing sessions should get 401 from /api/v1/session on the next request. An idle workspace checks on focus or within about a minute. Sign in again and check the new permission. Disable, then re-enable with a new level. Old sessions must stay invalid.
6. With more than 20 synthetic accounts in one status, check Next and Previous. Search for a name or email from a later page. Check that changing search or status returns to page one, totals stay accurate, and the last page has no enabled Next button.

For isolated automated QA use Node 24, a production build, free local ports 43871 and 43872 and a local MongoDB executable. Set F09_MONGOD to its full path and run `node --test scripts/staff-access.test.mjs`. Without that variable only the permission test runs. The integration test creates synthetic sessions directly and checks the production HTTP API.
