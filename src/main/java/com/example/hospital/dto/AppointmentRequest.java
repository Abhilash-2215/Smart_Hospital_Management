package com.example.hospital.dto;
import java.time.LocalDate;
import java.time.LocalTime;
public record AppointmentRequest(Long patientId, Long doctorId, LocalDate appointmentDate,
                                  LocalTime appointmentTime, String reason, String status) {}
