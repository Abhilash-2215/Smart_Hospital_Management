package com.example.hospital.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "doctors")
@Getter @Setter @NoArgsConstructor
public class Doctor {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long doctorId;
    @Column(nullable = false, length = 100)
    private String doctorName;
    @Column(length = 100, unique = true)
    private String email;
    @Column(length = 15)
    private String phone;
    @Column(length = 100)
    private String specialization;
    @Column(length = 100)
    private String qualification;
    private Double consultationFee;
    @ManyToOne
    @JoinColumn(name = "department_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Department department;
    @Column(length = 20)
    private String availabilityStatus = "AVAILABLE";
}
