# SV Dentals — Project status

**Updated:** 22 December 2026 | **Product baseline:** [PRD v1.0](docs/PRD.md) | **User flows:** [Draft v0.1](docs/USER-FLOWS.md)

**Current milestone:** M1 — Public portfolio showcase. **Current features:** F01–F05 are Ready for review; F05 contact details came from user-supplied clinic images/listing and still need clinic confirmation. F07 design and one-image synthetic connectivity smoke test are complete; the handwriting benchmark and usage-cap validation are deferred to a pre-live-data gate after software deployment. Development may continue with synthetic data; no OCR accuracy claim or real clinical-data use is approved by the smoke test.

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
| F04 | Treatments and services | F01 | Ready for review | Responsive cards show all 12 board-listed services with matching locally generated editorial illustrations; titles sit directly below images without numbering. Clinic confirmation of service wording and review of illustrations remain. |
| F05 | Contact and directions | F01 | Ready for review | Contact section displays address, phone and daily 10 AM–9 PM hours also visible on the user-supplied clinic sign; adds `tel:` and Google Maps search links. Clinic confirmation and review of directions destination remain outstanding. |
| F06 | Public site quality and deployment preview | F01–F05 | In progress | Added skip links, semantic page landmarks, doctor-specific metadata and branded not-found UI. User confirms the six testimonial excerpts are actual reviews from the clinic's Google Reviews page; the testimonials are restored per user instruction and appear in production output. Contact and treatment sections are also currently rendered in production. Local HTTP smoke, visual breakpoint review and clinic content review remain; no preview deployment was made. |

**Milestone gate:** showcase can run without clinical backend. Only publish verified content with clinic approval; placeholders are local-preview only.

## Milestone M2 — Technical foundations and staff portal

| ID | Feature | Depends on | Status | Completion evidence / acceptance |
|---|---|---|---|---|
| F07 | Technical design and Google Cloud Vision POC | M1 (may run independently) | In progress | **Stage A complete:** whole-V1 System Design v1.0, REST API Design v1.0 and Database Design v1.0 approved; `@google-cloud/vision@6.3.0` installed; `npm run vision:smoke` succeeded on the synthetic PNG and returned fixture text in 2,181 ms (user-provided screenshot). **Stage B deferred to pre-live-data validation after software deployment:** 30–50 fictional handwriting benchmark, extraction/review metrics and unresolved errors, plus configured and verified application usage cap. Until Stage B passes, implementation/testing is synthetic-only and OCR accuracy is unvalidated. |
| F08 | Staff authentication and protected shell | F00, F07 Stage A | Not started | Individual doctor accounts provisioned securely, login/logout, session revocation, server-side access protection; no hardcoded credentials. The deferred F07 Stage B benchmark does not block synthetic-data development. |
| F09 | Receptionist signup and approval/RBAC | F08 | Not started | Pending accounts denied; doctor-only approval/permission changes/disable; all three receptionist levels enforced server-side including active sessions. |
| F10 | Role-aware private dashboard | F09 | Not started | Responsive search/upload/queue entry points, states and permitted controls; no fictitious appointments/follow-ups. |

## Milestone M3 — Patient and prescription workflows

| ID | Feature | Depends on | Status | Completion evidence / acceptance |
|---|---|---|---|---|
| F11 | Patient search and details | F09, F07 Stage A | Not started | Name/phone/ID/optional email search; shared numbers return all; missing identity values and status visible; no standalone registration. Use synthetic identities in development. |
| F12 | Secure prescription capture and storage | F09, F07 Stage A | Not started | Camera/file/multi-page capture, private immutable original, progress, upload/retry/idempotency, actor/timestamp. Use synthetic images in development and testing until the F07 Stage B gate. |
| F13 | Async OCR and review queue | F12, F07 Stage A | Not started | Vision extraction, validated raw/structured output, unknown fields, processing/failure/retry and original retention. Development and testing stay synthetic-only until F07 Stage B passes; the enforced usage cap is required before processing live clinical records. |
| F14 | Patient matching and identity resolution | F11, F13 | Not started | Name OR phone creates unverified record, neither queues; explicit matching with shared mobile, no silent merges or overwrites; authorized correction. |
| F15 | Prescription card association, correction and verification | F14 | Not started | Repeat card snapshots, multiple consultation entries, no date-only dedupe, independent verification, staff/doctor boundaries, reset affected verification after changes. |
| F16 | Prescription history and secure document viewing | F15 | Not started | Prior and current cards/snapshots/consultations, originals secure, review status, empty/error states. |
| F17 | Security, logging, backups and V1 release validation | F08–F16 | Not started | Cross-role and authorization tests, minimal access/modification logs, restored backup test, synthetic demo, approved privacy/security checks, and completion of F07 Stage B (30–50-card benchmark plus verified usage cap) before any real clinical data is processed. |

