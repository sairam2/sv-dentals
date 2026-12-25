# System Design — V1.0

**Feature:** F07 — Technical design and Google Cloud Vision POC  
**Status:** Final whole-V1 design baseline approved by the user  
**Date:** 22 December 2026  
**Baseline:** [Approved PRD](../PRD.md), [User flows](../USER-FLOWS.md)

This is the first of three F07 design documents and covers the entire V1 system, not only OCR. The POC is an early validation slice within that system. The separate API Design and Database Design documents must also cover the whole V1 product and be reviewed individually.

## 1. Purpose and scope

Describe the whole proposed V1 system boundary and distinguish the low-volume OCR POC from the eventual V1 prescription workflow. The POC is for synthetic data and must not be treated as production medical-record processing or as evidence of clinical accuracy.

In scope:

- Next.js application hosted on Vercel.
- MongoDB Atlas free tier for synthetic POC metadata and extraction state.
- Private Cloudflare R2 object storage for original synthetic images.
- Google Cloud Vision `DOCUMENT_TEXT_DETECTION` as the selected initial OCR provider.
- REST API direction.
- Public clinic portfolio without database or staff login.
- Private staff application with individual doctor accounts, approved receptionist accounts, server-side RBAC and session revocation.
- Patient search, prescription upload, patient/card association, consultation history, correction and independent verification workflows.
- Baseline security/modification logging, private image access and operational considerations required for V1.
- One synthetic image end-to-end smoke test, followed by a 30–50-card synthetic benchmark before F07 can be considered complete.

Out of scope for this draft:

- Final route names, payload schemas, response codes and idempotency contract.
- MongoDB collection definitions, indexes, migrations and retention implementation.
- Authentication library, exact session technology and initial doctor-account provisioning.
- Hosting-region selection, provider account setup, production backup configuration and live patient-data approval.
- V2/V3 features including patient portal, public booking, appointments, follow-up reminders, multi-location and rich audit dashboard.
- A production queue/worker vendor decision; the V1 processing architecture must satisfy the PRD’s asynchronous processing requirement, but its mechanism remains open pending POC evidence and cost review.
- Public access to prescription images or patient data.

## 2. Current design direction

These choices reflect the current discussion. They remain subject to review in the separate API and database drafts and must not be treated as a final deployment configuration until those drafts are approved.

| Area | Current direction | Review note |
|---|---|---|
| Web app and server APIs | Next.js on Vercel | Verify deployment plan, region, request limits and runtime settings before deployment. |
| Database | MongoDB Atlas free tier | Synthetic POC data only. Do not put real patient data in this tier without a separate security, privacy, backup and operational review. |
| Original image storage | Private Cloudflare R2 | Originals are immutable objects; verification is separate database state. |
| OCR | Google Cloud Vision Document Text Detection | Selected by the PRD; measure real latency and extraction quality on synthetic samples. |
| API style | REST | Detailed contract is deferred to the API Design draft. |
| Initial POC processing | Synchronous server-side OCR request | No separate queue or continuously listening worker in the first POC. |
| Production V1 processing | Durable asynchronous processing required by the PRD | Select a low-cost implementation after measuring the POC. Do not assume the synchronous POC path alone meets the V1 upload workflow. |
| POC sample | AI-generated fictional sample for the first smoke test | It must contain no real person’s information. A smoke test does not satisfy the later 30–50-card handwriting benchmark. |

## 3. Logical architecture

```mermaid
flowchart LR
  Visitor[Public visitor] --> Public[Public Next.js portfolio on Vercel]
  Staff[Doctor or approved receptionist] --> App[Authenticated staff app and REST APIs on Vercel]
  App --> Auth[Authentication and active-account checks]
  Auth --> RBAC[Server-side role and record authorization]
  RBAC --> DB[(MongoDB Atlas)]
  RBAC --> R2[(Private Cloudflare R2)]
  App -->|POC: synchronous OCR| Vision[Google Cloud Vision]
  App -.->|V1: durable async processing mechanism TBD| Worker[Processor / worker boundary]
  Worker -.-> Vision
  Worker --> DB
  Worker --> R2
  App --> Logs[Minimal security and modification events]
  Worker --> Logs
```

The public portfolio is separate from staff routes and has no patient-data API. The browser does not receive public R2 URLs. Every private image request must pass server-side authentication and role authorization. The exact protected-read mechanism—server proxy or short-lived signed URL issued only after authorization—is left for the API Design draft. The dotted processor boundary is a production-V1 requirement area, not a selected vendor or an implementation instruction; the initial POC remains synchronous.

