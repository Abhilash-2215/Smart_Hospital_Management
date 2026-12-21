package com.example.hospital.repository;

import com.example.hospital.model.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByPatient_PatientId(Long patientId);
    List<Payment> findByPaymentStatusIgnoreCase(String status);
    List<Payment> findByAppointment_AppointmentId(Long appointmentId);

}
