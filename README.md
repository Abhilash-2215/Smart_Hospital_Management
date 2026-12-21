# 🏥 Smart Hospital Management System (MedCare SmartHMS)

A modern, interactive **Smart Hospital Management System** combining a **Spring Boot + MySQL REST API** backend, a glassmorphic **HTML5 / CSS3 / Vanilla JavaScript** management dashboard, and a connected **3-Portal Role-Based Web App** (Patient, Doctor, and Admin).

> **Zero frontend frameworks** — built with pure HTML5, CSS3, Vanilla JavaScript, Chart.js, and Font Awesome.

---

## ✨ Key Features

### 1. Connected 3-Portal Demo (`smart-hospital-management/`)
Fully interactive multi-role web application synchronized via `LocalStorage` (structured with Fetch-API-ready wrappers for future JWT + Spring Boot integration):

- **Landing & Auth (`index.html`, `login.html`, `register.html`)**
  - Role-based login (`Patient` / `Doctor` / `Admin`), show/hide password, remember me, forgot password flow, form validation, and demo auto-fill.
- **Patient Portal (`patient-dashboard.html`)**
  - Book appointments by department, doctor, and live available slots (prevents duplicates, past dates, off-days, and holidays).
  - Track `PENDING` / `APPROVED` / `REJECTED` / `COMPLETED` statuses, cancel or request reschedules.
  - Browse doctor directory with photos, experience, fees, and working days.
  - Interactive **Daily / Weekly / Monthly calendar**.
  - View hospital bills, simulated **Pay Now** checkout, download `.txt` receipts, and print invoices.
  - Access prescriptions, consultation notes, lab reports, and edit profile/password.
- **Admin Control Desk (`admin-dashboard.html`)**
  - Live KPI counters and **Chart.js** analytics (appointment statuses & revenue breakdown).
  - **Appointment Request Queue** — Accept, Reject (with reason), or Reschedule with confirmation dialogs and automatic cross-portal notifications.
  - Manage Doctors, Patients, Departments, Rooms, Services, Staff, Announcements, and Doctor Schedule Requests.
  - Generate itemized bills (consultation + lab + medicine), edit invoices, mark paid, print invoices, and export CSV reports.
- **Doctor Portal (`doctor-dashboard.html`)**
  - View today's and upcoming approved consultations, assigned patients, and patient medical history.
  - Complete consultations with diagnosis, prescriptions, lab test orders, treatment notes, and optional auto follow-up requests.
  - Interactive calendar, availability toggle, and schedule-change requests to Admin.

### 2. Spring Boot + MySQL Backend (`src/`)
Full REST API backend with **Doctor Schedule & Smart Appointment Slot Availability**:

- **Departments** (`/api/departments`) — CRUD
- **Doctors** (`/api/doctors`) — CRUD + filter by department, specialization, and availability
- **Doctor Schedules & Smart Slots** (`/api/schedules`) — CRUD + weekly Mon–Sun schedules, `available-slots?date=YYYY-MM-DD`, and `next-available?fromDate=YYYY-MM-DD&days=14`
- **Patients** (`/api/patients`) — CRUD + search by name and phone
- **Appointments** (`/api/appointments`) — CRUD + working-hours & slot-alignment validation, past-date/time protection, clash detection, and automatic slot reuse when cancelled
- **Medical Records** (`/api/medical-records`) — CRUD + doctor-signed clinical reports
- **Payments** (`/api/payments`) — CRUD + consultation-fee verification and status filters

