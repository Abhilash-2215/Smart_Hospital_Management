package com.example.hospital.dto;

import java.time.LocalTime;

public record DoctorScheduleRequest(
    Long doctorId,
    String dayOfWeek,
    LocalTime startTime,
    LocalTime endTime,
    Integer slotDurationMinutes,
    Boolean active
) {}
