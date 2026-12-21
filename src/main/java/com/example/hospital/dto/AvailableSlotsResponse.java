package com.example.hospital.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record AvailableSlotsResponse(
    Long doctorId,
    String doctorName,
    String specialization,
    LocalDate date,
    String dayOfWeek,
    String doctorAvailabilityStatus,
    boolean workingDay,
    LocalTime startTime,
    LocalTime endTime,
    Integer slotDurationMinutes,
    int totalSlots,
    int bookedCount,
    int availableCount,
    String message,
    List<TimeSlotInfo> slots
) {}
