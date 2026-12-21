package com.example.hospital.controller;

import com.example.hospital.dto.AvailableSlotsResponse;
import com.example.hospital.dto.DoctorScheduleRequest;
import com.example.hospital.dto.NextAvailableSlotResponse;
import com.example.hospital.model.DoctorSchedule;
import com.example.hospital.service.HospitalService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/schedules")
@CrossOrigin(origins = "*")
public class DoctorScheduleController {
    private final HospitalService service;

    public DoctorScheduleController(HospitalService service) {
        this.service = service;
    }

    @PostMapping
    public DoctorSchedule create(@RequestBody DoctorScheduleRequest r) {
        return service.saveSchedule(r);
    }

    @GetMapping
    public List<DoctorSchedule> all() {
        return service.allSchedules();
    }

    @GetMapping("/{id}")
    public DoctorSchedule one(@PathVariable Long id) {
        return service.schedule(id);
    }

    @PutMapping("/{id}")
    public DoctorSchedule update(@PathVariable Long id, @RequestBody DoctorScheduleRequest r) {
        return service.updateSchedule(id, r);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        service.deleteSchedule(id);
    }

    @GetMapping("/doctor/{doctorId}")
    public List<DoctorSchedule> byDoctor(@PathVariable Long doctorId) {
        return service.schedulesByDoctor(doctorId);
    }

    @GetMapping("/day/{dayOfWeek}")
    public List<DoctorSchedule> byDay(@PathVariable String dayOfWeek) {
        return service.schedulesByDay(dayOfWeek);
    }

    @GetMapping("/doctor/{doctorId}/available-slots")
    public AvailableSlotsResponse availableSlots(
            @PathVariable Long doctorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.getAvailableSlots(doctorId, date == null ? LocalDate.now() : date);
    }

    @GetMapping("/doctor/{doctorId}/next-available")
    public NextAvailableSlotResponse nextAvailable(
            @PathVariable Long doctorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(defaultValue = "14") int days) {
        return service.findNextAvailableSlot(doctorId, fromDate == null ? LocalDate.now() : fromDate, days);
    }
}
