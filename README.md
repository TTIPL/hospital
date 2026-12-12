# Wellnest Hospital Admin

A hospital management admin panel built with React, Vite, Node.js/Express, and MySQL/MariaDB. The app includes Patients, Users, Doctors, Appointments, Reports, Settings, Billing, Prescriptions, and Consultations modules.

## Run locally

Use Node.js 20.6 or newer. Install dependencies with `npm install`. Make sure MySQL or MariaDB is running, then start the client and API together:

```bash
npm run dev
```

Open the Vite address shown in the terminal (normally `http://localhost:5173`). The Express API runs on port `4000`; Vite proxies `/api` requests to it. On first startup the API creates the database and one table per registered module, then seeds any empty tables with demo records.

## Patient mobile app

The Expo app in `mobile/` lets patients register and sign in with a unique mobile number, book an appointment for today or tomorrow from a doctor's available future slots, review booked appointments, and view each slot ticket. Native iOS and Android sessions use SecureStore; web previews use browser local storage. Start the API with `npm run dev`, copy `mobile/.env.example` to `mobile/.env`, and set `EXPO_PUBLIC_API_URL` to the API address reachable from the device. For an Android emulator, use `http://10.0.2.2:4000/api`; for an iOS simulator use `http://localhost:4000/api`; for a physical device use the computer's LAN IP. Then run `cd mobile` and `npm start`.

## Database configuration

The defaults match a local XAMPP/MariaDB installation: host `127.0.0.1`, port `3306`, user `root`, and an empty password. The database is named `hospital_management`. To change these values, copy `.env.example` to `.env` and edit the settings before starting the API. Do not commit `.env` or use an empty root password outside a local development machine.

For a hosted MySQL database that requires a custom CA certificate, set `DB_SSL_CA` to the certificate's PEM contents in the API service environment. Literal `\n` sequences are also accepted. The API verifies the server certificate when this setting is present; leave it unset for local databases that do not use TLS.

## Deploy the web app on Render

Create a Render Web Service from the repository root, leave Root Directory blank, set the Build Command to `npm install && npm run build`, and the Start Command to `npm run server`. The Express server serves the built Vite frontend from `dist` and the API under `/api` on the same origin. Add the database and authentication environment variables from `.env.example` in Render; the MySQL server must be hosted separately and reachable from Render.

## Staff login

The seeded administrator signs in with mobile number `+14155550100` and the `ADMIN_PASSWORD` value (defaults to `Admin@123`). Change `ADMIN_PASSWORD` before first startup for a safer local credential. On an existing database, set `ADMIN_PHONE` in `.env` to the administrator's mobile number (with country code); startup assigns it only when that account has no mobile number yet. Existing linked patient/doctor account numbers are migrated automatically. Any other accounts without a mobile number must have one assigned in Users & access before they can sign in. Mobile numbers are normalized and unique across user accounts. Passwords are stored as salted scrypt hashes. Set a long random `AUTH_SECRET` before deployment; all data APIs require a signed bearer token.

Patients can register from the sign-in screen. Registration creates a patient record and a linked `Patient` user account in one database transaction. Patient accounts can browse doctors, book appointments, view their own consultations, request reports, and raise/view their own queries. These role restrictions and patient ownership filters are enforced by the API, not only by the navigation. Signed-in users can change their password from the sidebar; only a password hash is stored.

## Report request workflow

Patients may request CT, MRI, X-ray, Blood report, or Billing documents with optional SQL `DATE` range fields. Billing requests route to the Billing Manager queue; clinical report requests route to Reception, with Administrators able to supervise both queues. Staff approve a request before attaching a PDF (maximum 10 MB). PDFs are stored outside the public directory and served only to the requesting patient or an authorized staff role. Patients can view the returned PDF and close their request.

## WhatsApp appointment notification

Appointment booking sends a WhatsApp Cloud API template to the selected doctor's phone number when `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN` are set. Configure an approved template name with three body parameters in this order: patient name, appointment date, appointment time. The default template name is `appointment_booked`. Without these credentials, the appointment is still saved and the API response reports that the notification was skipped.

Doctors can mark available two-hour slots throughout the day in their schedule. Patient appointment forms show only the selected doctor's available slots, and each doctor/date/slot gets its own serial-number sequence starting at 1. Appointment lists show a slot ticket containing the date, time range, and queue position so repeated numbers are unambiguous.

Each module table has individual typed columns for its fields, including SQL `DATE`, numeric age, and decimal invoice amount columns. Related rows and categories are stored as IDs with foreign keys, including `patient_id`, `doctor_id`, `department_id`, `specialty_id`, and `status_id`. Lookup tables provide IDs for statuses, departments, specialties, genders, roles, report categories, and formats. API responses join those IDs to labels for display, while forms submit IDs from dropdowns. The server-side module registry drives table creation and safely adds newly registered columns. On upgrade, the API migrates existing names into IDs and removes the old text relationship columns.

## Backend structure

- `server/routes` maps HTTP paths to controllers.
- `server/controllers` handles request validation and response status codes.
- `server/models` contains reusable MySQL queries.
- `server/config` owns database initialization and the module/table registry.
- `server/data/seedData.js` contains records inserted only when a module table is empty.

The API supports `GET`, `POST`, `GET /:id`, `PUT /:id`, and `DELETE /:id` for each registered module under `/api`. Use `GET /api/options/:type` to populate ID-based dropdowns; linked-record responses include both the foreign-key ID and joined label. Deleting a record that is still referenced returns `409 Conflict`.

Create a production frontend build with `npm run build`.

## Demo behavior

- Module navigation, global search, and list filtering are interactive.
- Add dialogs submit records to MySQL through the module API and prepend them to the active list.
- Export uses the browser print dialog.
- Dashboard totals and the weekly chart are calculated from stored patients, appointments, doctors, and invoices.
- Add authentication, authorization, backups, and appropriate privacy/security controls before using real patient data.