Security and logging are not postponed to F17: implement baseline controls alongside every applicable feature; F17 validates integration.

**F07 scheduling decision:** User chose to defer the handwriting benchmark for now so feature development can continue. Treat the successful one-image request as connectivity evidence only. F07 Stage A (approved design and SDK smoke test) is sufficient for development dependencies. F07 Stage B is scheduled after the software is deployed but before any real prescription is processed; work before that gate must use synthetic data. The next recommended feature remains F06 to finish and review the M1 public showcase before private features.

## Deferred (future releases)

| ID | Feature | Target | Status |
|---|---|---|---|
| V2-01 | Rich timeline, multi-location, authorized cross-location linking | V2 | Deferred |
| V2-02 | Follow-up scheduling and configurable WhatsApp reminders | V2, dependent on reliable appointment data | Deferred |
| V2-03 | Full audit dashboard and change comparison | V2 | Deferred |
| V3-01 | Walk-in registration and appointment/slot management | V3/4 | Deferred |
| V3-02 | Patient portal and public appointment booking | V3/4 | Deferred |

## Current dependencies / blockers

- Public clinic copy still needs clinic review. Contact values, service list and user-supplied exterior sign photo need clinic approval before publication; doctor profile content and review attribution/approval remain outstanding. User confirms the current testimonial text is sourced from the clinic's Google Reviews page.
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
| 2026-12-22 | F07 | Started technical design per user direction. Confirmed Vercel, free-tier MongoDB Atlas, private Cloudflare R2 and REST as the current design direction; accepted immutable image storage with independent database verification state; agreed to draft three documents one at a time for user review. System Design v0.1 is the first draft. | Review the System Design draft. After approval, prepare the API Design draft, then the Database Design draft. Do not begin private feature implementation before design approval. |
| 2026-12-22 | F07 | User approved `docs/architecture/system-design.md` v0.1. Began the separate REST API Design v0.1 draft; database schema remains deferred. | Review the API Design draft. After approval, prepare the Database Design draft. |
| 2026-12-22 | F07 | User clarified that all three design documents must cover the complete V1 system, with the OCR POC as one slice rather than the document scope. Expanded all three designs to whole-V1 scope and finalized System Design, REST API Design and Database Design as v1.0 approved baselines. `git diff --check` passed; no application tests run for this documentation-only update. | Begin the synthetic one-image OCR smoke test after confirming the exact Google Vision client/dependency version and setting local/deployment credentials outside source; retain the 30–50-card synthetic benchmark as the later F07 validation gate. |
| 2026-12-22 | F05 | Added a third-party directory address lead to `app/content.ts` with an explicit unverified note; kept it out of rendered public content. The supplied Google share URL was inaccessible to web lookup. A directory result supports the address string only; phone, hours, reviews/photos and exact directions destination remain unverified. No implementation checks were run because no rendered behavior changed. | Ask the clinic to confirm the address and provide phone/hours or an accessible Google Maps listing. Add public address and working call/directions links only after confirmation. |
| 2026-12-22 | F05 | Used the user-supplied Google listing screenshot to replace the address lead with address, phone (094459 69306) and daily 10 AM–9 PM hours; added rendered contact details, a tap-to-call link and Google Maps search directions link in `app/page.tsx`. Values and directions result need clinic review. Checks not run yet. | Run lint/typecheck/build, then review contact links and confirm the listing details with the clinic before publication. |
| 2026-12-22 | F04 | Generated a 12-panel treatment illustration sheet, cropped it into 12 assets under `assets/` and copied the display files into `public/assets/`; mapped each board-listed treatment to its illustration. Removed the pediatric-only image behavior and hid card index/decorative marker on image cards. `npm run lint`, `npm run typecheck`, `npm run build` and `git diff --check` passed. | Review image-to-treatment matching and clinic approve service names before publication. |
| 2026-12-22 | F04, F05 | Replaced four illustrative treatments with 12 names transcribed from user-supplied clinic board photos; added three clearly labeled sample testimonial cards and the supplied clinic sign photo (`public/clinic-sign.png`). Existing F05 address/phone/hours match the sign. `npm run lint` passed with one Next image optimization warning; `npm run typecheck`, `npm run build` and `git diff --check` passed. | Replace sample testimonials with real approved reviews and have clinic confirm service names, contact values and permission to publish the exterior photo. |

