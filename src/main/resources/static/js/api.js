/* ==========================================================================
   Smart Hospital Management System — REST API Client (api.js)
   Connects to your existing Spring Boot backend (default: http://localhost:8080/api)
   without modifying any existing backend endpoints or database fields.
   ========================================================================== */

(function () {
  const API_KEY = "hms_api_base";
  const ROOMS_KEY = "hms_rooms_local";
  const DISCHARGES_KEY = "hms_discharges_local";
  const STAFF_KEY = "hms_staff_payroll_local";
  const DOC_PAYROLL_KEY = "hms_doctor_payroll_local";
  const SIGNATURES_KEY = "hms_report_signatures_local";

  function getApiBase() {
    const saved = localStorage.getItem(API_KEY);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, "");
    // When served directly by Spring Boot on port 8080, use relative /api
    if (window.location.protocol.startsWith("http") && window.location.port === "8080") {
      return `${window.location.origin}/api`;
    }
    // When opened via VS Code Live Server or file://, target localhost:8080
    return "http://localhost:8080/api";
  }

  function setApiBase(url) {
    if (!url || !url.trim()) {
      localStorage.removeItem(API_KEY);
    } else {
      localStorage.setItem(API_KEY, url.trim().replace(/\/+$/, ""));
    }
  }

  async function request(path, options = {}) {
    const url = `${getApiBase()}${path}`;
    const config = {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    };
    const response = await fetch(url, config);
    if (response.status === 204) return null;

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (!response.ok) {
      const msg = (data && (data.error || data.message)) || `Request failed (${response.status})`;
      throw new Error(msg);
    }
    return data;
  }

  // Update the sidebar connection indicator
  function setConnectionStatus(isOnline, detail = "") {
    const dot = document.getElementById("apiStatusDot");
    const label = document.getElementById("apiStatusLabel");
    const sub = document.getElementById("apiStatusSub");
    if (dot) {
      dot.classList.toggle("online", isOnline);
      dot.classList.toggle("offline", !isOnline);
    }
    if (label) label.textContent = isOnline ? "Backend Connected" : "Backend Offline";
    if (sub) sub.textContent = detail || (isOnline ? getApiBase().replace(/^https?:\/\//, "") : "Start Spring Boot on :8080");
  }

  // Calculate age from YYYY-MM-DD dateOfBirth
  function calculateAge(dateOfBirth) {
    if (!dateOfBirth) return null;
    const dob = new Date(`${dateOfBirth}T00:00:00`);
    if (Number.isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }

  // Local room & discharge tracker (persisted in localStorage because the current
  // MySQL schema does not include dedicated rooms / admissions / discharge tables).
  const DEFAULT_ROOMS = [
    { roomNo: "101", ward: "General Ward", floor: 1, type: "Standard", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "102", ward: "General Ward", floor: 1, type: "Standard", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "103", ward: "Orthopedics", floor: 1, type: "Semi-Private", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "201", ward: "Cardiology", floor: 2, type: "ICU", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "202", ward: "Cardiology", floor: 2, type: "Private", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "203", ward: "Cardiology", floor: 2, type: "Standard", status: "MAINTENANCE", patientId: null, patientName: "" },
    { roomNo: "301", ward: "Neurology", floor: 3, type: "Private", status: "AVAILABLE", patientId: null, patientName: "" },
    { roomNo: "302", ward: "Neurology", floor: 3, type: "ICU", status: "AVAILABLE", patientId: null, patientName: "" }
  ];

  function loadRooms() {
    try {
      const saved = JSON.parse(localStorage.getItem(ROOMS_KEY));
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    localStorage.setItem(ROOMS_KEY, JSON.stringify(DEFAULT_ROOMS));
    return structuredClone ? structuredClone(DEFAULT_ROOMS) : JSON.parse(JSON.stringify(DEFAULT_ROOMS));
  }

  function saveRooms(rooms) {
    localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms));
  }

  function loadDischarges() {
    try {
      const saved = JSON.parse(localStorage.getItem(DISCHARGES_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveDischarges(list) {
    localStorage.setItem(DISCHARGES_KEY, JSON.stringify(list));
  }

  // Local staff & payroll store (since current MySQL schema has no workers/payroll table).
  // Doctors are always pulled live from /api/doctors and merged with salary overrides.
  const DEFAULT_STAFF = [
    { empId: "EMP-101", name: "Priya Menon", role: "Head Nurse", category: "Nurses", department: "Cardiology", phone: "9845011223", email: "priya.nurse@medcare.local", shift: "Morning (07:00–15:00)", joinDate: "2024-03-10", baseSalary: 42000, allowances: 6000, deductions: 2500, status: "PAID" },
    { empId: "EMP-102", name: "Karthik Gowda", role: "Lab Technician", category: "Lab & Pharmacy", department: "Diagnostics", phone: "9845011224", email: "karthik.lab@medcare.local", shift: "General (09:00–17:00)", joinDate: "2024-07-01", baseSalary: 32000, allowances: 4000, deductions: 1800, status: "PENDING" },
    { empId: "EMP-103", name: "Ananya Desai", role: "Chief Pharmacist", category: "Lab & Pharmacy", department: "Pharmacy", phone: "9845011225", email: "ananya.rx@medcare.local", shift: "Morning (08:00–16:00)", joinDate: "2023-11-18", baseSalary: 38000, allowances: 5000, deductions: 2200, status: "PENDING" },
    { empId: "EMP-104", name: "Suresh Bhat", role: "Front Desk Receptionist", category: "Admin", department: "Reception", phone: "9845011226", email: "suresh.desk@medcare.local", shift: "Evening (14:00–22:00)", joinDate: "2025-01-15", baseSalary: 24000, allowances: 3000, deductions: 1200, status: "PAID" },
    { empId: "EMP-105", name: "Ramesh Kumar", role: "Ward Attendant", category: "Support Staff", department: "General Ward", phone: "9845011227", email: "ramesh.ward@medcare.local", shift: "Night (22:00–06:00)", joinDate: "2023-08-22", baseSalary: 19000, allowances: 2500, deductions: 900, status: "PENDING" },
    { empId: "EMP-106", name: "Vikram Shetty", role: "Ambulance Driver", category: "Support Staff", department: "Emergency", phone: "9845011228", email: "vikram.ems@medcare.local", shift: "Rotational", joinDate: "2024-05-05", baseSalary: 22000, allowances: 4500, deductions: 1000, status: "PAID" },
    { empId: "EMP-107", name: "Lakshmi Iyer", role: "Security Supervisor", category: "Support Staff", department: "Security", phone: "9845011229", email: "lakshmi.sec@medcare.local", shift: "Night (20:00–08:00)", joinDate: "2023-04-12", baseSalary: 21000, allowances: 3000, deductions: 950, status: "PENDING" },
    { empId: "EMP-108", name: "Neha Kulkarni", role: "Staff Nurse", category: "Nurses", department: "Neurology", phone: "9845011230", email: "neha.nurse@medcare.local", shift: "Evening (14:00–22:00)", joinDate: "2025-02-01", baseSalary: 34000, allowances: 4500, deductions: 1700, status: "PENDING" }
  ];

  function loadStaff() {
    try {
      const saved = JSON.parse(localStorage.getItem(STAFF_KEY));
      if (Array.isArray(saved)) return saved;
    } catch {}
    localStorage.setItem(STAFF_KEY, JSON.stringify(DEFAULT_STAFF));
    return JSON.parse(JSON.stringify(DEFAULT_STAFF));
  }

  function saveStaff(list) {
    localStorage.setItem(STAFF_KEY, JSON.stringify(list));
  }

  function loadDoctorPayroll() {
    try {
      const saved = JSON.parse(localStorage.getItem(DOC_PAYROLL_KEY));
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  }

  function saveDoctorPayroll(map) {
    localStorage.setItem(DOC_PAYROLL_KEY, JSON.stringify(map));
  }

  function loadSignatures() {
    try {
      const saved = JSON.parse(localStorage.getItem(SIGNATURES_KEY));
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  }

  function saveSignatures(map) {
    localStorage.setItem(SIGNATURES_KEY, JSON.stringify(map));
  }

  // Enrich real backend patients by joining their appointments, medical records, and room assignments
  function enrichPatients(patients = [], appointments = [], records = [], rooms = null) {
    const activeRooms = rooms || loadRooms();
    const discharges = loadDischarges();
    const roomByPatient = new Map();
    activeRooms.forEach(r => {
      if (r.status === "OCCUPIED" && r.patientId != null) {
        roomByPatient.set(Number(r.patientId), r);
      }
    });
    const dischargedSet = new Set(discharges.map(d => Number(d.patientId)));

    return patients.map(p => {
      const pid = Number(p.patientId);
      const patientAppts = appointments
        .filter(a => Number(a.patient?.patientId) === pid)
        .sort((a, b) => `${b.appointmentDate || ""} ${b.appointmentTime || ""}`.localeCompare(`${a.appointmentDate || ""} ${a.appointmentTime || ""}`));
      const patientRecords = records
        .filter(r => Number(r.patient?.patientId) === pid)
        .sort((a, b) => String(b.recordDate || "").localeCompare(String(a.recordDate || "")));

      const latestAppt = patientAppts[0] || null;
      const latestRec = patientRecords[0] || null;
      const assignedRoom = roomByPatient.get(pid) || null;

      const doctorName = latestRec?.doctor?.doctorName || latestAppt?.doctor?.doctorName || "Unassigned";
      const departmentName = latestRec?.doctor?.department?.departmentName || latestAppt?.doctor?.department?.departmentName || "General";
      const disease = latestRec?.diagnosis || latestAppt?.reason || "General Checkup";
      const age = calculateAge(p.dateOfBirth);

      // Determine patient status from real records/room state
      let status = "ACTIVE";
      if (assignedRoom) {
        status = "ADMITTED";
      } else if (dischargedSet.has(pid) || (latestAppt && String(latestAppt.status).toUpperCase() === "COMPLETED")) {
        status = "DISCHARGED";
      } else if (latestAppt && String(latestAppt.status).toUpperCase() === "CANCELLED") {
        status = "INACTIVE";
      }

      return {
        ...p,
        age,
        doctorName,
        departmentName,
        disease,
        status,
        assignedRoom,
        appointments: patientAppts,
        records: patientRecords,
        latestAppointment: latestAppt,
        latestRecord: latestRec
      };
    });
  }

  // Export CSV helper (works for Patients, Appointments, Reports)
  function downloadCSV(filename, headers, rows) {
    const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escapeCell).join(","),
      ...rows.map(row => row.map(escapeCell).join(","))
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // Utility: Format helpers
  function initials(name = "") {
    return name
      .replace(/^Dr\.?\s+/i, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part[0] || "")
      .join("")
      .toUpperCase() || "HP";
  }

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function badgeClass(status = "") {
    const s = String(status).toUpperCase();
    if (["AVAILABLE", "ACTIVE", "CONFIRMED", "PAID"].includes(s)) return "badge-emerald";
    if (["ADMITTED", "OCCUPIED", "BOOKED"].includes(s)) return "badge-blue";
    if (["DISCHARGED", "COMPLETED"].includes(s)) return "badge-purple";
    if (["PENDING", "MAINTENANCE", "ON_LEAVE"].includes(s)) return "badge-amber";
    if (["CANCELLED", "UNAVAILABLE", "INACTIVE"].includes(s)) return "badge-danger";
    return "badge-neutral";
  }

  function formatTime(t = "") {
    return String(t).slice(0, 5) || "—";
  }

  // Public API wrapper mapped to existing Spring Boot controllers
  const HospitalAPI = {
    getApiBase,
    setApiBase,
    setConnectionStatus,
    calculateAge,
    enrichPatients,
    downloadCSV,
    initials,
    todayISO,
    badgeClass,
    formatTime,

    // Patients (existing endpoints)
    patients: {
      getAll: () => request("/patients"),
      getById: (id) => request(`/patients/${id}`),
      create: (payload) => request("/patients", { method: "POST", body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/patients/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
      remove: (id) => request(`/patients/${id}`, { method: "DELETE" }),
      searchByName: (name) => request(`/patients/search?name=${encodeURIComponent(name)}`)
    },

    // Doctors
    doctors: {
      getAll: () => request("/doctors"),
      create: (payload) => request("/doctors", { method: "POST", body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/doctors/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
      remove: (id) => request(`/doctors/${id}`, { method: "DELETE" })
    },

    // Departments
    departments: {
      getAll: () => request("/departments"),
      create: (payload) => request("/departments", { method: "POST", body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/departments/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
      remove: (id) => request(`/departments/${id}`, { method: "DELETE" })
    },

    // Appointments
    appointments: {
      getAll: () => request("/appointments"),
      create: (payload) => request("/appointments", { method: "POST", body: JSON.stringify(payload) }),
      updateStatus: (id, status) => request(`/appointments/${id}/status/${encodeURIComponent(status)}`, { method: "PUT" }),
      remove: (id) => request(`/appointments/${id}`, { method: "DELETE" })
    },

    // Medical Records
    medicalRecords: {
      getAll: () => request("/medical-records"),
      create: (payload) => request("/medical-records", { method: "POST", body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/medical-records/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
      remove: (id) => request(`/medical-records/${id}`, { method: "DELETE" })
    },

    // Payments
    payments: {
      getAll: () => request("/payments"),
      create: (payload) => request("/payments", { method: "POST", body: JSON.stringify(payload) })
    },

    // Doctor Schedules & Smart Slots
    schedules: {
      getAll: () => request("/schedules"),
      create: (payload) => request("/schedules", { method: "POST", body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/schedules/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
      remove: (id) => request(`/schedules/${id}`, { method: "DELETE" }),
      availableSlots: (doctorId, date) => request(`/schedules/doctor/${doctorId}/available-slots?date=${encodeURIComponent(date)}`),
      nextAvailable: (doctorId, fromDate, days = 14) =>
        request(`/schedules/doctor/${doctorId}/next-available?fromDate=${encodeURIComponent(fromDate)}&days=${days}`)
    },

    // Local Staff, Payroll & Digital Signature stores
    staff: {
      getAll: loadStaff,
      saveAll: saveStaff,
      getDoctorOverrides: loadDoctorPayroll,
      saveDoctorOverrides: saveDoctorPayroll,
      reset: () => {
        localStorage.setItem(STAFF_KEY, JSON.stringify(DEFAULT_STAFF));
        localStorage.setItem(DOC_PAYROLL_KEY, JSON.stringify({}));
        return loadStaff();
      }
    },

    signatures: {
      getAll: loadSignatures,
      saveAll: saveSignatures,
      set(recordId, sigObj) {
        const all = loadSignatures();
        all[String(recordId)] = sigObj;
        saveSignatures(all);
      },
      get(recordId) {
        const all = loadSignatures();
        return all[String(recordId)] || null;
      }
    },

    // Local Room & Discharge tracker
    rooms: {
      getAll: loadRooms,
      saveAll: saveRooms,
      reset: () => {
        localStorage.setItem(ROOMS_KEY, JSON.stringify(DEFAULT_ROOMS));
        localStorage.setItem(DISCHARGES_KEY, JSON.stringify([]));
        return loadRooms();
      },
      getDischarges: loadDischarges,
      saveDischarges
    },

    // Load core dashboard bundle in parallel
    async fetchSnapshot() {
      const [departments, doctors, patients, appointments, medicalRecords, payments, schedules] =
        await Promise.all([
          this.departments.getAll(),
          this.doctors.getAll(),
          this.patients.getAll(),
          this.appointments.getAll(),
          this.medicalRecords.getAll(),
          this.payments.getAll(),
          this.schedules.getAll().catch(() => [])
        ]);
      setConnectionStatus(true);
      const rooms = loadRooms();
      return {
        departments,
        doctors,
        patients: enrichPatients(patients, appointments, medicalRecords, rooms),
        rawPatients: patients,
        appointments,
        medicalRecords,
        payments,
        schedules,
        rooms,
        discharges: loadDischarges()
      };
    }
  };

  window.HospitalAPI = HospitalAPI;
})();
