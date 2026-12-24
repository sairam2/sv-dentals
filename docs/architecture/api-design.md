# REST API Design — V1.0

**Feature:** F07 — Technical design and Google Cloud Vision POC  
**Status:** Final whole-V1 API design baseline approved by the user  
**Date:** 22 December 2026  
**Depends on:** User-approved whole-V1 [System Design v1.0](system-design.md)  
**Baseline:** [Approved PRD](../PRD.md), [User flows](../USER-FLOWS.md)

This is the REST design for the entire V1 product: authentication/session boundaries, receptionist approval and administration, patient search/identity, uploads and OCR, card/consultation history, verification, private image access and operational errors. The POC is a limited synchronous slice of the upload/OCR API. The production V1 upload flow must support durable asynchronous processing as specified by the PRD; its queue/worker mechanism remains an implementation gate. MongoDB collections/indexes are defined in the companion Database Design. Routes and payloads below are approved design proposals, not implemented APIs.

## 1. API design goals

- Keep the initial one-image POC simple: upload and synchronously attempt OCR within an authenticated API request, with an explicit retry endpoint and no queue/worker.
- Cover the full V1 workflows, not only the POC.
- Return stable resource IDs and status so the UI can recover if the browser or function request times out.
- Authorize every private request server-side; possession of an ID or image URL is never authorization.
- Make upload/OCR, patient association, identity verification and clinical verification separate states and actions.
- Keep OCR output untrusted and preserve unknown values as unknown. Never silently merge patients or mark OCR output verified.
- Prevent duplicate logical uploads and duplicate extraction work on client retries.
- Keep patient information, OCR text and image bytes out of ordinary API logs.
- Keep the public portfolio separate from private patient APIs; public APIs must not expose private records or images.

## 2. Proposed API conventions

| Topic | Draft proposal |
|---|---|
| Base path | `/api/v1` for app-owned APIs. Confirm whether all future app APIs should use this prefix. |
| Format | JSON for metadata and operations; `multipart/form-data` for an image upload; image bytes for an authorized original-image response. |
| IDs | Opaque application IDs. Clients must not infer permissions from IDs. Concrete type/format is deferred to Database Design. |
| Authentication | Existing authenticated session/cookie or selected auth-provider mechanism. No bearer-token commitment is made in this draft. |
| Authorization | Server-side role and record access check on every request, including original-image reads. |
| Pagination | Cursor pagination for collection/search results; exact cursor shape and defaults remain open. |
| Concurrency | Reject conflicting edits instead of silently overwriting. A revision/ETag mechanism is proposed; exact representation is open. |
| Versioning | Breaking changes require a new API major version. Additive changes remain within `/v1` if compatible. |

## 3. Authentication and authorization boundary

Authentication establishes an active account. The API then checks the user’s current account state, role, permission level and access to the requested record. A valid session does not by itself grant every action.

| Capability | View-only receptionist | Scan / limited-edit receptionist | Admin-edit receptionist | Doctor |
|---|---:|---:|---:|---:|
| Search patients and view authorized patient/card/upload history | Yes | Yes | Yes | Yes |
| View authorized original images | Yes | Yes | Yes | Yes |
| Upload an image and request/retry OCR | No | Yes | Yes | Yes |
| Correct identity and explicitly associate an upload | No | Yes | Yes | Yes |
| Correct clinical extraction | No | No | Yes | Yes |
| Mark permitted identity/clinical work staff-reviewed | No | Identity only | Identity and clinical | Per doctor permissions |
| Mark identity or clinical information doctor-verified | No | No | No | Yes |
| Approve/reject/disable staff or change permissions | No | No | No | Yes |

The last rows follow the PRD’s role matrix; doctor-only actions must not be exposed as receptionist actions. Account revocation and permission reductions must affect existing sessions. A missing/expired/disabled session returns `401`; a signed-in user without that capability returns `403`.

### Proposed session and staff lifecycle routes

The exact credential routes depend on the authentication provider selected during F08. Keep that provider behind the app’s session boundary; do not design a second independent password/session mechanism in feature routes.

