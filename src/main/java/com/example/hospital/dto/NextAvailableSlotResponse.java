package com.example.hospital.dto;

import java.time.LocalDate;
import java.time.LocalTime;

public record NextAvailableSlotResponse(
    Long doctorId,
    String doctorName,
    String specialization,
    LocalDate date,
    String dayOfWeek,
    LocalTime time,
    Integer slotDurationMinutes
) {}
