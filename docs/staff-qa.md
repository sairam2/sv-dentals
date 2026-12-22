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

Receptionist approvals belong to F09. Account help is manual. No password reset service is configured.
