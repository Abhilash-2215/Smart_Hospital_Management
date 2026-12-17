package com.example.hospital.dto;
public record PaymentRequest(Long patientId, Long appointmentId, Double amount,
                             String paymentMethod, String paymentStatus) {}