| Method and route | Purpose | Access |
|---|---|---|
| `GET /api/v1/session` | Return the current active user identity, role and account state needed by the UI; no patient data. | Authenticated session; `401` if absent/disabled/revoked |
| Provider-owned sign-in/sign-out endpoints | Authenticate and terminate the individual session. Exact paths are deferred until auth selection. | Public sign-in only; sign-out for the current session |
| `POST /api/v1/staff-requests` | Submit a receptionist access request and return pending state. Never create an active account or accept a chosen privileged role. | Public request with abuse controls |
| `GET /api/v1/staff-requests` | List pending/handled requests. | Doctor only |
| `PATCH /api/v1/staff-requests/{requestId}` | Approve/reject; on approval assign one allowed receptionist permission level. | Doctor only |
| `GET /api/v1/users` | List staff account state and permission summary. | Doctor only |
| `PATCH /api/v1/users/{userId}` | Change receptionist permissions or disable/re-enable account. Must invalidate/refresh effective access in existing sessions. | Doctor only |

## 4. Proposed V1 upload and OCR endpoints (POC uses the synchronous mode)

### F12 implementation update · 24 December 2026

The approved private upload flow uses direct, signed, write-once requests for the original images. This updates the one-image multipart proposal below for F12. Processing starts in F13. See [R2 setup](../cloudflare-r2.md).

Both upload POST routes count the actual JSON request bytes before parsing. The limit is 4,096 bytes, including whitespace and UTF-8 encoding. Oversize requests return 413 even without Content-Length. The image bytes go directly to R2.

Each staff account can start 20 new submissions per rolling 10 minutes across sessions. A multi-page submission consumes one slot. The server reserves capacity before creating a transfer or signing a URL. A new key at capacity receives 429 with Retry-After in seconds. Keep the draft open and reuse its key. Existing transfers, page confirmations and receipt replays remain available. A different manifest under an existing key still returns 409.

1. Authorized staff POST JSON to `/api/v1/uploads` with the configured staff origin, one random UUID in `Idempotency-Key` and an ordered `pages` array. Each entry has MIME `type`, byte `size` and lowercase hexadecimal `sha256`. Use 1–5 JPEG, PNG or WebP still images of at most 10,000,000 bytes each. The reservation is scoped to the authenticated uploader. Reuse the same key and manifest on retry. Changing the manifest under the same key returns 409.
2. While pending, responses include `uploadId`, `storageStatus`, zero-based `saved` indexes, the next `page` and a temporary `url`. Send that page to R2 with PUT, the original content type, the exact signed length and `If-None-Match: *`. Never log or retain the URL. A 412 can indicate an earlier write. Confirm the existing bytes before proceeding.
3. POST `{"page":0}` with the same key to `/api/v1/uploads/{uploadId}` for each selected page index. The server checks the uploader, stored length, type, SHA-256, image format and decoded contents, with a 64 megapixel safety limit. An invalid image returns 422. Only a fully confirmed set creates the snapshot. The first publication returns 201 and retries return the existing receipt with 200.
4. GET `/api/v1/uploads/{uploadId}` checks status after uncertain delivery. Only the uploader with current upload rights sees a pending transfer. GET `/api/v1/uploads` returns 20 completed storage receipts per page for active readers, newest first, with an optional `cursor`. Neither endpoint returns private storage keys or image bytes.

### `POST /api/v1/uploads`

**Purpose:** Create one upload resource and store its immutable original in private R2. In the approved low-volume POC, the endpoint then runs OCR synchronously before returning. For production V1, the same resource/status contract must support durable asynchronous processing after the upload request returns; the mechanism is not selected yet.

**Authorization:** Doctor or active receptionist with scan/limited-edit or admin-edit permission.

**Request:** `multipart/form-data` with one image and an `Idempotency-Key` header. Multiple pages, PDF support, accepted MIME types, byte limits and key-retention period remain open for review.

**Proposed response:** `201 Created` with `uploadId`, `createdAt`, `storageStatus`, `processingStatus`, and current association/verification states. In the POC the synchronous extraction result may be included if it completes. In production V1 the response may be `processing`; the client reads the resource later. The raw OCR response is retained server-side and returned only if an authorized review workflow needs it; exact field-level response permissions remain open.

**Processing behaviour:** Persist the image and upload resource before calling or scheduling Vision. In the POC, wait for the one-image OCR request, store raw output separately from validated/editable output, then return the current state. In V1, preserve the same resource ID and status contract while the durable async processor runs. OCR success means extraction completed; it does not mean identity or clinical information was verified.

