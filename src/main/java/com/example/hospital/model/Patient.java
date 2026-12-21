package com.example.hospital.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "patients")
@Getter @Setter @NoArgsConstructor
public class Patient {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long patientId;
    @Column(nullable = false, length = 100)
    private String patientName;
    @Column(length = 100, unique = true)
    private String email;
    @Column(length = 15)
    private String phone;
    private LocalDate dateOfBirth;
    @Column(length = 20)
    private String gender;
    @Column(length = 5)
    private String bloodGroup;
    @Column(length = 255)
    private String address;
    private LocalDateTime registeredAt = LocalDateTime.now();
}
