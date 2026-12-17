package com.example.hospital.controller;
import com.example.hospital.dto.DepartmentRequest;
import com.example.hospital.model.Department;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/departments")
@CrossOrigin(origins = "*")
public class DepartmentController {
    private final HospitalService service;
    public DepartmentController(HospitalService service) { this.service = service; }
    @PostMapping public Department create(@RequestBody DepartmentRequest r) { return service.saveDepartment(r); }
    @GetMapping public List<Department> all() { return service.allDepartments(); }
    @GetMapping("/{id}") public Department one(@PathVariable Long id) { return service.department(id); }
    @PutMapping("/{id}") public Department update(@PathVariable Long id, @RequestBody DepartmentRequest r) { return service.updateDepartment(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deleteDepartment(id); }
}
