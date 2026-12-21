package com.example.hospital.repository;

import com.example.hospital.model.DoctorSchedule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DoctorScheduleRepository extends JpaRepository<DoctorSchedule, Long> {
    List<DoctorSchedule> findByDoctor_DoctorId(Long doctorId);
    Optional<DoctorSchedule> findByDoctor_DoctorIdAndDayOfWeekIgnoreCase(Long doctorId, String dayOfWeek);
    List<DoctorSchedule> findByDayOfWeekIgnoreCaseAndActiveTrue(String dayOfWeek);
    boolean existsByDoctor_DoctorIdAndDayOfWeekIgnoreCase(Long doctorId, String dayOfWeek);
    void deleteByDoctor_DoctorId(Long doctorId);
}
