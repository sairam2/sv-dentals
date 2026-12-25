# F14 · Patient matching and identity resolution design prompt

Copy the entire text block into the existing Manoj Clinic Stitch project.

```text
Design F14, Patient matching and identity resolution, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Extend the existing F10–F12 Stitch screens. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white cards, editorial headings, legible sans-serif labels and familiar line icons. Reuse the desktop sidebar and mobile bottom navigation with Dashboard, Patients, Uploads, doctor-only Staff access and Account. Keep the signed-in name, role and Sign out. Show one staff role per frame. No role switcher or mock-state controls.

Design the “Review identity” step inside /staff/uploads/[id]. Start from the F13 review queue or Needs identification. Help the receptionist attach an upload to the correct person even when relatives share a mobile number. Keep the upload reference, original image and a way back to the filtered queue within reach. Do not add standalone registration, a merge tool or a new navigation item.

Create four paired screens at 390 px mobile and 1440 px desktop, eight main frames. Name each “F14 · [screen] · [device]”. Use a Scan / limited edit receptionist on mobile and a Doctor on desktop. Scan, Admin-level edit and Doctor can correct identity details and link patients. View only sees permitted status and history without these actions. Only doctors can mark identity doctor-verified. Keep clinical content out of this editing workflow.

1. Compare identity · UP-1048
Use a two-column original and extracted-identity layout on desktop. On mobile show a compact, expandable original with page selector and zoom above the fields. Label original machine text separately from editable values. Show Mira Sample, 00000 00000 and Email not provided. A small source label distinguishes the patient line from printed clinic contact details. Indicate the upload is still unlinked. Let authorized staff correct the working name, mobile or optional email and refresh possible matches. Never fill an unreadable value automatically.

2. Choose a patient · Shared mobile
Show “3 patients share this number. Check the name and patient ID.” Display every candidate as a distinct selectable record, with no default selection. Use the existing F11 patient search visual language. Include Mira Sample, PT-1042, Verified, mira@example.invalid. Include Milan Sample, PT-1043, Unverified, Email not provided. Include Name not recorded, PT-1044, Unverified. All three use 00000 00000. Show patient ID prominently. Offer View details, Search other patients and a clear return without losing the proposed identity. A separate name-only search for Mira also finds Mira Sample, PT-1071, Mobile not recorded. No “best match” badge or auto-link. Selection enables “Review link”.

3. Confirm patient link
Compare “From this upload” with “Existing patient”. Show the selected patient name and ID with UP-1048. A missing email on the upload must leave the stored address intact. Highlight differing values without treating one as correct. Provide “Link to PT-1042”, “Choose another patient” and “Decide later”. Linking does not change the patient’s stored identity or verify it. Keep identity correction a separate explicit action. On success show “Linked to Mira Sample · PT-1042” and “Continue to prescription card”. Include a correction variant for an incorrect link showing current and proposed patients and a confirmation before changing the association. Never merge histories or silently move unrelated records.

4. Incomplete identity · UP-1045
Show a side-by-side set of real interaction states. Name only allows a new unverified patient after reviewing matches. Phone only shows all shared-number candidates and permits a separate unverified patient. Both fields present with no suitable match allow creation after explicit confirmation. Neither field present, even with email, keeps “Create patient” unavailable. Explain “Enter a name or mobile number, or leave this upload for identification.” Provide “Keep in Needs identification”. Show a newly generated patient ID only after successful creation. No invented details or manual ID assignment.

Add focused variants for editing an existing identity, a change to a verified field requiring fresh identity review, staff-reviewed versus doctor-verified identity, unsaved changes, concurrent update with Reload and compare, loading, no matches, failed save with Retry, access denied and expired session. A material identity change affects identity review only. Preserve previous review metadata. Do not mark prescription content verified.

Use only fictional data. Mark any sample paper “SYNTHETIC SAMPLE”. Do not use real medical records, realistic treatment instructions, public storage URLs, object keys or credentials. Use concise English copy and IST timestamps. Ensure 44 px touch targets, visible keyboard focus, accessible status announcements, labels independent of color and no horizontal overflow. Keep sticky actions clear of navigation and mobile safe areas. Show the primary action and its destination in each state. Deliver high-fidelity interface frames, without code, implementation notes or developer labels.
```
