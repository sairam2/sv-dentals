# SV Dentals — Codex project instructions

## Product sources

- Read docs/PRD.md (approved V1 baseline), docs/USER-FLOWS.md (review draft) and project-status.md before implementation.
- Respect feature IDs, dependencies and release exclusions. Prioritize M1 public showcase before private features. M1 must run without a database, OCR or staff login.
- Implement the requested feature only. Do not build unrelated features or silently change approved requirements. If requirements conflict or an irreversible/security-sensitive decision is needed, ask for clarification.
- Review existing files and applicable narrower instructions before changing anything. Preserve existing work.

## Feature execution workflow (mandatory)

1. Identify the feature ID in project-status.md. Confirm prerequisites and acceptance criteria. If no ID exists, propose a tracker entry rather than silently expanding scope.
2. Set its status to In progress while implementing. Plan a small verifiable change; record blockers and assumptions.
3. Implement using existing project conventions. Add or update relevant tests; run available lint/typecheck/test/build commands as applicable. Inspect actual outputs; do not invent successful checks.
4. Update project-status.md in the **same change**: status, evidence, date, files/behaviour, actual checks, unresolved issues and next recommended action. Use Ready for review if required approval remains; Done only when acceptance criteria and required review are met. Blocked if a dependency prevents proceeding. Keep historical log entries.
5. Summarize feature IDs, changed files, actual verification and remaining tasks to the user. Do not claim deployment/commit/push unless performed. No commits, pushes or publishing unless requested.

## Engineering and data handling

- Prefer Next.js / React for the responsive frontend and server-side backend, MongoDB for private data and Google Cloud Vision as selected OCR provider. Confirm exact versions and technical decisions before new dependencies.
- No real medical records in development/test/demo, logs, GitHub, unapproved AI tools, screenshots or analytics. Use synthetic samples. No secrets in source; provide placeholders in .env.example only when needed.
- Doctor-only staff administration/verification; apply RBAC server-side to all private routes and actions. Account revocation or permission changes take effect on existing sessions. Keep private objects private and authorize document access. Preserve original snapshots, untrusted raw OCR and actual actor/time verification/correction metadata.
- Do not uniquely index mobile number or name. At least one of name/phone is necessary for a patient record; email optional. Missing both retains unmatched upload. Never silently merge identities or invent unreadable text. Treat duplicate submits safely and retain previous card snapshots.
- Baseline security and modification logging belongs to V1 from implementation onward. Full audit dashboard, appointments, patient portal, WhatsApp reminders and multi-location are excluded from V1.
- Public site: use clinic-approved facts and authorized imagery. Never fabricate contact details, qualifications, affiliations, treatments, reviews or claims. Placeholder content must stay in development previews.
- Mobile-first, accessible UI with clear loading, empty, error, denied and retry states. Keep receptionist workflows simple.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
