package com.example.hospital.repository;

import com.example.hospital.model.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    List<Doctor> findByDepartment_DepartmentId(Long departmentId);
    List<Doctor> findBySpecializationIgnoreCase(String name);
    List<Doctor> findByAvailabilityStatusIgnoreCase(String status);
    Optional<Doctor> findByEmailIgnoreCase(String email);

}
