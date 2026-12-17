package com.example.hospital.dto;
public record DoctorRequest(String doctorName, String email, String phone, String specialization,
                            String qualification, Double consultationFee, Long departmentId, String availabilityStatus) {}
