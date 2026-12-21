package com.example.hospital.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "appointments",
       indexes = @Index(name = "idx_doctor_date_time", columnList = "doctor_id, appointment_date, appointment_time"))
@Getter @Setter @NoArgsConstructor
public class Appointment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long appointmentId;
    @ManyToOne(optional = false)
    @JoinColumn(name = "patient_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Patient patient;
    @ManyToOne(optional = false)
    @JoinColumn(name = "doctor_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Doctor doctor;
    private LocalDate appointmentDate;
    private LocalTime appointmentTime;
    @Column(columnDefinition = "TEXT")
    private String reason;
    @Column(length = 30)
    private String status = "BOOKED";
    private LocalDateTime createdAt = LocalDateTime.now();
}
