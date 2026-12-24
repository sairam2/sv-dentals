# F11 · Patient search and details design prompt

Copy the following block into the Manoj Clinic Stitch project.

```text
Design F11, Patient search and details, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre. Continue the existing F10 dashboard design in this Stitch project. Reuse its desktop sidebar, mobile bottom navigation, account menu, typography, spacing and icons. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white surfaces, editorial headings and clear sans-serif labels. Make this feel like a fast, familiar mobile app for a busy reception desk.

Create three paired screens at 390 px and 1440 px, six main frames in total. Name each frame F11 followed by screen name and device. Use a View only receptionist on mobile and a Doctor on desktop. All four staff roles can search and read identity details. Scan / limited edit and Admin-level edit receptionists use the same search experience. Only doctors see Staff access. Keep Account and Sign out available. Do not add a role switcher.

1. Patient search · /staff/patients
Show the entry state reached from Find a patient on the dashboard. Enable the dashboard search and carry an existing query into results. Keep capture unavailable for now. Use one prominent field labeled Find a patient with the hint “Name, mobile number, patient ID or email”. Support partial and full names, phone numbers with or without spaces and country code, unique patient IDs and supplied emails. Include Search, keyboard submission and Clear. Before the first search show “Enter a name, mobile number, patient ID or email to find a patient.” Keep the patient list private until a search is submitted.

2. Search results · shared mobile number
Keep the query “00000 00000” visible and editable. Show “3 patients found” and a short notice “These patients share a mobile number. Check the name and patient ID before opening a record.” Use a compact table on desktop and stacked, tappable rows on phones. Show name, distinct patient ID, mobile number, optional email, text verification badge and a clear View details action. Use only these fictional fixtures for the shared number.

• Mira Sample · PT-1042 · 00000 00000 · mira@example.invalid · Verified
• Milan Sample · PT-1043 · 00000 00000 · Email not provided · Unverified
• Name not recorded · PT-1044 · 00000 00000 · Email not provided · Unverified

Show every match. Never preselect, auto-open, combine or rank a record as the right person. For longer lists show a visible range and Previous and Next controls so all matches remain reachable. Include a compact partial-name search variant for “Mira” with two separate Mira Sample records. The second is PT-1071, Mobile not recorded, Email not provided, Unverified. Keep IDs prominent even when names match.

3. Patient details · /staff/patients/[id]
Show Milan Sample, PT-1043, Unverified, and the same contact details as the selected result. Make the identity and verification state easy to scan. Include a compact verified variant for Mira Sample and a missing-name variant for PT-1044. Back to results restores the query, page, scroll position and keyboard focus to the selected row. Keep this screen read-only. Leave prescription history, original images, matching, correction, verification actions and uploads for later features. No registration, merge, appointment or patient portal controls.

Add separate compact state variants for loading, no matches with Edit search, blank submission with inline guidance, connection failure with Retry preserving the query, unavailable patient with Back to results, access denied and expired session. Reuse the existing staff session screens. Hide private results on access loss. Use synthetic data only.

Ensure visible keyboard focus, logical tab order, readable status text independent of color, 44 px minimum touch targets and accessible result-count announcements. Allow long names and emails to wrap. Avoid horizontal scrolling and keep the last result and pagination above the mobile safe area. Deliver interface designs only.
```
