# Smart Hospital Appointment & Patient Management System

Spring Boot + MySQL + HTML/CSS/JavaScript project.

## 1. Requirements
- JDK 27
- Maven
- MySQL Server 8.x
- VS Code or IntelliJ IDEA
- Postman (optional, for API testing)

## 2. Configure the database password

Open:

`src/main/resources/application.properties`

Change only this line:

`spring.datasource.password=YOUR_MYSQL_PASSWORD`

The project uses:
- MySQL username: `root`
- MySQL port: `3030`
- Database: `hospital_management_db`

If your MySQL username or port is different, update those values too. The database is created automatically by the JDBC URL.

## 3. Run the project

Open a terminal in the folder containing `pom.xml` and run:

```bash
mvn clean spring-boot:run
```

The backend and frontend start at:

`http://localhost:8080`

Frontend:

`http://localhost:8080/index.html`

## 4. Database

The JPA entities create/update the seven tables automatically:
- departments
- doctors
- doctor_schedules
- patients
- appointments
- medical_records
- payments

Optional SQL files:
- `database/create_database.sql`
- `database/sample_data.sql`

Run `sample_data.sql` only after the application has created the tables. Run it once to avoid duplicate sample records.

## 5. API modules

| Module | Base URL |
|---|---|
| Departments | `/api/departments` |
| Doctors | `/api/doctors` |
| Doctor Schedules & Slots | `/api/schedules` |
| Patients | `/api/patients` |
| Appointments | `/api/appointments` |
| Medical records | `/api/medical-records` |
| Payments | `/api/payments` |

Each module supports the CRUD endpoints described in the project brief. Additional search/filter endpoints are implemented for doctors, patients, appointments, medical records, payments, and doctor schedules.

### Smart Slot Availability endpoints (`/api/schedules`)
- `POST /api/schedules` — Create a doctor's weekly working schedule
- `GET /api/schedules` — List all schedules
- `GET /api/schedules/{id}` — Get a schedule by ID
- `PUT /api/schedules/{id}` — Update a schedule
- `DELETE /api/schedules/{id}` — Delete a schedule
- `GET /api/schedules/doctor/{doctorId}` — List a doctor's schedules (sorted Monday–Sunday)
- `GET /api/schedules/day/{dayOfWeek}` — List active schedules for a day of week
- `GET /api/schedules/doctor/{doctorId}/available-slots?date=YYYY-MM-DD` — Return generated time slots (`AVAILABLE`, `BOOKED`, `PAST`) with summary counts
- `GET /api/schedules/doctor/{doctorId}/next-available?fromDate=YYYY-MM-DD&days=14` — Find the earliest open appointment slot within the search window (max 60 days)

## 6. Important sample request bodies

### Department
```json
{
  "departmentName": "Cardiology",
  "description": "Heart and cardiovascular treatment",
  "floorNumber": 2,
  "departmentStatus": "ACTIVE"
}
```

### Doctor
```json
{
  "doctorName": "Dr. Arun Kumar",
  "email": "arun@hospital.com",
  "phone": "9876543210",
  "specialization": "Cardiologist",
  "qualification": "MBBS, MD",
  "consultationFee": 700,
  "departmentId": 1,
  "availabilityStatus": "AVAILABLE"
}
```

### Doctor schedule
```json
{
  "doctorId": 1,
  "dayOfWeek": "MONDAY",
  "startTime": "09:00:00",
  "endTime": "13:00:00",
  "slotDurationMinutes": 30,
  "active": true
}
```

### Patient
```json
{
  "patientName": "Rahul Sharma",
  "email": "rahul@gmail.com",
  "phone": "9876543211",
  "dateOfBirth": "2002-05-15",
  "gender": "MALE",
  "bloodGroup": "O+",
  "address": "Mysuru, Karnataka"
}
```

### Appointment
```json
{
  "patientId": 1,
  "doctorId": 1,
  "appointmentDate": "2026-12-20",
  "appointmentTime": "10:30:00",
  "reason": "Regular heart checkup",
  "status": "BOOKED"
}
```

### Medical record
```json
{
  "patientId": 1,
  "doctorId": 1,
  "appointmentId": 1,
  "symptoms": "Chest discomfort and fatigue",
  "diagnosis": "Requires further clinical evaluation",
  "prescription": "As prescribed by the doctor",
  "notes": "Follow-up recommended"
}
```

### Payment
```json
{
  "patientId": 1,
  "appointmentId": 1,
  "amount": 700,
  "paymentMethod": "UPI",
  "paymentStatus": "PAID"
}
```

## 7. Notes and scope

- This is a learning/portfolio starter project, not a production-ready hospital information system.
- Authentication, role-based authorization, audit trails, privacy controls, secure handling of medical data, and production deployment hardening are not included.
- The backend enforces appointment date, past-time-today, doctor availability, configured doctor working hours & slot alignment, active (non-cancelled) doctor time-slot collision, medical-record appointment matching, and consultation-fee matching checks.
- Cancelled appointments automatically release their time slots for re-booking.
- The frontend dashboard includes live counts, the **Smart Appointment Slot Finder & Booking** widget, **Configure Doctor Schedule** form, module data viewing, and patient registration. Use Postman for the remaining API operations.
- Doctor-only authorization and the full admin/receptionist/doctor/patient login dashboards must be added before real deployment.
