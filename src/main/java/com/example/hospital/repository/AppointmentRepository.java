package com.example.hospital.repository;

import com.example.hospital.model.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByPatient_PatientId(Long patientId);
    List<Appointment> findByDoctor_DoctorId(Long doctorId);
    List<Appointment> findByAppointmentDate(java.time.LocalDate date);
    List<Appointment> findByDoctor_DoctorIdAndAppointmentDate(Long doctorId, java.time.LocalDate date);
    boolean existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTime(Long doctorId, java.time.LocalDate date, java.time.LocalTime time);
    boolean existsByDoctor_DoctorIdAndAppointmentDateAndAppointmentTimeAndStatusNotIgnoreCase(Long doctorId, java.time.LocalDate date, java.time.LocalTime time, String status);

}
