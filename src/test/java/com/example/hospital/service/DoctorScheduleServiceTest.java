package com.example.hospital.service;

import com.example.hospital.dto.AppointmentRequest;
import com.example.hospital.dto.AvailableSlotsResponse;
import com.example.hospital.dto.DoctorScheduleRequest;
import com.example.hospital.dto.NextAvailableSlotResponse;
import com.example.hospital.model.Appointment;
import com.example.hospital.model.Doctor;
import com.example.hospital.model.DoctorSchedule;
import com.example.hospital.model.Patient;
import com.example.hospital.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class DoctorScheduleServiceTest {

    private Map<Long, Doctor> doctorStore;
    private Map<Long, Patient> patientStore;
    private List<DoctorSchedule> scheduleStore;
    private List<Appointment> appointmentStore;
    private long nextScheduleId;
    private long nextAppointmentId;

    private HospitalService service;
    private Doctor doctor;
    private Patient patient;

    @SuppressWarnings("unchecked")
    private <T> T proxy(Class<T> type, InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, handler);
    }

    @BeforeEach
    void setUp() {
        doctorStore = new HashMap<>();
        patientStore = new HashMap<>();
        scheduleStore = new ArrayList<>();
        appointmentStore = new ArrayList<>();
        nextScheduleId = 1L;
        nextAppointmentId = 1L;

        doctor = new Doctor();
        doctor.setDoctorId(1L);
        doctor.setDoctorName("Dr. Arun Kumar");
        doctor.setSpecialization("Cardiologist");
        doctor.setAvailabilityStatus("AVAILABLE");
        doctorStore.put(1L, doctor);

        patient = new Patient();
        patient.setPatientId(1L);
        patient.setPatientName("Rahul Sharma");
        patientStore.put(1L, patient);

        DepartmentRepository departments = proxy(DepartmentRepository.class, (p, m, a) -> null);
        MedicalRecordRepository records = proxy(MedicalRecordRepository.class, (p, m, a) -> null);
        PaymentRepository payments = proxy(PaymentRepository.class, (p, m, a) -> null);

        DoctorRepository doctors = proxy(DoctorRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findById" -> Optional.ofNullable(doctorStore.get((Long) a[0]));
            case "findAll" -> List.copyOf(doctorStore.values());
            default -> throw new UnsupportedOperationException(m.getName());
        });

        PatientRepository patients = proxy(PatientRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findById" -> Optional.ofNullable(patientStore.get((Long) a[0]));
            case "findAll" -> List.copyOf(patientStore.values());
            default -> throw new UnsupportedOperationException(m.getName());
        });

        DoctorScheduleRepository schedules = proxy(DoctorScheduleRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findAll" -> List.copyOf(scheduleStore);
            case "findById" -> scheduleStore.stream()
                .filter(s -> Objects.equals(s.getScheduleId(), a[0]))
                .findFirst();
            case "findByDoctor_DoctorId" -> scheduleStore.stream()
                .filter(s -> Objects.equals(s.getDoctor().getDoctorId(), a[0]))
                .toList();
            case "findByDoctor_DoctorIdAndDayOfWeekIgnoreCase" -> scheduleStore.stream()
                .filter(s -> Objects.equals(s.getDoctor().getDoctorId(), a[0])
                    && s.getDayOfWeek().equalsIgnoreCase((String) a[1]))
                .findFirst();
            case "findByDayOfWeekIgnoreCaseAndActiveTrue" -> scheduleStore.stream()
                .filter(s -> s.getDayOfWeek().equalsIgnoreCase((String) a[0])
                    && Boolean.TRUE.equals(s.getActive()))
                .toList();
            case "existsByDoctor_DoctorIdAndDayOfWeekIgnoreCase" -> scheduleStore.stream()
                .anyMatch(s -> Objects.equals(s.getDoctor().getDoctorId(), a[0])
                    && s.getDayOfWeek().equalsIgnoreCase((String) a[1]));
            case "save" -> {
                DoctorSchedule s = (DoctorSchedule) a[0];
                if (s.getScheduleId() == null) {
                    s.setScheduleId(nextScheduleId++);
                    scheduleStore.add(s);
                }
                yield s;
            }
            case "delete" -> {
                scheduleStore.remove((DoctorSchedule) a[0]);
                yield null;
            }
            case "deleteByDoctor_DoctorId" -> {
                scheduleStore.removeIf(s -> Objects.equals(s.getDoctor().getDoctorId(), a[0]));
                yield null;
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });

        AppointmentRepository appointments = proxy(AppointmentRepository.class, (p, m, a) -> switch (m.getName()) {
            case "findAll" -> List.copyOf(appointmentStore);
            case "findById" -> appointmentStore.stream()
                .filter(ap -> Objects.equals(ap.getAppointmentId(), a[0]))
                .findFirst();
            case "findByDoctor_DoctorIdAndAppointmentDate" -> appointmentStore.stream()
                .filter(ap -> Objects.equals(ap.getDoctor().getDoctorId(), a[0])
                    && Objects.equals(ap.getAppointmentDate(), a[1]))
                .toList();
            case "existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNotIgnoreCase" ->
                appointmentStore.stream().anyMatch(ap ->
                    Objects.equals(ap.getDoctor().getDoctorId(), a[0])
                    && Objects.equals(ap.getAppointmentDate(), a[1])
                    && Objects.equals(ap.getAppointmentTime(), a[2])
                    && !ap.getStatus().equalsIgnoreCase((String) a[3]));
            case "save" -> {
                Appointment ap = (Appointment) a[0];
                if (ap.getAppointmentId() == null) {
                    ap.setAppointmentId(nextAppointmentId++);
                    appointmentStore.add(ap);
                }
                yield ap;
            }
            default -> throw new UnsupportedOperationException(m.getName());
        });

        service = new HospitalService(departments, doctors, patients, appointments, records, payments, schedules);
    }

    private LocalDate nextWeekday(DayOfWeek target) {
        LocalDate d = LocalDate.now().plusDays(1);
        while (d.getDayOfWeek() != target) {
            d = d.plusDays(1);
        }
        return d;
    }

    private DoctorSchedule addSchedule(String day, LocalTime start, LocalTime end, int duration, boolean active) {
        DoctorSchedule s = new DoctorSchedule();
        s.setScheduleId(nextScheduleId++);
        s.setDoctor(doctor);
        s.setDayOfWeek(day);
        s.setStartTime(start);
        s.setEndTime(end);
        s.setSlotDurationMinutes(duration);
        s.setActive(active);
        scheduleStore.add(s);
        return s;
    }

    private void addAppointment(LocalDate date, LocalTime time, String status) {
        Appointment ap = new Appointment();
        ap.setAppointmentId(nextAppointmentId++);
        ap.setDoctor(doctor);
        ap.setPatient(patient);
        ap.setAppointmentDate(date);
        ap.setAppointmentTime(time);
        ap.setStatus(status);
        appointmentStore.add(ap);
    }

    @Test
    void saveScheduleNormalizesDayAndPersists() {
        DoctorSchedule result = service.saveSchedule(
            new DoctorScheduleRequest(1L, "monday", LocalTime.of(9, 0), LocalTime.of(13, 0), 30, true)
        );
        assertEquals("MONDAY", result.getDayOfWeek());
        assertEquals(30, result.getSlotDurationMinutes());
        assertTrue(result.getActive());
        assertNotNull(result.getScheduleId());
    }

    @Test
    void saveScheduleRejectsDuplicateDayForDoctor() {
        addSchedule("MONDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
            service.saveSchedule(new DoctorScheduleRequest(1L, "MONDAY", LocalTime.of(14, 0), LocalTime.of(17, 0), 30, true))
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void saveScheduleRejectsInvalidTimeRangeAndDuration() {
        ResponseStatusException badRange = assertThrows(ResponseStatusException.class, () ->
            service.saveSchedule(new DoctorScheduleRequest(1L, "TUESDAY", LocalTime.of(14, 0), LocalTime.of(10, 0), 30, true))
        );
        assertEquals(HttpStatus.BAD_REQUEST, badRange.getStatusCode());

        ResponseStatusException badDuration = assertThrows(ResponseStatusException.class, () ->
            service.saveSchedule(new DoctorScheduleRequest(1L, "TUESDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 2, true))
        );
        assertEquals(HttpStatus.BAD_REQUEST, badDuration.getStatusCode());
    }

    @Test
    void availableSlotsMarksBookedAndIgnoresCancelled() {
        LocalDate monday = nextWeekday(DayOfWeek.MONDAY);
        addSchedule("MONDAY", LocalTime.of(9, 0), LocalTime.of(11, 0), 30, true);
        addAppointment(monday, LocalTime.of(9, 30), "BOOKED");
        addAppointment(monday, LocalTime.of(10, 0), "CANCELLED");

        AvailableSlotsResponse response = service.getAvailableSlots(1L, monday);

        assertTrue(response.workingDay());
        assertEquals(4, response.totalSlots());
        assertEquals(1, response.bookedCount());
        assertEquals(3, response.availableCount());
        assertEquals("BOOKED", response.slots().get(1).status());
        assertEquals("AVAILABLE", response.slots().get(2).status());
    }

    @Test
    void findNextAvailableSkipsInactiveAndFullDays() {
        LocalDate monday = nextWeekday(DayOfWeek.MONDAY);
        LocalDate tuesday = monday.plusDays(1);
        addSchedule("MONDAY", LocalTime.of(9, 0), LocalTime.of(10, 0), 30, false);
        addSchedule("TUESDAY", LocalTime.of(10, 0), LocalTime.of(11, 0), 30, true);
        addAppointment(tuesday, LocalTime.of(10, 0), "CONFIRMED");

        NextAvailableSlotResponse next = service.findNextAvailableSlot(1L, monday, 5);

        assertEquals(tuesday, next.date());
        assertEquals("TUESDAY", next.dayOfWeek());
        assertEquals(LocalTime.of(10, 30), next.time());
    }

    @Test
    void bookAppointmentEnforcesWorkingHoursAndSlotAlignment() {
        LocalDate wednesday = nextWeekday(DayOfWeek.WEDNESDAY);
        addSchedule("WEDNESDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);

        ResponseStatusException outside = assertThrows(ResponseStatusException.class, () ->
            service.saveAppointment(new AppointmentRequest(1L, 1L, wednesday, LocalTime.of(13, 0), "Checkup", "BOOKED"))
        );
        assertEquals(HttpStatus.BAD_REQUEST, outside.getStatusCode());

        ResponseStatusException misaligned = assertThrows(ResponseStatusException.class, () ->
            service.saveAppointment(new AppointmentRequest(1L, 1L, wednesday, LocalTime.of(9, 15), "Checkup", "BOOKED"))
        );
        assertEquals(HttpStatus.BAD_REQUEST, misaligned.getStatusCode());
    }

    @Test
    void bookAppointmentRejectsInactiveDay() {
        LocalDate sunday = nextWeekday(DayOfWeek.SUNDAY);
        addSchedule("SUNDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
            service.saveAppointment(new AppointmentRequest(1L, 1L, sunday, LocalTime.of(10, 0), "Checkup", "BOOKED"))
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void bookAppointmentAllowsRebookingCancelledSlotAndBlocksActiveConflict() {
        LocalDate thursday = nextWeekday(DayOfWeek.THURSDAY);
        addSchedule("THURSDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);
        addAppointment(thursday, LocalTime.of(10, 0), "CANCELLED");

        Appointment rebooked = service.saveAppointment(
            new AppointmentRequest(1L, 1L, thursday, LocalTime.of(10, 0), "Follow-up", "BOOKED")
        );
        assertEquals(LocalTime.of(10, 0), rebooked.getAppointmentTime());
        assertEquals("BOOKED", rebooked.getStatus());

        ResponseStatusException conflict = assertThrows(ResponseStatusException.class, () ->
            service.saveAppointment(new AppointmentRequest(1L, 1L, thursday, LocalTime.of(10, 0), "Duplicate", "BOOKED"))
        );
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
    }

    @Test
    void schedulesByDoctorAreSortedMondayToSunday() {
        addSchedule("FRIDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);
        addSchedule("MONDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);
        addSchedule("WEDNESDAY", LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);

        List<DoctorSchedule> list = service.schedulesByDoctor(1L);
        assertEquals(List.of("MONDAY", "WEDNESDAY", "FRIDAY"),
            list.stream().map(DoctorSchedule::getDayOfWeek).toList());
    }
}
