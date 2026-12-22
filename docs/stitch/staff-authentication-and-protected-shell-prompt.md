# Staff authentication and protected shell design prompt

**Type:** Private staff sign-in and authenticated shell

**Status:** Draft for F08 review. Email/password is a provisional sign-in UI assumption; account recovery and session policy remain open. This prompt is self-contained and can be pasted directly into Stitch.

Copy and paste the prompt below into Stitch:

```text
Design a mobile-first staff authentication experience and protected application shell for Sri Venkateswara Multispeciality Dental Clinic & Implant Centre in Triplicane, Chennai, Tamil Nadu.

Use the established public website visual direction: warm off-white surfaces, deep green/teal primary actions, readable dark text, restrained warm accent, generous spacing, editorial headings and simple line details. Keep the clinic’s full name as the visible brand. Do not use “SV Dentals” or an “SV” monogram as the clinic identity. Make the interface familiar to staff using a phone throughout a clinic day and consistent with an installable PWA shell, while keeping desktop layouts equally usable.

SCOPE

Create only the F08 staff authentication and protected-shell experience. Do not design patient search, patient records, prescription uploads, receptionist signup/approval, staff administration, appointments, or dashboard metrics. Those belong to later features. The signed-in shell should be a quiet, useful foundation with no patient data and no invented clinic statistics.

SCREENS AND STATES

1. Staff sign-in at `/staff/login`:
   - Provisional fields: staff email and password.
   - Clear labels, show/hide password control, primary sign-in button and a restrained link for account help. Do not invent an email address, phone number or support contact.
   - Include empty, focused, invalid-field, loading and generic sign-in failure states. Do not reveal whether an email belongs to an account in the generic failure state.
   - Show separate, calm signed-out guidance states for an account that is pending approval, disabled or whose session has been revoked, without showing patient information.
   - Include a “Request staff access” link to `/staff/signup`. The receptionist request form and invited doctor setup are designed separately in F08A.

2. Protected staff shell after successful sign-in:
   - Provide a clear page title area, clinic identity, signed-in staff identity, a simple account menu and a sign-out action.
   - Show a small role label for Doctor or Receptionist without designing role administration or implying that all receptionists have the same permissions.
   - Use a compact desktop navigation rail and a mobile navigation pattern with comfortable touch targets. Keep the shell empty of patient records and treatment information; a neutral welcome state is enough.
   - Do not show doctor-only controls to a receptionist in the shell. Detailed role permissions are not part of this prompt.

3. Session and access states:
   - Session expired or revoked: explain that sign-in is required again and provide a clear sign-in action. Never leave protected content visible behind the state.
   - Access denied: show a concise explanation and a safe return action, without echoing private resource details.
   - Loading during session verification: use a calm, low-distraction state that does not flash protected content before access is confirmed.

CONTENT AND SECURITY PRESENTATION

- Use only the confirmed clinic name, Triplicane location and the staff role labels above.
- Use generic fictional staff identity text only where a signed-in user display is needed; label it clearly as example UI content.
- Never show patient details, prescription images, clinical information, real credentials, token strings or security secrets.
- Do not display authentication tokens or imply that hiding a control in the UI alone protects a route.
- Keep account-help wording neutral because the recovery mechanism has not been selected.

VISUAL AND INTERACTION REQUIREMENTS

- Provide desktop and narrow mobile frames for sign-in, signed-in shell, session-expired, access-denied and loading states.
- Ensure the sign-in form works comfortably with a mobile keyboard and on small phone screens without horizontal overflow.
- Use semantic headings and form labels, visible keyboard focus, accessible error associations, strong text/button contrast, reduced-motion-friendly transitions and minimum 44 px touch targets.
- Keep the page uncluttered and reassuring. Avoid generic stock photos, cartoon teeth, exaggerated medical claims, dense administrative tables and decorative charts.
- Include a short reusable component inventory for fields, buttons, alerts, role labels, account menu, navigation and state panels.

OUTPUT

Create a coherent, reusable F08 design for desktop and mobile. Keep the sign-in identifier and account-help copy easy to change later. Do not invent the authentication provider, session duration, account recovery method or receptionist permission rules; these remain technical/product decisions for review.
```
