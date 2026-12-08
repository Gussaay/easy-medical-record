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
| `src/lib/growth.js` | WHO LMS z-scores. **Demo reference values only**, see below |
| `src/data/store.jsx` | The data layer the screens use; Firestore replaces its body in phase 2 |
| `src/screens/` | Home, Clinic flow, Patients, Appointments, Telemedicine, Wards, Laboratory, Dispensing, Stock, Patient lists, Reports, Dashboards, Administration |
| `src/screens/chart/` | The patient chart pages: summary, vitals, conditions, allergies, medications and order basket, results, visits, immunizations, programmes, notes, attachments |
| `src/demo/catalog.js` | Formulary, lab tests with reference ranges, conditions, programmes, wards, locations. **Demo content** |
| `src/lib/orders.js` | Dose suggestion, order lines, result flags, stock first-expiry-first-out |
| `src/lib/cohort.js` | The cohort builder |
| `firestore.rules` | Phase 2 draft rules: no public paths, signed visits never change |

## Before any clinical use

- `src/lib/growth.js` holds approximate weight-for-age values so the demo can
  draw. Replace them with the official WHO 2006 LMS tables and test against
  WHO's published values.
- Normal ranges and flag thresholds in the pediatric template need sign-off
  by the clinical lead against the national IMNCI chart booklet.
- Drug doses (`mgPerKg`), lab reference ranges and critical limits in
  `src/demo/catalog.js` are examples. Replace them with the national formulary
  and the lab's own validated ranges.
- Patient data goes in its own Firebase project, never the Child Health or
  Easy Pedia projects.