## 4. Whole-V1 domains and boundaries

The system design covers these V1 product domains. Detailed REST contracts and persistent field definitions are in the next two drafts.

1. **Public portfolio:** static/public clinic information and approved doctor/service content. It works without Atlas, OCR or staff authentication and contains no patient data.
2. **Authentication and staff lifecycle:** individually provisioned doctor accounts; receptionist access requests; pending/active/rejected/disabled account states; doctor-only approval, permission changes and disabling; revocation and permission changes apply to existing sessions.
3. **Private patient access:** patient search by name, phone, patient ID and supplied email; names and phone numbers are non-unique; shared phone numbers return all matching records. A patient is created from an upload only after at least one usable name/phone value is available.
4. **Prescription capture and processing:** authorized camera/file upload; private immutable source snapshots; upload actor/time; asynchronous processing in production V1; failure and retry; raw OCR retained separately from validated/editable extraction.
5. **Association and history:** explicit patient matching and physical-card association; multiple snapshots per card; multiple dated consultations per snapshot; no silent identity merge or date-only visit deduplication.
6. **Correction and verification:** identity and clinical review are separate; receptionists’ staff review is not doctor verification; material changes invalidate the affected current verification state while preserving review metadata.
7. **Security and operations:** private image authorization on every access; minimum access/modification logs; no medical content in general logs; usage cap; V2-04 covers backups and restore validation before real patient data.

The public portfolio remains deployable independently. Private domains share the staff identity and authorization boundary; the API design defines its route-level enforcement, and the database design defines persistent state and audit structures.

## 5. Upload and OCR flow

1. An active staff user submits one synthetic image through the authenticated REST API. The API validates authorization and the image before processing it. Exact media types and size limits are open for the API Design draft.
2. The API stores the original image in a private R2 object key and records upload metadata in Atlas. The original is retained unchanged.
3. The Vercel API operation calls Google Cloud Vision synchronously for this POC.
4. The server retains the raw OCR response and writes a separately validated, editable extraction result to Atlas. Raw OCR is untrusted input: it does not create a verified patient identity, diagnosis or prescription.
5. The operation returns an upload identifier and current processing/extraction status. The UI presents the extraction for authorized review; it does not label OCR completion as staff or doctor verification.
6. If Vision fails or the request times out after the image is stored, the original remains available to authorized staff and the upload remains discoverable for a safe retry. Duplicate requests must not create duplicate logical uploads; exact retry and idempotency behaviour is deferred to the API Design draft.

The API operation should distinguish at least these concerns, even if their final enum names are chosen later:

- **Image persistence:** stored or failed.
- **OCR processing:** not started, processing, completed or failed.
- **Patient/card association:** needs identification, candidate match or linked.
- **Identity verification:** unverified, staff-reviewed where permitted, or doctor-verified.
- **Clinical extraction verification:** unreviewed, staff-reviewed where permitted, or doctor-verified.

These are independent states. A successful OCR call does not establish patient identity or clinical correctness.

## 6. Image and verification lifecycle

- Treat each uploaded image as an immutable snapshot with a stable object key and database reference.
- Keep an original image in the same private storage location after OCR and after human review. Do not use R2 bucket or key location to represent verification.
- Store current processing, association and verification states in Atlas, with the authorized actor and time for staff/doctor review events.
- Re-uploading a changed physical card creates another snapshot; it does not overwrite an earlier image.
- A material correction resets only the relevant current verification state while retaining its history, as required by the PRD.
- Never automatically merge patient identities from OCR. Unknown or illegible fields remain unknown.

## 7. Security and data boundaries

- Only active, authenticated clinic staff may reach private image or record APIs. Authorization is checked server-side on every request.
- Enforce role capabilities from the PRD. Doctor verification and staff administration remain doctor-only; receptionist permissions do not imply either capability.
- R2 remains private. Do not expose bucket credentials or object keys as public access grants. Keep secrets in deployment-managed environment settings, never source control.
- Do not put prescription images, raw OCR, patient names, phone numbers or clinical details in general application logs. Use upload/user identifiers and timestamps for operational events.
- Treat all POC images and extracted content as synthetic. AI-generated samples must be checked to ensure they did not accidentally include real names, phone numbers or other identifiers.
- Do not connect the POC to real patient records or use publicly found prescriptions that may identify real people.
- Before any real patient data is used, separately review provider data handling, authorization/consent, applicable privacy requirements, retention/deletion, region, encryption, incident handling, backup and restore, and production access controls with the clinic.

