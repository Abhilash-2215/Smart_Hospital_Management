package com.example.hospital.controller;
import com.example.hospital.dto.DoctorRequest;
import com.example.hospital.model.Doctor;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/doctors")
@CrossOrigin(origins = "*")
public class DoctorController {
    private final HospitalService service;
    public DoctorController(HospitalService service) { this.service = service; }
    @PostMapping public Doctor create(@RequestBody DoctorRequest r) { return service.saveDoctor(r); }
    @GetMapping public List<Doctor> all() { return service.allDoctors(); }
    @GetMapping("/{id}") public Doctor one(@PathVariable Long id) { return service.doctor(id); }
    @PutMapping("/{id}") public Doctor update(@PathVariable Long id, @RequestBody DoctorRequest r) { return service.updateDoctor(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deleteDoctor(id); }
    @GetMapping("/department/{id}") public List<Doctor> byDepartment(@PathVariable Long id) { return service.doctorsByDepartment(id); }
    @GetMapping("/specialization/{name}") public List<Doctor> bySpecialization(@PathVariable String name) { return service.doctorsBySpecialization(name); }
    @GetMapping("/available") public List<Doctor> available() { return service.availableDoctors(); }
}