### `GET /api/v1/uploads/{uploadId}`

Return status and allowed details for an upload. The response distinguishes upload persistence, OCR processing, patient/card association, identity review and clinical review. Any extracted fields in the response are subject to role authorization. Use this endpoint after a client/network timeout to discover whether the upload or OCR completed.

### `GET /api/v1/uploads`

Return a cursor-paginated list of uploads visible to the caller. Proposed filters: processing state, association state, patient ID, date range and “needs review”. Exact allowed filters and defaults are open.

### `POST /api/v1/uploads/{uploadId}/association`

Resolve an upload by explicitly creating an unverified patient from at least one usable name/phone value, selecting an existing patient, or deferring association. Shared-phone candidates must all be returned; name-only similarity must not auto-link. Never merge identities implicitly. Only permitted identity-edit roles may perform the write.

### `GET /api/v1/uploads/{uploadId}/original`

Return the original image only after current server-side authorization. Do not make the R2 bucket public or treat an opaque upload ID as a security token. Whether the API streams the bytes or returns a very short-lived signed URL after authorization remains an open design choice.

### `POST /api/v1/uploads/{uploadId}/extraction/retry`

Explicitly retry Vision against the same immutable original after a failed or stale processing attempt. Proposed behaviour: a completed extraction is not silently rerun; a retry creates a new processing attempt associated with the same upload. Require upload permission, check the usage cap before calling Vision and make concurrent duplicate retries safe. Exact stale-processing threshold, retry limits and whether the response is `200` or an error with the persisted upload state are open for review.

### POC request and failure semantics

- Invalid/unsupported input: `400` or `422`; do not call Vision.
- Missing/expired/disabled session: `401`.
- Authenticated but disallowed action: `403`.
- Upload ID does not exist or is not visible to the caller: `404` to avoid revealing other users’ records.
- Same idempotency key reused with a different request: `409`.
- Upload too large: `413`.
- Usage cap reached: `429`; keep the stored original available and do not call Vision.
- Vision unavailable/failed after the upload has been persisted: retain the upload and return a processing failure state with the upload ID. Provider timeout and gateway timeout mapping need a final decision, but the API must never imply the original was lost.
- Unexpected internal error: `500` with a safe correlation ID, not OCR text or medical content.

The request may reach a function or browser timeout after the server has stored the original. Clients should reuse the same idempotency key when retrying an uncertain upload, then use the returned upload ID to read the persisted state. If the processing route returns a gateway timeout, clients should query the resource before retrying OCR.

## 5. Proposed whole-V1 endpoint map

These routes outline contract coverage for the whole V1 product. Their request schemas, detailed responses and role checks still require review. Public clinic content is served by the public Next.js pages and needs no patient-data API. Staff authentication routes are intentionally not fixed until the authentication mechanism is selected. Appointment, booking, patient portal and V2/V3 routes are excluded.