## Update template

For each task, update the feature row's status, completion evidence and this log:
- Date; feature ID and short description.
- Files changed, behaviour delivered and acceptance criteria met.
- Actual command/test results (or why not run), relevant preview URL or review decision if available.
- Remaining work, blockers, and recommended next feature.

| 2026-12-22 | F04 | Removed duplicate source image files and generated sheet from `assets/`; all 12 served treatment images remain only in `public/assets/`. App paths already reference `/assets/...`. Lint, typecheck, build and `git diff --check` passed. | Review treatment visuals and confirm services before publication. |
| 2026-12-22 | F07 | Selected the user-approved `@google-cloud/vision@6.3.0` client and reviewed the installed Next.js Route Handler guide before implementation. Attempted `npm install @google-cloud/vision@6.3.0`, but it stalled with no output and was cancelled; no dependency manifest or lockfile changes resulted, so no OCR code or application checks were added. | Restore npm registry access and install the exact selected version; then add a local-only synthetic one-image OCR smoke test using credentials outside the repository. User can prepare the Google Cloud project, enable Cloud Vision API and billing, and arrange local Application Default Credentials while package access is resolved. |
| 2026-12-22 | F07 | User installed `@google-cloud/vision@6.3.0`. Added `npm run vision:smoke` and a clearly marked fictional card fixture under `scripts/`; the command makes one `DOCUMENT_TEXT_DETECTION` call and reports detected text and elapsed time. `npm run lint`, `npm run typecheck`, `npm run build`, `npm ls @google-cloud/vision --depth=0` and `git diff --check` passed. Did not make the live Vision call because local ADC has not been confirmed. Google’s Node client documentation uses ADC; an API key is for REST requests and is not wired into this SDK smoke test. | Configure local ADC (`gcloud auth application-default login`) after enabling Vision and billing, then run `npm run vision:smoke`; record actual latency/output and continue with the 30–50-card synthetic benchmark and configurable usage cap. |
| 2026-12-22 | F07 | User-provided terminal screenshot confirms ADC was saved with `sv-dentals` as quota project and `npm run vision:smoke` completed successfully. Vision detected the synthetic fixture text (including the visibly fictional name, invalid phone and sample note) in 2,181 ms. This validates the SDK/authentication/request/response path for one synthetic printed image only. | Keep F07 In progress. Agree a safe benchmark sample creation method with the clinic, run and record the 30–50 fictional-card benchmark, then implement and verify a configurable application usage cap and document the results. |
| 2026-12-22 | F07 | User deferred the 30–50-card handwriting benchmark so development can continue. Split F07 evidence into Stage A (approved whole-V1 design and successful one-image synthetic connectivity test) and Stage B (benchmark and verified usage cap). Stage B is a mandatory pre-live-data gate after software deployment; synthetic-only implementation and testing may proceed meanwhile. No OCR accuracy is inferred. | Complete F06 public showcase quality/review first per M1 priority, then continue private feature development using synthetic data. Complete F07 Stage B before processing any real prescription. |
| 2026-12-22 | F06 | Added keyboard skip links, semantic header/main/footer landmarks, doctor-specific page metadata, branded not-found page and development-only rendering for unapproved treatments/contact/profile guidance and sample testimonials. Updated README. `npm run lint`, `npm run typecheck`, `npm run build`, static checks of all generated page titles and absence of preview-only contact/treatment/review content, and `git diff --check` passed. Attempted local HTTP route smoke but the local server did not accept connections in this environment; no deployment or visual breakpoint review completed. | User review the local preview with `npm run dev` at desktop/mobile sizes. Clinic must confirm content and authorize imagery before deployment. Do not deploy/publish in this turn. |
| 2026-12-22 | F06 | User clarified the named review excerpts were copied from the clinic's Google Reviews page and asked for them to be restored. Restored the six entries in `app/content.ts` and the testimonials section in `app/page.tsx`; documented their user-confirmed source in README. `npm run lint`, `npm run typecheck`, `npm run build`, production HTML checks confirming all six names render, and `git diff --check` passed (Git reported LF-to-CRLF conversion warnings). | Return the P1 finding with the user's source clarification. F06 remains in progress pending local HTTP and visual review plus clinic content/review-attribution approval. |
