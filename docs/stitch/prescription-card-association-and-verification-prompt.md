# F15 · Prescription card association, correction and verification design prompt

Copy the entire text block into the existing Manoj Clinic Stitch project.

```text
Design F15, Prescription card association, correction and verification, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Extend the existing F10–F12 Stitch screens. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white cards, editorial headings, legible sans-serif labels and familiar line icons. Reuse the desktop sidebar and mobile bottom navigation with Dashboard, Patients, Uploads, doctor-only Staff access and Account. Keep the signed-in name, role and Sign out. Show one staff role per frame. No role switcher or mock-state controls.

Continue from a linked upload at /staff/uploads/[id]. A paper prescription card can be reused across visits. The newest photograph may contain older entries plus new writing. Help staff associate the photograph with the right physical card, reconcile each visit and review only what can be read. Use a short step indicator “Card · Entries · Review”. A saved upload can wait for review.

Create five paired screens at 390 px mobile and 1440 px desktop, ten main frames. Name each “F15 · [screen] · [device]”. Use a Doctor for verification and an Admin-level edit receptionist for corrections. Show the role explicitly. Clinical changes and marking clinical fields staff-reviewed are limited to Admin-level edit and Doctor. Only doctors can verify. Scan / limited edit can correct identity but cannot edit or approve clinical content. View only has no editing actions. Show card selection only when the user has permission.

Use one fictional example throughout. Mira Sample, PT-1042, has two paper cards. Card C-201 was photographed on 2 Dec 2026 as UP-1020 with an entry dated 1 Dec. The same paper is photographed again on 15 Dec at 10:28 AM IST as UP-1048, two pages, showing the old entry and an additional entry dated 15 Dec. Card C-202 is separate. Keep patient identity, physical card, uploaded photograph and consultation visibly distinct.

1. Choose a prescription card
Show the linked patient name and ID, upload reference and original preview. Offer “Use existing card” and “Create new card from this upload”. Each existing card shows its ID, latest upload date, visit dates and View original. Offer a side-by-side comparison on desktop and a previous/current toggle on mobile. Do not preselect a card. Show a confirmation naming the patient, card and upload. If the patient is unlinked, guide staff back to Review identity.

2. Reconcile consultation entries
Show a row per proposed entry, with page source, date if readable and the existing visits available for comparison. For 1 Dec offer “Link to existing consultation”. For 15 Dec offer “Add new consultation”. Also support “Leave unresolved”. Require an explicit decision. Include variants with two visits on one date and an unreadable date. Show unique consultation references so dates alone never determine a match. Never substitute the upload date or create a second visit just because the paper was photographed again. Summarize the pending changes before saving.

3. Correct extracted fields
Keep the selected page visible alongside the editable consultation on desktop. On mobile use Original and Fields tabs that retain selection and unsaved changes. Provide page switching and zoom. Group date, observations, medicine, dose, frequency, duration and notes. Show “Sample note A” and clearly marked “Unreadable” or “Not recorded” values. Include a read-only original transcription and distinguish saved corrections. Never guess treatment or supply a dose. Show Save corrections separately from Mark staff-reviewed.

4. Doctor review
Display distinct panels for Patient identity and Clinical extraction. Show an example with identity already doctor-verified and clinical content staff-reviewed. Provide separate doctor actions with a confirmation naming the patient, consultation, scope and unresolved fields. Show “Verify readable fields” with one dose still unreadable. The result reads “Doctor-verified · 1 field unresolved” and keeps that field labeled Unreadable. The signed-in reviewer and actual save time are system recorded. Do not allow the reviewer or timestamp to be typed or edited.

5. Saved review and re-review
Show a compact summary of linked and new consultations with their IDs and source pages. Include View history and Return to queue. Illustrate a later material clinical edit. Explain before saving that the affected clinical review will reopen. After save show “Needs re-review”, with the previous review attribution clearly historical. Unchanged identity verification stays intact. Include the inverse identity-only change as a compact variant. Never modify the original photo or transcription.

Add compact states for no previous cards, draft cancellation, loading, permission loss, failed save with safe Retry, unavailable original, concurrent revision conflict with Reload and compare, and expired session. Prevent duplicate saves. Do not include treatment suggestions, appointment scheduling or an audit dashboard.

Use only fictional data. Mark any sample paper “SYNTHETIC SAMPLE”. Do not use real medical records, realistic treatment instructions, public storage URLs, object keys or credentials. Use concise English copy and IST timestamps. Ensure 44 px touch targets, visible keyboard focus, accessible status announcements, labels independent of color and no horizontal overflow. Keep sticky actions clear of navigation and mobile safe areas. Show the primary action and its destination in each state. Deliver high-fidelity interface frames, without code, implementation notes or developer labels.
```
