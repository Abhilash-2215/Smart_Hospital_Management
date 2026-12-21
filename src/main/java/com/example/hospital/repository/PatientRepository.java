package com.example.hospital.repository;

import com.example.hospital.model.Patient;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    List<Patient> findByPatientNameContainingIgnoreCase(String name);
    Optional<Patient> findByPhone(String phone);

}
