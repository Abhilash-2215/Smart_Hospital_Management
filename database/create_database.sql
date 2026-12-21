CREATE DATABASE IF NOT EXISTS hospital_management_db;
USE hospital_management_db;

-- Tables are created and updated automatically by Spring Data JPA
-- when the application starts (spring.jpa.hibernate.ddl-auto=update).
-- Includes: departments, doctors, doctor_schedules, patients,
--           appointments, medical_records, payments.

-- If upgrading an existing database created before Doctor Schedule support:
-- drop the legacy unique constraint on appointments so cancelled slots
-- can be re-booked (replace <constraint_name> with the actual index name
-- shown by `SHOW INDEX FROM appointments;`):
-- ALTER TABLE appointments DROP INDEX <constraint_name>;
