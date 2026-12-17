package com.example.hospital.dto;
public record MedicalRecordRequest(Long patientId, Long doctorId, Long appointmentId,
                                   String symptoms, String diagnosis, String prescription, String notes) {}
