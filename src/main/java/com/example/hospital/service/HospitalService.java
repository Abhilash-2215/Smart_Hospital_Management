package com.example.hospital.service;

import com.example.hospital.dto.*;
import com.example.hospital.model.*;
import com.example.hospital.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional
public class HospitalService {
    private final DepartmentRepository departments;
    private final DoctorRepository doctors;
    private final PatientRepository patients;
    private final AppointmentRepository appointments;
    private final MedicalRecordRepository records;
    private final PaymentRepository payments;
    private final DoctorScheduleRepository schedules;

    public HospitalService(DepartmentRepository departments, DoctorRepository doctors,
            PatientRepository patients, AppointmentRepository appointments,
            MedicalRecordRepository records, PaymentRepository payments,
            DoctorScheduleRepository schedules) {
        this.departments = departments;
        this.doctors = doctors;
        this.patients = patients;
        this.appointments = appointments;
        this.records = records;
        this.payments = payments;
        this.schedules = schedules;
    }

    private <T> T notFound(String type, Object id) {
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, type + " not found: " + id);
    }

    // Departments
    public List<Department> allDepartments() { return departments.findAll(); }
    public Department department(Long id) { return departments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found")); }
    public Department saveDepartment(DepartmentRequest r) {
        Department d = new Department(); d.setDepartmentName(r.departmentName()); d.setDescription(r.description());
        d.setFloorNumber(r.floorNumber()); d.setDepartmentStatus(r.departmentStatus() == null ? "ACTIVE" : r.departmentStatus());
        return departments.save(d);
    }
    public Department updateDepartment(Long id, DepartmentRequest r) {
        Department d = department(id); d.setDepartmentName(r.departmentName()); d.setDescription(r.description());
        d.setFloorNumber(r.floorNumber()); d.setDepartmentStatus(r.departmentStatus()); return departments.save(d);
    }
    public void deleteDepartment(Long id) { departments.delete(department(id)); }

    // Doctors
    public List<Doctor> allDoctors() { return doctors.findAll(); }
    public Doctor doctor(Long id) { return doctors.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found")); }
    public Doctor saveDoctor(DoctorRequest r) {
        Doctor d = new Doctor(); mapDoctor(d, r); return doctors.save(d);
    }
    public Doctor updateDoctor(Long id, DoctorRequest r) { Doctor d = doctor(id); mapDoctor(d, r); return doctors.save(d); }
    private void mapDoctor(Doctor d, DoctorRequest r) {
        d.setDoctorName(r.doctorName()); d.setEmail(r.email()); d.setPhone(r.phone());
        d.setSpecialization(r.specialization()); d.setQualification(r.qualification()); d.setConsultationFee(r.consultationFee());
        d.setDepartment(departments.findById(r.departmentId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found")));
        d.setAvailabilityStatus(r.availabilityStatus() == null ? "AVAILABLE" : r.availabilityStatus());
    }
    public void deleteDoctor(Long id) {
        Doctor d = doctor(id);
        schedules.deleteByDoctor_DoctorId(id);
        doctors.delete(d);
    }
    public List<Doctor> doctorsByDepartment(Long id) { return doctors.findByDepartment_DepartmentId(id); }
    public List<Doctor> doctorsBySpecialization(String name) { return doctors.findBySpecializationIgnoreCase(name); }
    public List<Doctor> availableDoctors() { return doctors.findByAvailabilityStatusIgnoreCase("AVAILABLE"); }

    // Patients
    public List<Patient> allPatients() { return patients.findAll(); }
    public Patient patient(Long id) { return patients.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found")); }
    public Patient savePatient(PatientRequest r) { Patient p = new Patient(); mapPatient(p, r); return patients.save(p); }
    public Patient updatePatient(Long id, PatientRequest r) { Patient p = patient(id); mapPatient(p, r); return patients.save(p); }
    private void mapPatient(Patient p, PatientRequest r) {
        p.setPatientName(r.patientName()); p.setEmail(r.email()); p.setPhone(r.phone()); p.setDateOfBirth(r.dateOfBirth());
        p.setGender(r.gender()); p.setBloodGroup(r.bloodGroup()); p.setAddress(r.address());
    }
    public void deletePatient(Long id) { patients.delete(patient(id)); }
    public List<Patient> searchPatients(String name) { return patients.findByPatientNameContainingIgnoreCase(name); }
    public Patient patientByPhone(String phone) { return patients.findByPhone(phone).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found")); }

    // Appointments
    public List<Appointment> allAppointments() { return appointments.findAll(); }
    public Appointment appointment(Long id) { return appointments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found")); }
    public Appointment saveAppointment(AppointmentRequest r) {
        Patient p = patient(r.patientId()); Doctor d = doctor(r.doctorId());
        validateAppointment(r, d, null);
        Appointment a = new Appointment(); a.setPatient(p); a.setDoctor(d); a.setAppointmentDate(r.appointmentDate());
        a.setAppointmentTime(r.appointmentTime()); a.setReason(r.reason()); a.setStatus(r.status() == null ? "BOOKED" : r.status());
        return appointments.save(a);
    }
    public Appointment updateAppointment(Long id, AppointmentRequest r) {
        Appointment a = appointment(id);
        if (!"BOOKED".equalsIgnoreCase(a.getStatus()) && !"CONFIRMED".equalsIgnoreCase(a.getStatus()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only booked or confirmed appointments can be rescheduled");
        Doctor d = doctor(r.doctorId()); validateAppointment(r, d, id);
        a.setPatient(patient(r.patientId())); a.setDoctor(d); a.setAppointmentDate(r.appointmentDate());
        a.setAppointmentTime(r.appointmentTime()); a.setReason(r.reason());
        if (r.status() != null) a.setStatus(r.status());
        return appointments.save(a);
    }
    private void validateAppointment(AppointmentRequest r, Doctor d, Long currentId) {
        if (r.appointmentDate() == null || r.appointmentDate().isBefore(LocalDate.now()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment date cannot be in the past");
        if (r.appointmentTime() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment time is required");
        if (r.appointmentDate().equals(LocalDate.now()) && r.appointmentTime().isBefore(LocalTime.now()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Appointment time cannot be in the past for today");
        if (!"AVAILABLE".equalsIgnoreCase(d.getAvailabilityStatus()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor is unavailable");

        // Enforce doctor's configured working schedule for that day of week (if configured)
        String dayName = r.appointmentDate().getDayOfWeek().name();
        Optional<DoctorSchedule> scheduleOpt = schedules.findByDoctor_DoctorIdAndDayOfWeekIgnoreCase(d.getDoctorId(), dayName);
        if (scheduleOpt.isPresent()) {
            DoctorSchedule sched = scheduleOpt.get();
            if (!Boolean.TRUE.equals(sched.getActive())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    d.getDoctorName() + " is not scheduled to work on " + dayName);
            }
            int duration = sched.getSlotDurationMinutes() == null ? 30 : sched.getSlotDurationMinutes();
            LocalTime slotEnd = r.appointmentTime().plusMinutes(duration);
            if (r.appointmentTime().isBefore(sched.getStartTime()) || slotEnd.isAfter(sched.getEndTime())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Appointment time is outside " + d.getDoctorName() + "'s working hours (" +
                    sched.getStartTime() + " - " + sched.getEndTime() + " on " + dayName + ")");
            }
            long offsetMinutes = Duration.between(sched.getStartTime(), r.appointmentTime()).toMinutes();
            if (offsetMinutes % duration != 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Appointment time must align with " + duration + "-minute slot intervals starting at " + sched.getStartTime());
            }
        }

        // Ignore CANCELLED appointments so freed slots can be re-booked
        boolean clash = appointments.existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNotIgnoreCase(
            d.getDoctorId(), r.appointmentDate(), r.appointmentTime(), "CANCELLED");
        if (clash && (currentId == null || !appointments.findById(currentId).map(a ->
            a.getDoctor().getDoctorId().equals(d.getDoctorId()) &&
            a.getAppointmentDate().equals(r.appointmentDate()) &&
            a.getAppointmentTime().equals(r.appointmentTime())).orElse(false)))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Doctor already has an appointment at this date and time");
    }
    public void deleteAppointment(Long id) { appointments.delete(appointment(id)); }
    public List<Appointment> patientAppointments(Long id) { return appointments.findByPatient_PatientId(id); }
    public List<Appointment> doctorAppointments(Long id) { return appointments.findByDoctor_DoctorId(id); }
    public List<Appointment> appointmentsByDate(LocalDate date) { return appointments.findByAppointmentDate(date); }
    public Appointment updateAppointmentStatus(Long id, String status) {
        Appointment a = appointment(id);
        if ("CANCELLED".equalsIgnoreCase(a.getStatus()) && "COMPLETED".equalsIgnoreCase(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cancelled appointment cannot be completed");
        a.setStatus(status.toUpperCase());
        return appointments.save(a);
    }

    // Medical records
    public List<MedicalRecord> allRecords() { return records.findAll(); }
    public MedicalRecord record(Long id) { return records.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Medical record not found")); }
    public MedicalRecord saveRecord(MedicalRecordRequest r) {
        Appointment a = appointment(r.appointmentId());
        if (!a.getPatient().getPatientId().equals(r.patientId()) || !a.getDoctor().getDoctorId().equals(r.doctorId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient and doctor must match the appointment");
        if (records.findAll().stream().anyMatch(x -> x.getAppointment().getAppointmentId().equals(a.getAppointmentId())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A medical record already exists for this appointment");
        MedicalRecord m = new MedicalRecord(); mapRecord(m, r, a); return records.save(m);
    }
    public MedicalRecord updateRecord(Long id, MedicalRecordRequest r) {
        MedicalRecord m = record(id); Appointment a = appointment(r.appointmentId()); mapRecord(m, r, a); return records.save(m);
    }
    private void mapRecord(MedicalRecord m, MedicalRecordRequest r, Appointment a) {
        m.setPatient(patient(r.patientId())); m.setDoctor(doctor(r.doctorId())); m.setAppointment(a);
        m.setSymptoms(r.symptoms()); m.setDiagnosis(r.diagnosis()); m.setPrescription(r.prescription()); m.setNotes(r.notes());
    }
    public void deleteRecord(Long id) { records.delete(record(id)); }
    public List<MedicalRecord> patientRecords(Long id) { return records.findByPatient_PatientId(id); }
    public List<MedicalRecord> doctorRecords(Long id) { return records.findByDoctor_DoctorId(id); }

    // Payments
    public List<Payment> allPayments() { return payments.findAll(); }
    public Payment payment(Long id) { return payments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found")); }
    public Payment savePayment(PaymentRequest r) {
        Appointment a = appointment(r.appointmentId());
        if (!a.getPatient().getPatientId().equals(r.patientId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient must match appointment");
        if (r.amount() == null || a.getDoctor().getConsultationFee() == null ||
            Math.abs(r.amount() - a.getDoctor().getConsultationFee()) > 0.001)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount must match consultation fee");
        Payment p = new Payment(); mapPayment(p, r, a); return payments.save(p);
    }
    public Payment updatePayment(Long id, PaymentRequest r) { Payment p = payment(id); mapPayment(p, r, appointment(r.appointmentId())); return payments.save(p); }
    private void mapPayment(Payment p, PaymentRequest r, Appointment a) {
        p.setPatient(patient(r.patientId())); p.setAppointment(a); p.setAmount(r.amount());
        p.setPaymentMethod(r.paymentMethod()); p.setPaymentStatus(r.paymentStatus() == null ? "PENDING" : r.paymentStatus());
    }
    public void deletePayment(Long id) { payments.delete(payment(id)); }
    public List<Payment> patientPayments(Long id) { return payments.findByPatient_PatientId(id); }
    public List<Payment> paymentsByStatus(String status) { return payments.findByPaymentStatusIgnoreCase(status); }
    public List<Payment> paymentsByAppointment(Long id) { return payments.findByAppointment_AppointmentId(id); }

    // Doctor schedules & smart available slots
    public List<DoctorSchedule> allSchedules() { return schedules.findAll(); }
    public DoctorSchedule schedule(Long id) {
        return schedules.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedule not found"));
    }
    public List<DoctorSchedule> schedulesByDoctor(Long doctorId) {
        doctor(doctorId);
        return schedules.findByDoctor_DoctorId(doctorId).stream()
            .sorted(Comparator.comparingInt(s -> DayOfWeek.valueOf(s.getDayOfWeek().toUpperCase()).getValue()))
            .toList();
    }
    public List<DoctorSchedule> schedulesByDay(String dayOfWeek) {
        DayOfWeek day = parseDayOfWeek(dayOfWeek);
        return schedules.findByDayOfWeekIgnoreCaseAndActiveTrue(day.name());
    }
    public DoctorSchedule saveSchedule(DoctorScheduleRequest r) {
        Doctor d = doctor(r.doctorId());
        DayOfWeek day = parseDayOfWeek(r.dayOfWeek());
        validateScheduleTimes(r.startTime(), r.endTime(), r.slotDurationMinutes());
        if (schedules.existsByDoctor_DoctorIdAndDayOfWeekIgnoreCase(d.getDoctorId(), day.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Schedule already exists for " + d.getDoctorName() + " on " + day.name());
        }
        DoctorSchedule s = new DoctorSchedule();
        mapSchedule(s, d, day, r);
        return schedules.save(s);
    }
    public DoctorSchedule updateSchedule(Long id, DoctorScheduleRequest r) {
        DoctorSchedule s = schedule(id);
        Doctor d = doctor(r.doctorId() == null ? s.getDoctor().getDoctorId() : r.doctorId());
        DayOfWeek day = parseDayOfWeek(r.dayOfWeek() == null ? s.getDayOfWeek() : r.dayOfWeek());
        LocalTime start = r.startTime() == null ? s.getStartTime() : r.startTime();
        LocalTime end = r.endTime() == null ? s.getEndTime() : r.endTime();
        Integer duration = r.slotDurationMinutes() == null ? s.getSlotDurationMinutes() : r.slotDurationMinutes();
        validateScheduleTimes(start, end, duration);

        boolean changedKey = !s.getDoctor().getDoctorId().equals(d.getDoctorId()) || !s.getDayOfWeek().equalsIgnoreCase(day.name());
        if (changedKey && schedules.existsByDoctor_DoctorIdAndDayOfWeekIgnoreCase(d.getDoctorId(), day.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Schedule already exists for " + d.getDoctorName() + " on " + day.name());
        }
        s.setDoctor(d);
        s.setDayOfWeek(day.name());
        s.setStartTime(start);
        s.setEndTime(end);
        s.setSlotDurationMinutes(duration);
        s.setActive(r.active() == null ? s.getActive() : r.active());
        return schedules.save(s);
    }
    public void deleteSchedule(Long id) { schedules.delete(schedule(id)); }

    public AvailableSlotsResponse getAvailableSlots(Long doctorId, LocalDate date) {
        Doctor d = doctor(doctorId);
        if (date == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date is required");
        }
        String dayName = date.getDayOfWeek().name();
        if (date.isBefore(LocalDate.now())) {
            return new AvailableSlotsResponse(d.getDoctorId(), d.getDoctorName(), d.getSpecialization(),
                date, dayName, d.getAvailabilityStatus(), false, null, null, null,
                0, 0, 0, "Selected date is in the past", List.of());
        }
        if (!"AVAILABLE".equalsIgnoreCase(d.getAvailabilityStatus())) {
            return new AvailableSlotsResponse(d.getDoctorId(), d.getDoctorName(), d.getSpecialization(),
                date, dayName, d.getAvailabilityStatus(), false, null, null, null,
                0, 0, 0, "Doctor is currently marked " + d.getAvailabilityStatus(), List.of());
        }
        Optional<DoctorSchedule> schedOpt = schedules.findByDoctor_DoctorIdAndDayOfWeekIgnoreCase(doctorId, dayName);
        if (schedOpt.isEmpty() || !Boolean.TRUE.equals(schedOpt.get().getActive())) {
            return new AvailableSlotsResponse(d.getDoctorId(), d.getDoctorName(), d.getSpecialization(),
                date, dayName, d.getAvailabilityStatus(), false, null, null, null,
                0, 0, 0, "No active working schedule configured for " + dayName, List.of());
        }

        DoctorSchedule sched = schedOpt.get();
        int duration = sched.getSlotDurationMinutes() == null ? 30 : sched.getSlotDurationMinutes();
        Set<LocalTime> bookedTimes = appointments.findByDoctor_DoctorIdAndAppointmentDate(doctorId, date).stream()
            .filter(a -> !"CANCELLED".equalsIgnoreCase(a.getStatus()))
            .map(Appointment::getAppointmentTime)
            .collect(Collectors.toSet());

        List<TimeSlotInfo> slots = new ArrayList<>();
        int bookedCount = 0;
        int availableCount = 0;
        LocalTime now = LocalTime.now();
        boolean isToday = date.equals(LocalDate.now());

        LocalTime current = sched.getStartTime();
        while (!current.plusMinutes(duration).isAfter(sched.getEndTime())) {
            boolean isBooked = bookedTimes.contains(current);
            boolean isPast = isToday && current.isBefore(now);
            String status;
            boolean available;
            if (isBooked) {
                status = "BOOKED";
                available = false;
                bookedCount++;
            } else if (isPast) {
                status = "PAST";
                available = false;
            } else {
                status = "AVAILABLE";
                available = true;
                availableCount++;
            }
            slots.add(new TimeSlotInfo(current, available, status));
            current = current.plusMinutes(duration);
        }

        String msg = availableCount > 0
            ? availableCount + " slot(s) available"
            : "No available slots left on " + date;
        return new AvailableSlotsResponse(d.getDoctorId(), d.getDoctorName(), d.getSpecialization(),
            date, dayName, d.getAvailabilityStatus(), true, sched.getStartTime(), sched.getEndTime(),
            duration, slots.size(), bookedCount, availableCount, msg, slots);
    }

    public NextAvailableSlotResponse findNextAvailableSlot(Long doctorId, LocalDate fromDate, int daysToSearch) {
        Doctor d = doctor(doctorId);
        LocalDate start = (fromDate == null || fromDate.isBefore(LocalDate.now())) ? LocalDate.now() : fromDate;
        int maxDays = Math.max(1, Math.min(daysToSearch, 60));

        for (int i = 0; i < maxDays; i++) {
            LocalDate candidate = start.plusDays(i);
            AvailableSlotsResponse resp = getAvailableSlots(doctorId, candidate);
            Optional<TimeSlotInfo> firstOpen = resp.slots().stream().filter(TimeSlotInfo::available).findFirst();
            if (firstOpen.isPresent()) {
                return new NextAvailableSlotResponse(
                    d.getDoctorId(), d.getDoctorName(), d.getSpecialization(),
                    candidate, resp.dayOfWeek(), firstOpen.get().time(), resp.slotDurationMinutes()
                );
            }
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND,
            "No available appointment slots found for " + d.getDoctorName() + " in the next " + maxDays + " day(s)");
    }

    private DayOfWeek parseDayOfWeek(String dayOfWeek) {
        if (dayOfWeek == null || dayOfWeek.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dayOfWeek is required (MONDAY - SUNDAY)");
        }
        try {
            return DayOfWeek.valueOf(dayOfWeek.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid dayOfWeek: " + dayOfWeek + ". Use MONDAY through SUNDAY");
        }
    }

    private void validateScheduleTimes(LocalTime startTime, LocalTime endTime, Integer slotDurationMinutes) {
        if (startTime == null || endTime == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "startTime and endTime are required");
        }
        if (!endTime.isAfter(startTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endTime must be after startTime");
        }
        int duration = slotDurationMinutes == null ? 30 : slotDurationMinutes;
        if (duration < 5 || duration > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "slotDurationMinutes must be between 5 and 180");
        }
        if (Duration.between(startTime, endTime).toMinutes() < duration) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Working hours must fit at least one slot");
        }
    }

    private void mapSchedule(DoctorSchedule s, Doctor d, DayOfWeek day, DoctorScheduleRequest r) {
        s.setDoctor(d);
        s.setDayOfWeek(day.name());
        s.setStartTime(r.startTime());
        s.setEndTime(r.endTime());
        s.setSlotDurationMinutes(r.slotDurationMinutes() == null ? 30 : r.slotDurationMinutes());
        s.setActive(r.active() == null ? true : r.active());
    }
}
