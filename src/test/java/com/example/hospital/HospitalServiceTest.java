package com.example.hospital;

import com.example.hospital.dto.*;
import com.example.hospital.model.*;
import com.example.hospital.repository.*;
import com.example.hospital.service.HospitalService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HospitalServiceTest {

    @Mock private DepartmentRepository departments;
    @Mock private DoctorRepository doctors;
    @Mock private PatientRepository patients;
    @Mock private AppointmentRepository appointments;
    @Mock private MedicalRecordRepository records;
    @Mock private PaymentRepository payments;

    private HospitalService service;

    @BeforeEach
    void setUp() {
        service = new HospitalService(departments, doctors, patients, appointments, records, payments);
    }

    @Test
    void saveDepartment_rejectsBlankAndDuplicateName() {
        ResponseStatusException blankEx = assertThrows(ResponseStatusException.class,
            () -> service.saveDepartment(new DepartmentRequest("   ", "desc", 1, null)));
        assertEquals(HttpStatus.BAD_REQUEST, blankEx.getStatusCode());

        when(departments.existsByDepartmentNameIgnoreCase("Cardiology")).thenReturn(true);
        ResponseStatusException dupEx = assertThrows(ResponseStatusException.class,
            () -> service.saveDepartment(new DepartmentRequest("Cardiology", "desc", 1, null)));
        assertEquals(HttpStatus.CONFLICT, dupEx.getStatusCode());
    }

    @Test
    void updateDepartment_preservesStatusWhenNull() {
        Department existing = new Department();
        existing.setDepartmentId(1L);
        existing.setDepartmentName("Cardiology");
        existing.setDepartmentStatus("ACTIVE");

        when(departments.findById(1L)).thenReturn(Optional.of(existing));
        when(departments.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Department updated = service.updateDepartment(1L,
            new DepartmentRequest("Cardiology", "Updated", 2, null));
        assertEquals("ACTIVE", updated.getDepartmentStatus());
    }

    @Test
    void deleteDepartment_rejectsWhenDoctorsAssigned() {
        Department existing = new Department();
        existing.setDepartmentId(1L);
        when(departments.findById(1L)).thenReturn(Optional.of(existing));
        when(doctors.findByDepartment_DepartmentId(1L)).thenReturn(List.of(new Doctor()));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> service.deleteDepartment(1L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void savePatient_normalizesBlankEmailToNullAndRejectsDuplicateEmail() {
        when(patients.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Patient saved = service.savePatient(new PatientRequest(
            "  Rahul Sharma  ", "   ", "", LocalDate.of(2002, 5, 15), "male", "o+", " "));
        assertEquals("Rahul Sharma", saved.getPatientName());
        assertNull(saved.getEmail());
        assertNull(saved.getPhone());
        assertEquals("MALE", saved.getGender());
        assertEquals("O+", saved.getBloodGroup());
        assertNull(saved.getAddress());

        Patient existing = new Patient();
        existing.setPatientId(99L);
        when(patients.findByEmailIgnoreCase("rahul@gmail.com")).thenReturn(Optional.of(existing));
        ResponseStatusException dupEx = assertThrows(ResponseStatusException.class,
            () -> service.savePatient(new PatientRequest(
                "Another", "rahul@gmail.com", null, null, null, null, null)));
        assertEquals(HttpStatus.CONFLICT, dupEx.getStatusCode());
    }

    @Test
    void saveDoctor_rejectsNullDepartmentIdAndNegativeFee() {
        ResponseStatusException feeEx = assertThrows(ResponseStatusException.class,
            () -> service.saveDoctor(new DoctorRequest(
                "Dr. A", null, null, null, null, -50.0, 1L, null)));
        assertEquals(HttpStatus.BAD_REQUEST, feeEx.getStatusCode());

        ResponseStatusException deptEx = assertThrows(ResponseStatusException.class,
            () -> service.saveDoctor(new DoctorRequest(
                "Dr. A", null, null, null, null, 500.0, null, null)));
        assertEquals(HttpStatus.BAD_REQUEST, deptEx.getStatusCode());
    }

    @Test
    void saveAppointment_requiresTimeAndDetectsClash() {
        Patient p = new Patient();
        p.setPatientId(1L);
        Doctor d = new Doctor();
        d.setDoctorId(2L);
        d.setAvailabilityStatus("AVAILABLE");

        when(patients.findById(1L)).thenReturn(Optional.of(p));
        when(doctors.findById(2L)).thenReturn(Optional.of(d));

        LocalDate tomorrow = LocalDate.now().plusDays(1);
        ResponseStatusException missingTime = assertThrows(ResponseStatusException.class,
            () -> service.saveAppointment(new AppointmentRequest(1L, 2L, tomorrow, null, "Checkup", null)));
        assertEquals(HttpStatus.BAD_REQUEST, missingTime.getStatusCode());

        LocalTime slot = LocalTime.of(10, 30);
        when(appointments.existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTime(2L, tomorrow, slot))
            .thenReturn(true);
        ResponseStatusException clash = assertThrows(ResponseStatusException.class,
            () -> service.saveAppointment(new AppointmentRequest(1L, 2L, tomorrow, slot, "Checkup", null)));
        assertEquals(HttpStatus.CONFLICT, clash.getStatusCode());
    }

    @Test
    void updateRecord_validatesMatchingAppointmentAndDuplicates() {
        Patient p1 = new Patient(); p1.setPatientId(1L);
        Patient p2 = new Patient(); p2.setPatientId(2L);
        Doctor d1 = new Doctor(); d1.setDoctorId(10L);
        Appointment appt = new Appointment();
        appt.setAppointmentId(5L);
        appt.setPatient(p1);
        appt.setDoctor(d1);

        MedicalRecord existing = new MedicalRecord();
        existing.setRecordId(7L);

        when(records.findById(7L)).thenReturn(Optional.of(existing));
        when(appointments.findById(5L)).thenReturn(Optional.of(appt));

        ResponseStatusException mismatch = assertThrows(ResponseStatusException.class,
            () -> service.updateRecord(7L, new MedicalRecordRequest(2L, 10L, 5L, "s", "d", "p", "n")));
        assertEquals(HttpStatus.BAD_REQUEST, mismatch.getStatusCode());

        when(records.existsByAppointment_AppointmentIdAndRecordIdNot(5L, 7L)).thenReturn(true);
        ResponseStatusException dup = assertThrows(ResponseStatusException.class,
            () -> service.updateRecord(7L, new MedicalRecordRequest(1L, 10L, 5L, "s", "d", "p", "n")));
        assertEquals(HttpStatus.CONFLICT, dup.getStatusCode());
    }

    @Test
    void updatePayment_validatesPatientAndConsultationFee() {
        Patient p1 = new Patient(); p1.setPatientId(1L);
        Doctor d1 = new Doctor(); d1.setDoctorId(10L); d1.setConsultationFee(700.0);
        Appointment appt = new Appointment();
        appt.setAppointmentId(5L);
        appt.setPatient(p1);
        appt.setDoctor(d1);

        Payment existing = new Payment();
        existing.setPaymentId(3L);
        existing.setPaymentStatus("PENDING");

        when(payments.findById(3L)).thenReturn(Optional.of(existing));
        when(appointments.findById(5L)).thenReturn(Optional.of(appt));

        ResponseStatusException wrongPatient = assertThrows(ResponseStatusException.class,
            () -> service.updatePayment(3L, new PaymentRequest(2L, 5L, 700.0, "UPI", "PAID")));
        assertEquals(HttpStatus.BAD_REQUEST, wrongPatient.getStatusCode());

        ResponseStatusException wrongFee = assertThrows(ResponseStatusException.class,
            () -> service.updatePayment(3L, new PaymentRequest(1L, 5L, 500.0, "UPI", "PAID")));
        assertEquals(HttpStatus.BAD_REQUEST, wrongFee.getStatusCode());

        when(payments.save(any())).thenAnswer(inv -> inv.getArgument(0));
        Payment updated = service.updatePayment(3L, new PaymentRequest(1L, 5L, 700.0, "upi", "paid"));
        assertEquals("UPI", updated.getPaymentMethod());
        assertEquals("PAID", updated.getPaymentStatus());
    }
}
