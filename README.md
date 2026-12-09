# Easy Medical Record

An electronic medical record and clinic manager for outpatient clinics:
patient registry, appointments, check-in, triage and a live queue, specialty
visit records built from templates, and dashboards. Pediatrics is the first
specialty. Outreach, family follow-up and health promotion are out of scope.

It uses the same stack and habits as the NCHP Monitoring (Child Health) and
Easy Pedia apps: Vite + React 18 + Tailwind 3, Firebase (Auth, Firestore with
the offline cache), Capacitor 7 for Android, i18next for English and Arabic.

Design and architecture plan: https://claude.ai/artifact/RPuEseAQogJkChbXwGqQ3A

## Running it

```bash
npm install
npm run dev     # http://localhost:5173, the demo with made-up patients
npm test        # access table, template engine, queue and growth tests
npm run build   # dist/, works from Hosting, Capacitor or a static preview
```

The demo needs no server. It keeps its changes in the browser's
localStorage; Settings > Reset demo starts again. Use "Demo: sign in as" in
the side rail to see what each role can do.

## Deploying

Firebase project: `easy-medical-records` (`.firebaserc`).

```bash
npm run build
firebase deploy --only hosting,firestore:rules
```

The site is https://easy-medical-records.web.app. It serves the demo until
phase 2 switches the data layer to Firestore.

## Where things are

| Path | What it is |
| --- | --- |
| `src/lib/access.js` | The role table. `firestore.rules` mirrors it. |
| `src/lib/templateEngine.js` | Renders and checks specialty templates: visibility, ranges, flags, indicators |
| `src/templates/pediatrics.v1.json` | The pediatric template, English and Arabic labels |
| `src/lib/triage.js` | Queue order and step changes; danger signs skip the queue |
| `src/lib/growth.js` | WHO 2006 LMS z-scores from the official tables in `src/data/who2006.js` |
| `src/data/store.jsx` | The data layer the screens use; Firestore replaces its body in phase 2 |
| `src/screens/` | Home, Clinic flow, Patients, Appointments, Telemedicine, Wards, Laboratory, Dispensing, Stock, Patient lists, Reports, Dashboards, Administration |
| `src/screens/chart/` | The patient chart pages: summary, vitals, conditions, allergies, medications and order basket, results, visits, immunizations, programmes, notes, attachments |
| `src/demo/catalog.js` | Formulary, lab tests with reference ranges, conditions, programmes, wards, locations. **Demo content** |
| `src/lib/orders.js` | Dose suggestion, order lines, result flags, stock first-expiry-first-out |
| `src/lib/cohort.js` | The cohort builder |
| `firestore.rules` | Phase 2 draft rules: no public paths, signed visits never change |

## Telemedicine video calls

The call itself is WebRTC (`src/lib/useCall.js`): audio and video go
peer-to-peer between the clinician's browser and the parent's phone and are
never recorded. Two things connect them:

- **Signalling** rides Firestore (`src/lib/firestoreChannel.js`): the
  clinician's room publishes a card at `telemed/{sessionId}`, and both sides
  exchange presence, intake, chat and call signals as documents in its
  `events` subcollection. Both sides hold a Firebase identity — staff sign
  in, the parent anonymously — and the 128-bit token in the visit link is
  the secret. If Firestore cannot be reached, the visit falls back to the
  demo line (two tabs of one browser) and the room says so.
- **NAT traversal** uses Google's free STUN servers plus the Open Relay
  Project's free public TURN relay (`src/lib/ice.js`), which carries calls
  across strict mobile networks at no cost. It is shared and rate-limited;
  for a busy clinic, point `emr-ice` (localStorage, a JSON array of
  RTCIceServer objects) at your own coturn or a metered TURN plan.

One-time setup in the Firebase console (project `easy-medical-records`):
enable **Anonymous** sign-in (Authentication → Sign-in method), make sure
Firestore exists, and deploy these rules (`firebase deploy --only
firestore:rules,hosting`).

## Production mode (phase 2)

Administration → System can switch this device to production mode. Staff
then sign in with Firebase Auth (email/password); their `staff/{uid}`
document (name, `roles`, `facilities` — created by an administrator in the
console) drives the same access rules as the demo switcher. Clinic state
mirrors to `facilities/{facilityId}/state/{slice}` as JSON documents
(`src/lib/production.js`): backed up and shared between devices, while the
reducer and screens stay unchanged. It is a bridge — a slice graduates to
the per-document model in `firestore.rules` when it approaches Firestore's
1 MB document limit. Also in System: the clinic's display name (sidebar and
printed papers) and an optional visit fee; a signed visit raises the fee as
a charge, and Reports → Takings shows the day's total with printable
receipts.

## Before any clinical use

- Growth charts now use the official WHO 2006 LMS tables
  (`src/data/who2006.js`, generated from WHO's published expanded tables;
  `tests/growth.test.js` checks them against WHO's printed SD values).
- Normal ranges and flag thresholds in the pediatric template need sign-off
  by the clinical lead against the national IMNCI chart booklet.
- Drug doses (`mgPerKg`), lab reference ranges and critical limits in
  `src/demo/catalog.js` are examples. Replace them with the national formulary
  and the lab's own validated ranges.
- Patient data goes in its own Firebase project, never the Child Health or
  Easy Pedia projects.
