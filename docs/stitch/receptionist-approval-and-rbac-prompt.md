# F09 · Receptionist approval and access management

**Type** Doctor-only staff management · mobile and desktop

Copy the block below into the existing Manoj Clinic Stitch project.

```text
Extend the existing F08 staff workspace for Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Design the doctor-only “Staff access” area at /staff/users. Reuse the existing account menu, sign-out action, type, spacing and icons. Use deep green #004134, off-white #F8FAF7, white panels, warm accents and clear text labels. Preserve the full clinic name. Never use SV Dentals as the brand.

Create linked screens at 390 px and 1440 px. Show a compact desktop table and stacked mobile cards with no horizontal scrolling. Use a single-column mobile detail view with safe-area padding and a sticky action bar that never covers fields. Use fictional staff identities with example.invalid addresses. Keep patient information, passwords, tokens, role simulators, analytics and appointment tools out of these screens.

1. Staff access
Add Staff access to the doctor workspace navigation. Start on Pending requests with a count. Include Active, Disabled and Rejected filters and search by name or email. Each row shows name, staff email, request date, status and assigned permission if applicable. Give pending rows a Review request button. Show only receptionist accounts here. Use a quiet empty state when there are no requests.

2. Review request
Show the applicant’s name, email and submission time. Prompt the doctor to confirm the person and email with the clinic team. Offer three single-select permission cards with concise descriptions. Require an explicit selection to approve. Reject is a separate action that requires no permission choice.

• View only — Search patients and view authorized history, original documents and processing status.
• Scan / limited edit — Includes View only. Capture and upload prescriptions, correct identity, associate cards with patients and mark identity as staff-reviewed.
• Admin-level edit — Includes Scan / limited edit. Also correct clinical extraction and mark it as staff-reviewed.

State clearly that only doctors can verify records or manage staff. Never offer Doctor as a selectable role. Pending, rejected and disabled accounts have no workspace access.

3. Approval and rejection
Show separate confirmation dialogs identifying the applicant and the consequence. For approval, repeat the selected permission. Use specific buttons such as “Approve access”, “Reject request” and “Cancel”. Show progress, prevent repeat submissions and update the list after success. Do not promise email delivery.

4. Manage access
Show current status, current permission, last change time and responsible doctor. For an active receptionist provide Change permissions and Disable access. Show old and new permissions side by side before saving. Explain that changing access ends existing sessions and requires signing in again. Disabling blocks further sign-in. For disabled staff show Re-enable access with an explicit permission choice. Keep rejected requests read-only. Do not offer permanent deletion.

5. Recovery and denied access
Design loading, no search results, connection failure with Retry, and a stale request already handled by another doctor with Refresh. Reuse F08 sign-in required and access denied panels. A receptionist opening the staff management URL sees no staff list or private details.

Show a complete click path from doctor workspace to review, approval and the updated active list. Include alternate rejection, permission change, disable and re-enable frames. Use visible keyboard focus, accessible dialog titles, text plus color for status, 44 px minimum touch targets and clear success announcements. Include reusable permission cards, status badges, confirmation dialogs and mobile list items.
```
