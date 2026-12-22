# SV Dentals — Project status

**Updated:** 22 December 2026 | **Product baseline:** [PRD v1.0](docs/PRD.md) | **User flows:** [Draft v0.1](docs/USER-FLOWS.md)

**Current milestone:** M1 — Public portfolio showcase. **Current features:** F01–F04 are Ready for review. F05 (contact and directions) is Blocked pending verified contact details.

## Status conventions

- **Not started** — no implementation or validation verified.
- **In progress** — work underway; note the concrete next action.
- **Blocked** — dependency, missing content, or decision prevents progress; name it.
- **Ready for review** — implementation and checks complete, awaiting user/clinic review.
- **Done** — acceptance criteria satisfied, checks recorded, required review complete.
- **Deferred** — explicitly outside the current release or superseded with an approved reason.

A milestone is complete only when every required feature is Done; a preview does not mean production-ready. Do not mark a task done based on a plan, generated design, unrun test or assumed deployment. Update this file in the same change as each completed or partially completed feature.

## Milestone M1 — Public portfolio showcase (first release increment)

No MongoDB, OCR, staff account or clinical data dependency for the public showcase.

| ID | Feature | Depends on | Status | Completion evidence / acceptance |
|---|---|---|---|---|
| F00 | Repository and Next.js app foundation | — | Done | App Router shell, TypeScript/ESLint configuration, README and installed dependencies verified. `npm run lint`, `npm run typecheck` and `npm run build` passed on 2026-12-22. |
| F01 | Public homepage and navigation | F00 | Ready for review | Responsive desktop/mobile navigation and public wordmark use the confirmed clinic name. Homepage hero and contact anchors are implemented; phone/directions links await verified details and visual/content review remains. |
| F02 | Clinic profile/about | F01 | Ready for review | Responsive clinic overview section uses factual draft copy and the confirmed Triplicane location. Clinic review and authorized imagery remain outstanding. |
| F03 | Doctor profiles | F01 | Ready for review | Landing page links to responsive profile routes for both named doctors. Qualification, biography, affiliation and image content is omitted until clinic verification/authorization. |
| F04 | Treatments and services | F01 | Ready for review | Responsive four-card treatment section added. Items are explicitly labeled example content and must be replaced with clinician-approved services before publication. |
| F05 | Contact and directions | F01 | Blocked | Contact section shows the confirmed Triplicane location. Verified phone, street address, hours and a precise directions destination are still needed to add working call/directions links. |
| F06 | Public site quality and deployment preview | F01–F05 | Not started | Responsive, accessibility, metadata, links, lint/type/build and smoke checks; review preview, record deployment URL if actually deployed. |

**Milestone gate:** showcase can run without clinical backend. Only publish verified content with clinic approval; placeholders are local-preview only.

## Milestone M2 — Technical foundations and staff portal

| ID | Feature | Depends on | Status | Completion evidence / acceptance |
|---|---|---|---|---|
| F07 | Technical design and Google Cloud Vision POC | M1 (may run independently) | Not started | Synthetic 30–50-card benchmark, cost cap, accuracy/edge-case report; choose implementation details; approve HLD, data model and API contracts before affected features. |
| F08 | Staff authentication and protected shell | F00, F07 | Not started | Individual doctor accounts provisioned securely, login/logout, session revocation, server-side access protection; no hardcoded credentials. |
| F09 | Receptionist signup and approval/RBAC | F08 | Not started | Pending accounts denied; doctor-only approval/permission changes/disable; all three receptionist levels enforced server-side including active sessions. |
| F10 | Role-aware private dashboard | F09 | Not started | Responsive search/upload/queue entry points, states and permitted controls; no fictitious appointments/follow-ups. |

## Milestone M3 — Patient and prescription workflows

| ID | Feature | Depends on | Status | Completion evidence / acceptance |
|---|---|---|---|---|
| F11 | Patient search and details | F09, F07 | Not started | Name/phone/ID/optional email search; shared numbers return all; missing identity values and status visible; no standalone registration. |
| F12 | Secure prescription capture and storage | F09, F07 | Not started | Camera/file/multi-page capture, private immutable original, progress, upload/retry/idempotency, actor/timestamp. |
| F13 | Async OCR and review queue | F12 | Not started | Vision extraction, validated raw/structured output, unknown fields, processing/failure/retry, cap; original persists. |
| F14 | Patient matching and identity resolution | F11, F13 | Not started | Name OR phone creates unverified record, neither queues; explicit matching with shared mobile, no silent merges or overwrites; authorized correction. |
| F15 | Prescription card association, correction and verification | F14 | Not started | Repeat card snapshots, multiple consultation entries, no date-only dedupe, independent verification, staff/doctor boundaries, reset affected verification after changes. |
| F16 | Prescription history and secure document viewing | F15 | Not started | Prior and current cards/snapshots/consultations, originals secure, review status, empty/error states. |
| F17 | Security, logging, backups and V1 release validation | F08–F16 | Not started | Cross-role and authorization tests, minimal access/modification logs, restored backup test, synthetic demo, approved privacy/security checks before live data. |