### 3. Upgraded SaaS Dashboard (`frontend/` & `src/main/resources/static/`)
- Responsive blue/teal/soft-lavender glassmorphism UI with **Dark & Light mode**.
- Collapsible sidebar, live clock, animated notification bell, skeleton loaders, toast notifications, and FAB quick actions.
- **Chart.js** analytics (monthly registrations, status distribution, department counts, weekly appointments).
- **Doctor Weekly Timetable & Working Hours** matrix with `Copy Mon–Fri` and automatic weekly hour totals.
- **Inline Department Quick-Add** inside the Add Doctor modal.
- **Doctor-Signed Patient Reports** with HTML5 canvas signature pad and printable letterhead (`@media print`).
- **Staff & Payroll Desk** covering doctors and all hospital workers with base salary, allowances, deductions, net payable calculation, `Pay` / `Pay All Pending`, printable payslips, and CSV export.
- Full **Add / Edit / Remove** controls across Doctors, Patients, and Workers.

---

## 🔑 Demo Credentials (3-Portal Prototype)

All demo accounts share password: `Password@123` (or click **Auto-fill** on `login.html`):

| Role | Email | Portal |
|---|---|---|
| **Patient** | `rahul@patient.local` | `smart-hospital-management/patient-dashboard.html` |
| **Doctor** | `arun@medcare.local` | `smart-hospital-management/doctor-dashboard.html` |
| **Admin** | `admin@medcare.local` | `smart-hospital-management/admin-dashboard.html` |

---

## 📁 Project Structure

```text
Smart_Hospital_Management/
├── smart-hospital-management/      # Standalone 3-Portal Web App (LocalStorage)
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── patient-dashboard.html
│   ├── admin-dashboard.html
│   ├── doctor-dashboard.html
│   ├── css/
│   ├── js/
│   └── assets/
├── frontend/                       # Upgraded Dashboard UI (Spring Boot API-connected)
│   ├── index.html
│   ├── patients.html
│   ├── css/
│   ├── js/
│   └── assets/
├── src/                            # Spring Boot Backend + Static Web Assets + Tests
├── database/                       # create_database.sql & sample_data.sql
├── postman/                        # Postman API Collection
└── pom.xml
```

---

## 🚀 How to Run

### Option 1: Connected 3-Portal Demo (No Database Required)
1. Open `smart-hospital-management/index.html` in your browser or with **VS Code Live Server**.
2. Sign in using the demo credentials above (or register a new patient).
3. Test the full connected flow: **Patient Request → Admin Approve → Doctor Consult & Rx → Admin Bill → Patient Pay & Receipt**.

### Option 2: Full Spring Boot + MySQL App
**Prerequisites:** JDK 27, Maven 3.9+, MySQL 8.x

1. Open `src/main/resources/application.properties` and set your local MySQL password:
   ```properties
   spring.datasource.password=YOUR_MYSQL_PASSWORD
   ```
   *(Default MySQL port is `3030`, database `hospital_management_db` is auto-created.)*
2. Start the server:
   ```bash
   mvn spring-boot:run
   ```
3. Run optional sample data once after tables are created: `database/sample_data.sql`
4. Open:
   - Dashboard: `http://localhost:8080/index.html`
   - Patient Management: `http://localhost:8080/patients.html`
5. Run unit tests:
   ```bash
   mvn test
   ```

> **Upgrading an older database?** See the comment inside `database/create_database.sql` for dropping the legacy unique index on `appointments` so cancelled slots can be re-booked.

---

## 🌐 Live Preview (GitHub Pages)
If enabled under **Settings → Pages** (`main` / `/ (root)`):
- 3-Portal Demo: `https://Abhilash-2215.github.io/Smart_Hospital_Management/smart-hospital-management/`

---

## 🛠️ Tech Stack
- **Backend:** Java 27, Spring Boot 4.2, Spring Data JPA, Hibernate, Lombok, Maven
- **Database:** MySQL 8.x
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Chart.js, Font Awesome 6
- **API Testing:** Postman collection included (`postman/HospitalManagementSystem.postman_collection.json`)

---

## ⚠️ Disclaimer
This project is designed for learning, college demonstrations, and portfolio showcasing. Authentication and payment flows in the frontend prototype are simulated, and no real patient data or payment card details should be stored in `LocalStorage`.