| Method and route | Purpose | Minimum role |
|---|---|---|
| `GET /api/v1/patients?q=...` | Search by name, normalized phone, patient ID and supplied email; return every match, including shared phone numbers. | Active staff with patient-view access |
| `GET /api/v1/patients/{patientId}` | Read authorized identity, status and linked history summary. | Active staff with patient-view access |
| `PATCH /api/v1/patients/{patientId}` | Correct identity fields; preserve at least one usable name or phone value and never merge identities implicitly. Patient creation from an upload is a separate explicit workflow. | Scan/edit receptionist or doctor, scoped to permitted fields |
| `POST /api/v1/uploads/{uploadId}/association` | Explicitly associate an upload or create a separate unverified patient from usable extracted identity; defer if uncertain. | Scan/edit receptionist or doctor |
| `GET /api/v1/patients/{patientId}/cards` | List physical prescription cards and their history summaries. | Active staff with patient-view access |
| `POST /api/v1/patients/{patientId}/cards` | Explicitly create/attach a physical card to an upload. | Scan/edit receptionist or doctor |
| `GET /api/v1/cards/{cardId}` | Read authorized card, snapshots and consultation history. | Active staff with patient-view access |
| `GET /api/v1/cards/{cardId}/consultations` | Read dated entries and verification/review state associated with the card. | Active staff with patient-view access |
| `GET /api/v1/consultations/{consultationId}` | Read one consultation and its permitted extracted fields/status. | Active staff with patient-view access |
| `PATCH /api/v1/consultations/{consultationId}` | Correct permitted extracted clinical fields with revision checking and modification metadata. | Admin-edit receptionist or doctor |
| `POST /api/v1/patients/{patientId}/identity-verification` | Record an identity review action and its reviewer/time. Staff and doctor verification remain distinct. | Scan/edit receptionist for staff review; doctor for doctor verification |
| `POST /api/v1/consultations/{consultationId}/verification` | Record clinical review/verification without treating unknown fields as confirmed. | Admin-edit receptionist for staff review; doctor for doctor verification |
| `POST /api/v1/staff-requests` | Submit a receptionist access request; must not grant record access or self-select a privileged role. | Public request; creates a pending request only |
| `GET /api/v1/staff-requests` | List requests awaiting doctor administration. | Doctor only |
| `PATCH /api/v1/staff-requests/{requestId}` | Approve/reject and assign a permitted role. | Doctor only |
| `GET /api/v1/users` | List staff accounts, state and role summary. | Doctor only |
| `PATCH /api/v1/users/{userId}` | Change receptionist permission or disable/re-enable account and invalidate effective existing access. | Doctor only |

No public endpoint can access patient records or upload originals. Staff may request an account but cannot access records before approval. Patient portal access, appointment booking and follow-up scheduling are outside V1. These route groups may be split or renamed during review; they are not implementation commitments.

## 6. Response and data-shaping proposal

Successful responses should return only fields needed for the requested screen and caller’s role. Avoid exposing the entire raw Vision response by default. A proposed upload response shape is:

```json
{
  "uploadId": "opaque-id",
  "createdAt": "ISO-8601 timestamp",
  "storageStatus": "stored",
  "processingStatus": "completed",
  "associationStatus": "needs-identification",
  "identityVerification": "unverified",
  "clinicalVerification": "unreviewed",
  "extraction": {
    "patient": { "name": null, "phone": null },
    "consultations": []
  }
}
```

This is illustrative only. The final response fields, enum names, null/unknown representation, raw-response visibility and consultation shape belong in the reviewed contract and Database Design. Never fabricate values to fill missing extraction fields.

Errors should use one consistent safe format with a stable machine-readable code, human-readable message, optional field errors and correlation ID. Do not include secrets, stack traces, original image data, raw OCR or patient information in errors or logs.

## 7. Usage cap, idempotency and audit expectations

- Enforce the OCR usage cap server-side before every Vision call, including retries. The cap amount, period, counter and administrative override are not selected in this draft.
- Require upload idempotency so a repeated client request does not create a second logical upload. Define how a request with the same key returns the existing resource and how long keys are retained in the Database Design.
- Keep OCR retries as attempts on the existing upload; never replace its original image or raw extraction history.
- On patient association, identity correction, clinical correction, staff approval, role change, disabling and verification, record actor and time. Detailed audit event schema is deferred to Database Design.
- Logs use request correlation ID, upload ID and actor ID where appropriate. Never log patient or clinical field values.

## 8. Implementation gates

1. Is one multipart `POST /uploads` that stores and runs synchronous OCR in the POC, with a separate retry route, the right POC client experience and a stable enough resource/status contract for async V1 processing?
2. Should the authenticated UI receive extracted clinical fields for all active receptionist roles, or should field visibility be narrower than the PRD’s authorized-history access? Editing rights are already role-limited.
3. For protected image reads, do you prefer server-streamed bytes or short-lived signed URLs issued after authorization?
4. Which image types, maximum file size and page count should the API accept for the first POC?
5. What monthly OCR cap and retry limit should the contract enforce? Values can remain environment/configuration choices, but the failure behaviour needs approval.
6. Does this whole-V1 route map cover the required public/private product? Should staff, patients, cards, consultations, verification or operations routes be added/removed before the Database Design draft?

## 9. Approval and implementation boundaries

The user approved this whole-V1 API design baseline. Route/payload proposals and implementation gates in this document guide later feature work; resolve open decisions before the affected feature is implemented. This approval does not authorize real patient data or bypass the database design and security review.