Security and logging are not postponed to F17: implement baseline controls alongside every applicable feature; F17 validates integration.

## Deferred (future releases)

| ID | Feature | Target | Status |
|---|---|---|---|
| V2-01 | Rich timeline, multi-location, authorized cross-location linking | V2 | Deferred |
| V2-02 | Follow-up scheduling and configurable WhatsApp reminders | V2, dependent on reliable appointment data | Deferred |
| V2-03 | Full audit dashboard and change comparison | V2 | Deferred |
| V3-01 | Walk-in registration and appointment/slot management | V3/4 | Deferred |
| V3-02 | Patient portal and public appointment booking | V3/4 | Deferred |

## Current dependencies / blockers

- Public clinic copy still needs clinic review. Authorized photos and verified telephone, street address and hours are needed before those details can be added to the site.
- F03 profile layouts and F04 service cards are ready for review, but clinic-approved professional information, authorized photos and actual service offerings are still required before publication.
- Private hosting, storage, auth implementation, job processing and schema design pending; not blockers for M1.

## Feature update log

| Date | Feature(s) | Change / evidence | Next step |
|---|---|---|---|
| 2026-12-22 | Planning | Approved PRD baseline incorporated; draft screen mapping and initial feature tracker prepared. No app implementation verified. | Start F00 after confirming the repository state. |
| 2026-12-22 | F00 | Added Next.js App Router, TypeScript, ESLint configuration, responsive starter page and README. Node v24.14.0 and npm 11.9.0 available. Package install was attempted but stalled with network access unavailable; sandbox escalation was rejected. No lockfile generated and lint/typecheck/build remain unverified. | Run `npm install`, `npm run lint`, `npm run typecheck`, and `npm run build` in a network-enabled environment. Then review the starter page and mark F00 Done if all checks pass. |
| 2026-12-22 | F00, F01, F02 | Dependencies and lockfile are now present in the workspace; verified checks pending. Began the responsive public landing page and clinic overview using Stitch visual direction and approved clinic identity. Copy, contact and imagery without supplied approval remain placeholders. | Complete homepage/about implementation, run lint/typecheck/build, and request clinic content plus user visual review. |
| 2026-12-22 | F00 | Confirmed installed Next.js 16.5.3 dependencies and lockfile; `npm run lint`, `npm run typecheck` and `npm run build` all passed. | Continue M1 public showcase with F03 doctor profiles. |
| 2026-12-22 | F01, F02 | Replaced foundation screen with responsive Stitch-inspired landing page, compact mobile navigation, clinic overview and contact area. Added centralized editable text in `app/content.ts`; used placeholders for unapproved copy/contact/imagery. Lint, typecheck and production build passed. | Review the design and supply clinic-approved text, authorized photos and verified phone/address/hours; then wire real contact/directions links and proceed to F03. |
| 2026-12-22 | F01, F02 | Corrected public identity to “Sri Venkateswara Multispeciality Dental Clinic & Implant Centre”; removed “SV Dentals” from visible branding. Centralized clinic name and metadata, replaced bracketed copy with factual draft text, and removed unverified phone/address/hours. Updated PRD and Stitch prompt. | Review draft copy and provide authorized photos plus verified street address, phone and hours before adding contact links; proceed to F03 after review. |
| 2026-12-22 | Stitch design sync | Requested the connected Stitch project to update all six existing landing/profile screens with the corrected public wordmark. Stitch returned “Precondition check failed”; project screens remain unchanged, while the repository prompt is updated. | Apply the corrected wordmark in Stitch manually or restore editing access, then review the screens. |
| 2026-12-22 | F01, F02 | Re-ran checks after the clinic-name/copy update: `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check` passed. Public text contains no bracketed placeholders; unverified phone, street address and hours are omitted. | QA review the landing navigation, mobile layout, wordmark, metadata, about/contact content and placeholder-free copy. User/clinic review and authorized photos/contact details remain outstanding. |
| 2026-12-22 | F03, F04, F05 | Added the Doctors and Treatments landing sections, responsive cards, static doctor profile routes for both named doctors, and the Contact heading/location panel. Four treatment cards are clearly marked as illustrative examples. `npm run lint`, `npm run typecheck` and `npm run build` passed; build prerendered `/`, `/doctors/dr-c-manoj-kumar` and `/doctors/dr-sujana-reddy`. | QA review section navigation, card layout and both profile routes. Replace sample treatments with clinician-approved services; add verified phone/address/hours and directions before F05 can be completed. |

## Update template

For each task, update the feature row's status, completion evidence and this log:
- Date; feature ID and short description.
- Files changed, behaviour delivered and acceptance criteria met.
- Actual command/test results (or why not run), relevant preview URL or review decision if available.
- Remaining work, blockers, and recommended next feature.
