package com.example.hospital.controller;
import com.example.hospital.dto.AppointmentRequest;
import com.example.hospital.model.Appointment;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/appointments")
@CrossOrigin(origins = "*")
public class AppointmentController {
    private final HospitalService service;
    public AppointmentController(HospitalService service) { this.service = service; }
    @PostMapping public Appointment create(@RequestBody AppointmentRequest r) { return service.saveAppointment(r); }
    @GetMapping public List<Appointment> all() { return service.allAppointments(); }
    @GetMapping("/{id}") public Appointment one(@PathVariable Long id) { return service.appointment(id); }
    @PutMapping("/{id}") public Appointment update(@PathVariable Long id, @RequestBody AppointmentRequest r) { return service.updateAppointment(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deleteAppointment(id); }
    @GetMapping("/patient/{id}") public List<Appointment> byPatient(@PathVariable Long id) { return service.patientAppointments(id); }
    @GetMapping("/doctor/{id}") public List<Appointment> byDoctor(@PathVariable Long id) { return service.doctorAppointments(id); }
    @GetMapping("/date/{date}") public List<Appointment> byDate(@PathVariable @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate date) { return service.appointmentsByDate(date); }
    @PutMapping("/{id}/status/{status}") public Appointment status(@PathVariable Long id, @PathVariable String status) { return service.updateAppointmentStatus(id, status); }
}
