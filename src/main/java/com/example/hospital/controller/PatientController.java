package com.example.hospital.controller;
import com.example.hospital.dto.PatientRequest;
import com.example.hospital.model.Patient;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/patients")
@CrossOrigin(origins = "*")
public class PatientController {
    private final HospitalService service;
    public PatientController(HospitalService service) { this.service = service; }
    @PostMapping public Patient create(@RequestBody PatientRequest r) { return service.savePatient(r); }
    @GetMapping public List<Patient> all() { return service.allPatients(); }
    @GetMapping("/{id}") public Patient one(@PathVariable Long id) { return service.patient(id); }
    @PutMapping("/{id}") public Patient update(@PathVariable Long id, @RequestBody PatientRequest r) { return service.updatePatient(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deletePatient(id); }
    @GetMapping("/search") public List<Patient> search(@RequestParam String name) { return service.searchPatients(name); }
    @GetMapping("/phone/{phone}") public Patient byPhone(@PathVariable String phone) { return service.patientByPhone(phone); }
}
