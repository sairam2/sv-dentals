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
4. Confirm search opens Patients with the entered query. Capture is hidden for view-only accounts and disabled for upload-capable accounts until F12.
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
