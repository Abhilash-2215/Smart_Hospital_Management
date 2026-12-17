package com.example.hospital.controller;
import com.example.hospital.dto.MedicalRecordRequest;
import com.example.hospital.model.MedicalRecord;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/medical-records")
@CrossOrigin(origins = "*")
public class MedicalRecordController {
    private final HospitalService service;
    public MedicalRecordController(HospitalService service) { this.service = service; }
    @PostMapping public MedicalRecord create(@RequestBody MedicalRecordRequest r) { return service.saveRecord(r); }
    @GetMapping public List<MedicalRecord> all() { return service.allRecords(); }
    @GetMapping("/{id}") public MedicalRecord one(@PathVariable Long id) { return service.record(id); }
    @PutMapping("/{id}") public MedicalRecord update(@PathVariable Long id, @RequestBody MedicalRecordRequest r) { return service.updateRecord(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deleteRecord(id); }
    @GetMapping("/patient/{id}") public List<MedicalRecord> byPatient(@PathVariable Long id) { return service.patientRecords(id); }
    @GetMapping("/doctor/{id}") public List<MedicalRecord> byDoctor(@PathVariable Long id) { return service.doctorRecords(id); }
}
