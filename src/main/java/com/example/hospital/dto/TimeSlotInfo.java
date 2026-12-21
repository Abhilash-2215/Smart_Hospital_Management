package com.example.hospital.dto;

import java.time.LocalTime;

public record TimeSlotInfo(
    LocalTime time,
    boolean available,
    String status
) {}
