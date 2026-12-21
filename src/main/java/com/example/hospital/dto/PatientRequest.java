package com.example.hospital.dto;
import java.time.LocalDate;
public record PatientRequest(String patientName, String email, String phone, LocalDate dateOfBirth,
                             String gender, String bloodGroup, String address) {}
