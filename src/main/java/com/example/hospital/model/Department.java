package com.example.hospital.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "departments")
@Getter @Setter @NoArgsConstructor
public class Department {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long departmentId;
    @Column(nullable = false, length = 100)
    private String departmentName;
    @Column(columnDefinition = "TEXT")
    private String description;
    private Integer floorNumber;
    @Column(length = 20)
    private String departmentStatus = "ACTIVE";
}
