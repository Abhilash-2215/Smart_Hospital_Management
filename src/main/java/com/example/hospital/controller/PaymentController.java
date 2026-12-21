package com.example.hospital.controller;
import com.example.hospital.dto.PaymentRequest;
import com.example.hospital.model.Payment;
import com.example.hospital.service.HospitalService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "*")
public class PaymentController {
    private final HospitalService service;
    public PaymentController(HospitalService service) { this.service = service; }
    @PostMapping public Payment create(@RequestBody PaymentRequest r) { return service.savePayment(r); }
    @GetMapping public List<Payment> all() { return service.allPayments(); }
    @GetMapping("/{id}") public Payment one(@PathVariable Long id) { return service.payment(id); }
    @PutMapping("/{id}") public Payment update(@PathVariable Long id, @RequestBody PaymentRequest r) { return service.updatePayment(id, r); }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { service.deletePayment(id); }
    @GetMapping("/patient/{id}") public List<Payment> byPatient(@PathVariable Long id) { return service.patientPayments(id); }
    @GetMapping("/status/{status}") public List<Payment> byStatus(@PathVariable String status) { return service.paymentsByStatus(status); }
    @GetMapping("/appointment/{id}") public List<Payment> byAppointment(@PathVariable Long id) { return service.paymentsByAppointment(id); }
}