## 8. POC processing and V1 async requirement

The first POC keeps the flow in the authenticated API to avoid introducing a separate queue and worker before there is evidence they are needed. It is a deliberate POC tradeoff, not a claim that synchronous OCR is suitable for every future workload. The PRD’s production V1 upload flow is asynchronous; before F12/F13 implementation, choose a durable way to process after the upload request and preserve retry/failure handling. A queue/worker is one candidate, but its vendor and cost are not chosen here.

The design must measure request duration and surface timeouts and retries. Vercel function maximum duration depends on plan and configuration; [current Vercel documentation](https://vercel.com/docs/functions/configuring-functions/duration) lists a 300-second default and maximum on Hobby. That ceiling does not guarantee browser, network or upstream requests will all remain open for that duration. Google Vision, Vercel, Atlas and R2 usage can each have cost or quota implications, so “free tier” is not a zero-cost guarantee. [Google Vision pricing](https://cloud.google.com/vision/pricing) currently lists the first 1,000 Document Text Detection units per month as free, but other usage or changed pricing may still incur cost. Add an application-level OCR usage cap before enabling repeated processing.

Use the POC to measure latency and retry behaviour, then compare production async options against required reliability and the user’s low-cost/simple preference. Any later async design should preserve the REST-facing upload ID and explicit status model.

## 9. POC and validation sequence

### Stage A — one-image smoke test

- Generate one clearly fictional sample image for the first pipeline test. Do not use an online prescription with potentially real patient data.
- Submit it through the same authenticated upload path intended for the POC.
- Confirm that the original is private and retained, Vision is called once, raw and validated extraction are distinct, and no patient record is considered verified automatically.
- Record elapsed upload/OCR time, success or failure behaviour, one-page usage, and safe retry behaviour.
- This stage proves only that the pipeline can run; it does not establish handwriting accuracy.

### Stage B — synthetic handwriting benchmark

- Follow the PRD’s 30–50 fictional-card benchmark before F07 completion.
- Include illegible fields, shared fictional phone numbers, repeated card images, multiple consultation dates and relevant letterhead/printed numbers.
- Agree the sample creation method with the clinic. AI-generated samples may exercise the pipeline, but should not be presented as a handwriting-accuracy benchmark unless they reflect the clinic’s real writing characteristics. Prefer fictional cards written by doctors for handwriting evaluation.
- Record exact name/phone extraction, visit separation, clinical transcription mistakes, unresolved cases, staff correction time, request latency and per-page usage.
- Set and verify an application-level usage cap. Capture the measured result and unresolved errors; do not claim clinical accuracy from this small benchmark.

## 10. Failure handling and observability

- If validation fails before persistence, return a safe input error and do not call Vision.
- If R2 persistence fails, record or return the failure without reporting the image as uploaded.
- If Vision fails after persistence, keep the original, record a processing failure and allow an authorized retry.
- If Atlas persistence fails after R2 write or OCR completion, preserve enough stable object/upload identifiers to support reconciliation; the precise transaction and reconciliation strategy is an open API/database design question.
- Log request correlation ID, upload ID, processing duration, provider outcome category, retry count and actor ID where appropriate. Exclude OCR text, images and patient identifiers from general logs.
- Provide an operator-visible usage/cost guardrail. Exact cap values and enforcement persistence are open decisions for the API/Database drafts.

## 11. Open decisions for the following drafts

These are intentionally not decided in this document:

- Exact authentication/session mechanism and initial doctor-account provisioning.
- REST route list, request/response shapes, status codes, upload flow and idempotency key semantics.
- Image size/type/page limits, PDF support and how upload progress is represented.
- Exact MongoDB collections, references, indexes, transaction and reconciliation approach, audit events and retention.
- Secure image-read mechanism after role checks.
- Cloud regions and data-residency needs for Vercel, Atlas, R2 and Google Vision.
- Exact hard usage cap, quota accounting and cost-alert mechanism.
- Sample generation/doctor participation and benchmark acceptance thresholds.
- Retry policy and when to replace synchronous processing with a queue.
- Production V1 durable asynchronous processor/queue choice and how it is triggered after an R2 upload.
- Deployment regions, network paths and operational ownership across Vercel, Atlas, R2 and Google Cloud.
- Privacy, retention and deletion policy approval. Backup scheduling and restore targets move to V2-04.

## 12. Review outcome

The user approved this whole-V1 design baseline after review. The open implementation gates above remain visible and must be resolved before the affected feature is implemented. The POC is not production approval, and this document does not authorize provider account setup or use of real patient data.
