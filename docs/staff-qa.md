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

## F10 · Dashboard preview

Use synthetic data only. Compare the six F10 Stitch screens at 390 and 1440 px.

1. Visit /staff/dashboard signed out. Verify sign-in is required and successful login lands on the dashboard. Open Account, check the name and role, then sign out. Confirm that reloading the dashboard requires sign-in.
2. Check the desktop sidebar and mobile bottom navigation with a keyboard. Ensure navigation leaves the last row visible, focus is visible and no horizontal scrolling is needed.
3. Compare the doctor's pending count with Staff access. Check that view-only, scan and admin-level receptionists cannot see that count or link and cannot open /staff/users directly.
4. Confirm search is disabled for everyone until F11. Capture is hidden for view-only accounts and disabled for upload-capable accounts until F12.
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
