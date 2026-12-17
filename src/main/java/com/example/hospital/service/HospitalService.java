package com.example.hospital.service;

import com.example.hospital.dto.*;
import com.example.hospital.model.*;
import com.example.hospital.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class HospitalService {
    private static final Set<String> VALID_APPOINTMENT_STATUSES =
        Set.of("BOOKED", "CONFIRMED", "COMPLETED", "CANCELLED");

    private final DepartmentRepository departments;
    private final DoctorRepository doctors;
    private final PatientRepository patients;
    private final AppointmentRepository appointments;
    private final MedicalRecordRepository records;
    private final PaymentRepository payments;

    public HospitalService(DepartmentRepository departments, DoctorRepository doctors,
            PatientRepository patients, AppointmentRepository appointments,
            MedicalRecordRepository records, PaymentRepository payments) {
        this.departments = departments;
        this.doctors = doctors;
        this.patients = patients;
        this.appointments = appointments;
        this.records = records;
        this.payments = payments;
    }

    private void requireBody(Object body) {
        if (body == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Request body is required");
        }
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String requireText(String value, String fieldName) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " is required");
        }
        return trimmed;
    }

    private Long requireId(Long id, String fieldName) {
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " is required");
        }
        return id;
    }

    private String normalizeAppointmentStatus(String status, String defaultValue) {
        String trimmed = trimToNull(status);
        if (trimmed == null) return defaultValue;
        String upper = trimmed.toUpperCase();
        if (!VALID_APPOINTMENT_STATUSES.contains(upper)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Invalid appointment status. Allowed: " + VALID_APPOINTMENT_STATUSES);
        }
        return upper;
    }

    // Departments
    public List<Department> allDepartments() { return departments.findAll(); }

    public Department department(Long id) {
        return departments.findById(requireId(id, "Department ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found"));
    }

    public Department saveDepartment(DepartmentRequest r) {
        requireBody(r);
        String name = requireText(r.departmentName(), "Department name");
        if (departments.existsByDepartmentNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Department already exists");
        }
        Department d = new Department();
        d.setDepartmentName(name);
        d.setDescription(trimToNull(r.description()));
        d.setFloorNumber(r.floorNumber());
        String status = trimToNull(r.departmentStatus());
        d.setDepartmentStatus(status == null ? "ACTIVE" : status.toUpperCase());
        return departments.save(d);
    }

    public Department updateDepartment(Long id, DepartmentRequest r) {
        requireBody(r);
        Department d = department(id);
        String name = requireText(r.departmentName(), "Department name");
        if (!d.getDepartmentName().equalsIgnoreCase(name) && departments.existsByDepartmentNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Department already exists");
        }
        d.setDepartmentName(name);
        d.setDescription(trimToNull(r.description()));
        d.setFloorNumber(r.floorNumber());
        String status = trimToNull(r.departmentStatus());
        if (status != null) {
            d.setDepartmentStatus(status.toUpperCase());
        } else if (d.getDepartmentStatus() == null) {
            d.setDepartmentStatus("ACTIVE");
        }
        return departments.save(d);
    }

    public void deleteDepartment(Long id) {
        Department d = department(id);
        if (!doctors.findByDepartment_DepartmentId(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete department with assigned doctors");
        }
        departments.delete(d);
    }

    // Doctors
    public List<Doctor> allDoctors() { return doctors.findAll(); }

    public Doctor doctor(Long id) {
        return doctors.findById(requireId(id, "Doctor ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
    }

    public Doctor saveDoctor(DoctorRequest r) {
        requireBody(r);
        Doctor d = new Doctor();
        mapDoctor(d, r, true);
        return doctors.save(d);
    }

    public Doctor updateDoctor(Long id, DoctorRequest r) {
        requireBody(r);
        Doctor d = doctor(id);
        mapDoctor(d, r, false);
        return doctors.save(d);
    }

    private void mapDoctor(Doctor d, DoctorRequest r, boolean isCreate) {
        d.setDoctorName(requireText(r.doctorName(), "Doctor name"));
        String email = trimToNull(r.email());
        if (email != null) {
            doctors.findByEmailIgnoreCase(email).ifPresent(existing -> {
                if (isCreate || !existing.getDoctorId().equals(d.getDoctorId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Doctor email already exists");
                }
            });
        }
        d.setEmail(email);
        String phone = trimToNull(r.phone());
        if (phone != null && phone.length() > 15) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone number must be at most 15 characters");
        }
        d.setPhone(phone);
        d.setSpecialization(trimToNull(r.specialization()));
        d.setQualification(trimToNull(r.qualification()));
        if (r.consultationFee() != null && r.consultationFee() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Consultation fee cannot be negative");
        }
        d.setConsultationFee(r.consultationFee());
        d.setDepartment(department(r.departmentId()));
        String status = trimToNull(r.availabilityStatus());
        if (status != null) {
            d.setAvailabilityStatus(status.toUpperCase());
        } else if (isCreate || d.getAvailabilityStatus() == null) {
            d.setAvailabilityStatus("AVAILABLE");
        }
    }

    public void deleteDoctor(Long id) {
        Doctor d = doctor(id);
        if (!appointments.findByDoctor_DoctorId(id).isEmpty() || !records.findByDoctor_DoctorId(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Cannot delete doctor with existing appointments or medical records");
        }
        doctors.delete(d);
    }

    public List<Doctor> doctorsByDepartment(Long id) { return doctors.findByDepartment_DepartmentId(id); }
    public List<Doctor> doctorsBySpecialization(String name) { return doctors.findBySpecializationIgnoreCase(name); }
    public List<Doctor> availableDoctors() { return doctors.findByAvailabilityStatusIgnoreCase("AVAILABLE"); }

    // Patients
    public List<Patient> allPatients() { return patients.findAll(); }

    public Patient patient(Long id) {
        return patients.findById(requireId(id, "Patient ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
    }

    public Patient savePatient(PatientRequest r) {
        requireBody(r);
        Patient p = new Patient();
        mapPatient(p, r, true);
        return patients.save(p);
    }

    public Patient updatePatient(Long id, PatientRequest r) {
        requireBody(r);
        Patient p = patient(id);
        mapPatient(p, r, false);
        return patients.save(p);
    }

    private void mapPatient(Patient p, PatientRequest r, boolean isCreate) {
        p.setPatientName(requireText(r.patientName(), "Patient name"));
        String email = trimToNull(r.email());
        if (email != null) {
            patients.findByEmailIgnoreCase(email).ifPresent(existing -> {
                if (isCreate || !existing.getPatientId().equals(p.getPatientId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Patient email already exists");
                }
            });
        }
        p.setEmail(email);
        String phone = trimToNull(r.phone());
        if (phone != null && phone.length() > 15) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone number must be at most 15 characters");
        }
        p.setPhone(phone);
        if (r.dateOfBirth() != null && r.dateOfBirth().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth cannot be in the future");
        }
        p.setDateOfBirth(r.dateOfBirth());
        String gender = trimToNull(r.gender());
        p.setGender(gender == null ? null : gender.toUpperCase());
        String bloodGroup = trimToNull(r.bloodGroup());
        if (bloodGroup != null && bloodGroup.length() > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Blood group must be at most 5 characters");
        }
        p.setBloodGroup(bloodGroup == null ? null : bloodGroup.toUpperCase());
        p.setAddress(trimToNull(r.address()));
    }

    public void deletePatient(Long id) {
        Patient p = patient(id);
        if (!appointments.findByPatient_PatientId(id).isEmpty()
            || !records.findByPatient_PatientId(id).isEmpty()
            || !payments.findByPatient_PatientId(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Cannot delete patient with existing appointments, medical records, or payments");
        }
        patients.delete(p);
    }

    public List<Patient> searchPatients(String name) { return patients.findByPatientNameContainingIgnoreCase(name); }
    public Patient patientByPhone(String phone) {
        return patients.findFirstByPhone(phone)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
    }

    // Appointments
    public List<Appointment> allAppointments() { return appointments.findAll(); }

    public Appointment appointment(Long id) {
        return appointments.findById(requireId(id, "Appointment ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
    }

    public Appointment saveAppointment(AppointmentRequest r) {
        requireBody(r);
        Patient p = patient(r.patientId());
        Doctor d = doctor(r.doctorId());
        validateAppointment(r, d, null);
        Appointment a = new Appointment();
        a.setPatient(p);
        a.setDoctor(d);
        a.setAppointmentDate(r.appointmentDate());
        a.setAppointmentTime(r.appointmentTime());
        a.setReason(trimToNull(r.reason()));
        a.setStatus(normalizeAppointmentStatus(r.status(), "BOOKED"));
        return appointments.save(a);
    }

    public Appointment updateAppointment(Long id, AppointmentRequest r) {
        requireBody(r);
        Appointment a = appointment(id);
        if (!"BOOKED".equalsIgnoreCase(a.getStatus()) && !"CONFIRMED".equalsIgnoreCase(a.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only booked or confirmed appointments can be rescheduled");
        }
        Patient p = patient(r.patientId());
        Doctor d = doctor(r.doctorId());
        validateAppointment(r, d, id);
        a.setPatient(p);
        a.setDoctor(d);
        a.setAppointmentDate(r.appointmentDate());
        a.setAppointmentTime(r.appointmentTime());
        a.setReason(trimToNull(r.reason()));
        if (trimToNull(r.status()) != null) {
            a.setStatus(normalizeAppointmentStatus(r.status(), a.getStatus()));
        }
        return appointments.save(a);
    }

    private void validateAppointment(AppointmentRequest r, Doctor d, Long currentId) {
        if (r.appointmentDate() == null || r.appointmentDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment date cannot be in the past");
        }
        if (r.appointmentTime() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment time is required");
        }
        if (!"AVAILABLE".equalsIgnoreCase(d.getAvailabilityStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor is unavailable");
        }
        boolean clash = currentId == null
            ? appointments.existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTime(
                d.getDoctorId(), r.appointmentDate(), r.appointmentTime())
            : appointments.existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndAppointmentIdNot(
                d.getDoctorId(), r.appointmentDate(), r.appointmentTime(), currentId);
        if (clash) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Doctor already has an appointment at this date and time");
        }
    }

    public void deleteAppointment(Long id) {
        Appointment a = appointment(id);
        if (records.existsByAppointment_AppointmentId(id) || !payments.findByAppointment_AppointmentId(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Cannot delete appointment with existing medical records or payments");
        }
        appointments.delete(a);
    }

    public List<Appointment> patientAppointments(Long id) { return appointments.findByPatient_PatientId(id); }
    public List<Appointment> doctorAppointments(Long id) { return appointments.findByDoctor_DoctorId(id); }
    public List<Appointment> appointmentsByDate(LocalDate date) { return appointments.findByAppointmentDate(date); }

    public Appointment updateAppointmentStatus(Long id, String status) {
        Appointment a = appointment(id);
        String nextStatus = normalizeAppointmentStatus(status, null);
        if (nextStatus == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment status is required");
        }
        if ("CANCELLED".equalsIgnoreCase(a.getStatus()) && "COMPLETED".equalsIgnoreCase(nextStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cancelled appointment cannot be completed");
        }
        a.setStatus(nextStatus);
        return appointments.save(a);
    }

    // Medical records
    public List<MedicalRecord> allRecords() { return records.findAll(); }

    public MedicalRecord record(Long id) {
        return records.findById(requireId(id, "Medical record ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medical record not found"));
    }

    public MedicalRecord saveRecord(MedicalRecordRequest r) {
        requireBody(r);
        Appointment a = validateRecordRequest(r, null);
        MedicalRecord m = new MedicalRecord();
        mapRecord(m, r, a);
        return records.save(m);
    }

    public MedicalRecord updateRecord(Long id, MedicalRecordRequest r) {
        requireBody(r);
        MedicalRecord m = record(id);
        Appointment a = validateRecordRequest(r, id);
        mapRecord(m, r, a);
        return records.save(m);
    }

    private Appointment validateRecordRequest(MedicalRecordRequest r, Long currentRecordId) {
        Long patientId = requireId(r.patientId(), "Patient ID");
        Long doctorId = requireId(r.doctorId(), "Doctor ID");
        Appointment a = appointment(r.appointmentId());
        if (!a.getPatient().getPatientId().equals(patientId) || !a.getDoctor().getDoctorId().equals(doctorId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient and doctor must match the appointment");
        }
        boolean duplicate = currentRecordId == null
            ? records.existsByAppointment_AppointmentId(a.getAppointmentId())
            : records.existsByAppointment_AppointmentIdAndRecordIdNot(a.getAppointmentId(), currentRecordId);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A medical record already exists for this appointment");
        }
        return a;
    }

    private void mapRecord(MedicalRecord m, MedicalRecordRequest r, Appointment a) {
        m.setPatient(a.getPatient());
        m.setDoctor(a.getDoctor());
        m.setAppointment(a);
        m.setSymptoms(trimToNull(r.symptoms()));
        m.setDiagnosis(trimToNull(r.diagnosis()));
        m.setPrescription(trimToNull(r.prescription()));
        m.setNotes(trimToNull(r.notes()));
    }

    public void deleteRecord(Long id) { records.delete(record(id)); }
    public List<MedicalRecord> patientRecords(Long id) { return records.findByPatient_PatientId(id); }
    public List<MedicalRecord> doctorRecords(Long id) { return records.findByDoctor_DoctorId(id); }

    // Payments
    public List<Payment> allPayments() { return payments.findAll(); }

    public Payment payment(Long id) {
        return payments.findById(requireId(id, "Payment ID"))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
    }

    public Payment savePayment(PaymentRequest r) {
        requireBody(r);
        Appointment a = validatePaymentRequest(r);
        Payment p = new Payment();
        mapPayment(p, r, a, true);
        return payments.save(p);
    }

    public Payment updatePayment(Long id, PaymentRequest r) {
        requireBody(r);
        Payment p = payment(id);
        Appointment a = validatePaymentRequest(r);
        mapPayment(p, r, a, false);
        return payments.save(p);
    }

    private Appointment validatePaymentRequest(PaymentRequest r) {
        Long patientId = requireId(r.patientId(), "Patient ID");
        Appointment a = appointment(r.appointmentId());
        if (!a.getPatient().getPatientId().equals(patientId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient must match appointment");
        }
        if (r.amount() == null || a.getDoctor().getConsultationFee() == null ||
            Math.abs(r.amount() - a.getDoctor().getConsultationFee()) > 0.001) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount must match consultation fee");
        }
        return a;
    }

    private void mapPayment(Payment p, PaymentRequest r, Appointment a, boolean isCreate) {
        p.setPatient(a.getPatient());
        p.setAppointment(a);
        p.setAmount(r.amount());
        String method = trimToNull(r.paymentMethod());
        p.setPaymentMethod(method == null ? null : method.toUpperCase());
        String status = trimToNull(r.paymentStatus());
        if (status != null) {
            p.setPaymentStatus(status.toUpperCase());
        } else if (isCreate || p.getPaymentStatus() == null) {
            p.setPaymentStatus("PENDING");
        }
    }

    public void deletePayment(Long id) { payments.delete(payment(id)); }
    public List<Payment> patientPayments(Long id) { return payments.findByPatient_PatientId(id); }
    public List<Payment> paymentsByStatus(String status) { return payments.findByPaymentStatusIgnoreCase(status); }
    public List<Payment> paymentsByAppointment(Long id) { return payments.findByAppointment_AppointmentId(id); }
}
