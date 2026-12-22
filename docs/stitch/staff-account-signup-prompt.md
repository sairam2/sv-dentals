# Staff account signup design prompt

**Type:** Receptionist access request and invited doctor account setup

**Status:** Draft for F08A review. Staff email is a provisional sign-in identifier; final fields and account recovery remain open.

Copy and paste the prompt below directly into Stitch:

```text
Design mobile-first staff account signup screens for Sri Venkateswara Multispeciality Dental Clinic & Implant Centre in Triplicane, Chennai, Tamil Nadu. Match the existing public website and staff sign-in visual language: warm off-white surfaces, deep green/teal actions, dark readable text, restrained warm accent, generous spacing, clear type and calm forms. Use the clinic’s full name as the brand. Never use “SV Dentals” as the public name or logo.

Create two distinct staff account flows. Receptionists may request access themselves, but receive no clinic records or staff permissions until a doctor approves them. Doctor accounts are created or invited by an authorized administrator; a doctor cannot gain the doctor role by selecting it on a public form. Do not create patient signup, patient login or a patient portal.

1. RECEPTIONIST ACCESS REQUEST — `/staff/signup`

- Entry from the staff sign-in screen: “Request staff access.”
- Show a short explanation that a doctor reviews the request before any staff access is granted.
- Design a simple form with provisional fields for full name, staff email, password and confirm password. Keep the fields easy to change later. Include clear labels, show/hide password, validation, loading, submission error and retry states.
- Do not include a role or permission selector. Never imply that submitting the form signs the applicant into private records.
- After submission, show a pending-approval confirmation with a return-to-sign-in action. Provide clear states for an already-submitted request and a rejected or disabled account without revealing private information.
- Use neutral wording that does not disclose whether a staff email exists to an unrelated visitor. Do not invent clinic phone numbers, email addresses or support contacts.

2. INVITED DOCTOR ACCOUNT SETUP — invitation-only screen

- Show a secure, one-time setup experience reached from an authorized invitation or provisioning step, not from the public receptionist signup form.
- Display the invited doctor identity and Doctor role as fixed, non-editable context. Use generic example identity text rather than invented credentials or professional qualifications.
- Provide password and confirm-password fields with clear requirements, show/hide controls, validation and a “Complete account setup” action. Include success, expired invitation, already-used invitation and invalid invitation states.
- The UI must not allow choosing or changing a privileged role, approving oneself or seeing patient data before setup is complete and the account is active.
- Include a route back to staff sign-in and neutral guidance for getting a new invitation. Do not invent an administrator contact address.

DESIGN RULES

- Provide desktop and narrow mobile frames for both flows and their key loading, validation, success and error states.
- Use familiar mobile form behavior, visible keyboard focus, accessible error messages linked to fields, readable contrast, minimum 44 px touch targets and safe-area spacing suitable for an installed PWA.
- Keep the form short and reassuring. Do not show patient data, prescription images, fake dashboard statistics, approval controls or staff management tables.
- Include a small component inventory for form fields, password controls, inline errors, alerts, pending status, invitation status and primary/secondary actions.
- Keep the signup screen visually related to the existing staff sign-in screen. Do not invent the backend auth provider, JWT details, session length or recovery mechanism.
```
