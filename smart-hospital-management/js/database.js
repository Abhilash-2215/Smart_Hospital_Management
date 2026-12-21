/* ==========================================================================
   Smart Hospital Management System — Centralized Database & Shared UI (js/database.js)
   Persists all demo data in LocalStorage so Patient, Admin, and Doctor portals
   stay 100% synchronized across page refreshes and tabs.
   Structured cleanly with async Fetch-API-ready wrappers for Spring Boot migration.
   ========================================================================== */

(function () {
  const DB_KEY = "shm_portal_db_v1";
  const SESSION_KEY = "shm_portal_session_v1";
  const THEME_KEY = "shm_portal_theme_v1";

  function todayOffset(days = 0) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultData() {
    return {
      settings: {
        hospitalName: "MedCare SmartHMS",
        address: "42 Healthcare Avenue, Mysuru, Karnataka",
        phone: "+91 821 400 2200",
        email: "support@medcare-hms.local",
        currency: "₹"
      },
      departments: [
        { id: "DEPT-1", name: "Cardiology", floor: 2, description: "Heart & vascular diagnostics and care", status: "ACTIVE" },
        { id: "DEPT-2", name: "Neurology", floor: 3, description: "Brain, spine & nerve disorders", status: "ACTIVE" },
        { id: "DEPT-3", name: "Orthopedics", floor: 1, description: "Bone, joint & sports injury recovery", status: "ACTIVE" },
        { id: "DEPT-4", name: "Pediatrics", floor: 2, description: "Infant, child & adolescent medicine", status: "ACTIVE" }
      ],
      doctors: [
        {
          id: "DOC-1", name: "Dr. Arun Kumar", email: "arun@medcare.local", password: "Password@123", role: "doctor",
          departmentId: "DEPT-1", specialization: "Cardiologist", qualification: "MBBS, MD, DM",
          experience: 14, fee: 800, phone: "9876543210", photo: "assets/images/doc-arun.jpg",
          status: "ACTIVE", available: true,
          workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
          slots: ["09:00", "09:30", "10:00", "10:30", "11:00", "14:00", "14:30", "15:00", "16:00"],
          holidays: [todayOffset(12)]
        },
        {
          id: "DOC-2", name: "Dr. Meera Rao", email: "meera@medcare.local", password: "Password@123", role: "doctor",
          departmentId: "DEPT-2", specialization: "Neurologist", qualification: "MBBS, MD, DM",
          experience: 11, fee: 950, phone: "9876543212", photo: "assets/images/doc-meera.jpg",
          status: "ACTIVE", available: true,
          workingDays: ["Mon", "Tue", "Thu", "Fri", "Sat"],
          slots: ["09:30", "10:00", "10:30", "11:30", "12:00", "15:00", "15:30", "16:30"],
          holidays: []
        },
        {
          id: "DOC-3", name: "Dr. Vikram Joshi", email: "vikram@medcare.local", password: "Password@123", role: "doctor",
          departmentId: "DEPT-3", specialization: "Orthopedic Surgeon", qualification: "MBBS, MS (Ortho)",
          experience: 9, fee: 700, phone: "9876543214", photo: "assets/images/doc-vikram.jpg",
          status: "ACTIVE", available: true,
          workingDays: ["Mon", "Wed", "Thu", "Fri", "Sat"],
          slots: ["10:00", "10:30", "11:00", "11:30", "14:00", "15:00", "15:30"],
          holidays: []
        },
        {
          id: "DOC-4", name: "Dr. Priya Nair", email: "priya@medcare.local", password: "Password@123", role: "doctor",
          departmentId: "DEPT-4", specialization: "Pediatrician", qualification: "MBBS, DCH, MD",
          experience: 8, fee: 600, phone: "9876543216", photo: "assets/images/doc-meera.jpg",
          status: "ACTIVE", available: true,
          workingDays: ["Tue", "Wed", "Thu", "Fri", "Sat"],
          slots: ["09:00", "09:30", "10:00", "11:00", "16:00", "16:30", "17:00"],
          holidays: []
        }
      ],
      patients: [
        {
          id: "PAT-101", name: "Rahul Sharma", email: "rahul@patient.local", password: "Password@123", role: "patient",
          phone: "9876501111", dob: "1998-05-15", gender: "Male", bloodGroup: "O+",
          address: "18 Vijayanagar, Mysuru", emergencyContact: "Anita Sharma (9876501110)",
          medicalHistory: "Mild seasonal asthma, no known drug allergies.", status: "ACTIVE",
          createdAt: todayOffset(-45)
        },
        {
          id: "PAT-102", name: "Sneha Patel", email: "sneha@patient.local", password: "Password@123", role: "patient",
          phone: "9876502222", dob: "1992-11-04", gender: "Female", bloodGroup: "A+",
          address: "72 Indiranagar, Bengaluru", emergencyContact: "Rohan Patel (9876502220)",
          medicalHistory: "Migraine history since 2021.", status: "ACTIVE",
          createdAt: todayOffset(-30)
        },
        {
          id: "PAT-103", name: "Arjun Verma", email: "arjun@patient.local", password: "Password@123", role: "patient",
          phone: "9876503333", dob: "1985-08-22", gender: "Male", bloodGroup: "B+",
          address: "105 Saraswathipuram, Mysuru", emergencyContact: "Kavya Verma (9876503330)",
          medicalHistory: "Recovering from knee ligament sprain.", status: "ACTIVE",
          createdAt: todayOffset(-18)
        }
      ],
      admins: [
        {
          id: "ADM-1", name: "Admin Control Desk", email: "admin@medcare.local", password: "Password@123",
          role: "admin", phone: "9800000001", title: "Hospital Operations Director"
        }
      ],
      appointments: [
        {
          id: "APP-1001", patientId: "PAT-101", doctorId: "DOC-1", departmentId: "DEPT-1",
          date: todayOffset(0), time: "10:00", symptoms: "Periodic chest tightness after climbing stairs",
          reason: "Cardiac consultation", status: "APPROVED", rejectionReason: "",
          createdAt: todayOffset(-2)
        },
        {
          id: "APP-1002", patientId: "PAT-102", doctorId: "DOC-2", departmentId: "DEPT-2",
          date: todayOffset(1), time: "10:30", symptoms: "Recurring unilateral headache with sensitivity to light",
          reason: "Migraine follow-up", status: "PENDING", rejectionReason: "",
          createdAt: todayOffset(-1)
        },
        {
          id: "APP-1003", patientId: "PAT-103", doctorId: "DOC-3", departmentId: "DEPT-3",
          date: todayOffset(-3), time: "11:00", symptoms: "Right knee swelling after morning jog",
          reason: "Orthopedic assessment", status: "COMPLETED", rejectionReason: "",
          createdAt: todayOffset(-6)
        },
        {
          id: "APP-1004", patientId: "PAT-101", doctorId: "DOC-2", departmentId: "DEPT-2",
          date: todayOffset(-8), time: "15:00", symptoms: "Dizziness and poor sleep quality",
          reason: "Routine checkup", status: "COMPLETED", rejectionReason: "",
          createdAt: todayOffset(-11)
        },
        {
          id: "APP-1005", patientId: "PAT-103", doctorId: "DOC-1", departmentId: "DEPT-1",
          date: todayOffset(3), time: "14:00", symptoms: "Blood pressure fluctuation",
          reason: "Hypertension review", status: "PENDING", rejectionReason: "",
          createdAt: todayOffset(0)
        },
        {
          id: "APP-1006", patientId: "PAT-102", doctorId: "DOC-3", departmentId: "DEPT-3",
          date: todayOffset(-5), time: "15:30", symptoms: "Wrist discomfort from typing",
          reason: "Ergonomic check", status: "REJECTED", rejectionReason: "Doctor unavailable due to emergency surgery; please book next week.",
          createdAt: todayOffset(-7)
        }
      ],
      medicalRecords: [
        {
          id: "MR-2001", appointmentId: "APP-1003", patientId: "PAT-103", doctorId: "DOC-3",
          date: todayOffset(-3), diagnosis: "Grade 1 Medial Knee Ligament Sprain",
          prescription: "Ibuprofen 400mg twice daily after food (5 days)\nTopical diclofenac gel thrice daily\nIce pack 15 mins twice daily",
          notes: "Avoid running for 2 weeks. Use knee brace while walking. Review physiotherapy progress.",
          labTests: ["Right Knee X-Ray (Normal)", "Vitamin D3 Screening (Ordered)"],
          followUpDate: todayOffset(11)
        },
        {
          id: "MR-2002", appointmentId: "APP-1004", patientId: "PAT-101", doctorId: "DOC-2",
          date: todayOffset(-8), diagnosis: "Mild Vestibular Fatigue & Dehydration",
          prescription: "ORS Electrolyte sachets daily (5 days)\nMagnesium Glycinate 200mg at night (14 days)",
          notes: "Maintain 2.5L water intake daily and regular sleep schedule.",
          labTests: ["Complete Blood Count (Normal)", "Fasting Glucose: 92 mg/dL"],
          followUpDate: todayOffset(22)
        }
      ],
      bills: [
        {
          id: "BILL-3001", appointmentId: "APP-1003", patientId: "PAT-103",
          date: todayOffset(-3), consultationFee: 700, labFee: 650, medicineFee: 380,
          total: 1730, status: "PAID", paymentMethod: "UPI", paidAt: todayOffset(-2),
          receiptNo: "RCP-90031", notes: "Orthopedic consultation + X-Ray + meds"
        },
        {
          id: "BILL-3002", appointmentId: "APP-1004", patientId: "PAT-101",
          date: todayOffset(-8), consultationFee: 950, labFee: 850, medicineFee: 420,
          total: 2220, status: "UNPAID", paymentMethod: "", paidAt: "",
          receiptNo: "", notes: "Neurology checkup + CBC + supplements"
        }
      ],
      rooms: [
        { id: "RM-101", roomNo: "101", ward: "General Ward", type: "Standard", floor: 1, rate: 1500, status: "AVAILABLE" },
        { id: "RM-201", roomNo: "201", ward: "Cardiology", type: "ICU", floor: 2, rate: 6500, status: "OCCUPIED" },
        { id: "RM-202", roomNo: "202", ward: "Cardiology", type: "Private", floor: 2, rate: 3800, status: "AVAILABLE" },
        { id: "RM-301", roomNo: "301", ward: "Neurology", type: "Semi-Private", floor: 3, rate: 2600, status: "AVAILABLE" },
        { id: "RM-302", roomNo: "302", ward: "Neurology", type: "ICU", floor: 3, rate: 6500, status: "MAINTENANCE" }
      ],
      services: [
        { id: "SRV-1", name: "24/7 Emergency & Trauma", dept: "Emergency", charge: 1200, status: "ACTIVE" },
        { id: "SRV-2", name: "Digital ECG & Echocardiogram", dept: "Cardiology", charge: 1500, status: "ACTIVE" },
        { id: "SRV-3", name: "MRI & CT Brain Imaging", dept: "Neurology", charge: 5200, status: "ACTIVE" },
        { id: "SRV-4", name: "Complete Pathology Lab", dept: "Diagnostics", charge: 850, status: "ACTIVE" }
      ],
      staff: [
        { id: "STF-1", name: "Kavitha Menon", role: "Head Nurse", dept: "Cardiology", phone: "9845112201", shift: "Morning", salary: 44000, status: "ACTIVE" },
        { id: "STF-2", name: "Deepak Gowda", role: "Lab Technician", dept: "Diagnostics", phone: "9845112202", shift: "General", salary: 32000, status: "ACTIVE" },
        { id: "STF-3", name: "Ritu Sharma", role: "Pharmacist", dept: "Pharmacy", phone: "9845112203", shift: "Evening", salary: 36000, status: "ACTIVE" },
        { id: "STF-4", name: "Mahesh Kumar", role: "Front Desk Officer", dept: "Admin", phone: "9845112204", shift: "Morning", salary: 26000, status: "ACTIVE" }
      ],
      announcements: [
        { id: "ANN-1", title: "Annual Health Camp", message: "Free cardiac & diabetes screening every Saturday from 8 AM to 1 PM.", audience: "ALL", date: todayOffset(-1) },
        { id: "ANN-2", title: "New MRI Upgrade Complete", message: "3T MRI suite on Floor 3 is now open for neurology bookings.", audience: "STAFF", date: todayOffset(-4) }
      ],
      notifications: [
        { id: "NTF-1", targetRole: "admin", targetId: "ADM-1", title: "New Appointment Request", message: "Sneha Patel requested Dr. Meera Rao (APP-1002).", read: false, date: new Date().toISOString() },
        { id: "NTF-2", targetRole: "admin", targetId: "ADM-1", title: "New Appointment Request", message: "Arjun Verma requested Dr. Arun Kumar (APP-1005).", read: false, date: new Date().toISOString() },
        { id: "NTF-3", targetRole: "patient", targetId: "PAT-101", title: "Appointment Approved", message: "Your visit with Dr. Arun Kumar today at 10:00 is approved.", read: false, date: new Date().toISOString() },
        { id: "NTF-4", targetRole: "patient", targetId: "PAT-101", title: "Unpaid Bill Reminder", message: "Bill BILL-3002 (₹2,220) is pending payment.", read: false, date: new Date().toISOString() },
        { id: "NTF-5", targetRole: "doctor", targetId: "DOC-1", title: "Today's Consultation Ready", message: "Rahul Sharma is scheduled for 10:00 (APP-1001).", read: false, date: new Date().toISOString() }
      ],
      scheduleRequests: []
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.doctors) && Array.isArray(parsed.patients)) {
          return parsed;
        }
      }
    } catch {}
    const fresh = defaultData();
    save(fresh);
    return fresh;
  }

  function save(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function reset() {
    const fresh = defaultData();
    save(fresh);
    return fresh;
  }

  function uid(prefix) {
    return `${prefix}-${Math.floor(1000 + Math.random() * 8999)}`;
  }

  function notify(targetRole, targetId, title, message) {
    const db = load();
    db.notifications.unshift({
      id: uid("NTF"),
      targetRole,
      targetId: targetId || "ALL",
      title,
      message,
      read: false,
      date: new Date().toISOString()
    });
    save(db);
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  function setSession(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function requireRole(expectedRole) {
    const session = getSession();
    if (!session || session.role !== expectedRole) {
      window.location.href = `login.html?role=${encodeURIComponent(expectedRole)}`;
      return null;
    }
    return session;
  }

  // Cross-dashboard UI helpers
  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(num) {
    return `₹${(Number(num) || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  }

  function initials(name = "") {
    return name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase() || "HM";
  }

  function badgeClass(status = "") {
    const s = String(status).toUpperCase();
    return `badge-${s.toLowerCase()}`;
  }

  function showToast(title, message = "", type = "info") {
    let box = document.getElementById("toastContainer");
    if (!box) {
      box = document.createElement("div");
      box.id = "toastContainer";
      box.className = "toast-container";
      document.body.appendChild(box);
    }
    const icons = { success: "fa-check", error: "fa-xmark", warning: "fa-triangle-exclamation", info: "fa-info" };
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.innerHTML = `
      <div class="toast-icon"><i class="fa-solid ${icons[type] || "fa-info"}"></i></div>
      <div><strong>${escapeHtml(title)}</strong>${message ? `<p>${escapeHtml(message)}</p>` : ""}</div>
      <div class="toast-bar"></div>
    `;
    box.appendChild(t);
    setTimeout(() => { t.classList.add("leaving"); setTimeout(() => t.remove(), 250); }, 3600);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.add("open"); document.body.style.overflow = "hidden"; }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove("open");
      if (!document.querySelector(".modal-overlay.open")) document.body.style.overflow = "";
    }
  }

  function confirmDialog(title, message, onConfirm, confirmLabel = "Confirm", isDanger = false) {
    let overlay = document.getElementById("hmsConfirmModal");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "hmsConfirmModal";
      overlay.className = "modal-overlay";
      overlay.innerHTML = `
        <div class="modal modal-sm">
          <div class="modal-header">
            <div><h3 id="confirmModalTitle">Confirm</h3><p id="confirmModalSub">Please review before continuing</p></div>
            <button class="icon-btn" type="button" onclick="HMSUI.closeModal('hmsConfirmModal')"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <p id="confirmModalMsg" style="margin:0;color:var(--text-secondary);font-size:0.9rem;"></p>
          <div class="modal-footer">
            <button class="btn btn-secondary" type="button" onclick="HMSUI.closeModal('hmsConfirmModal')">Cancel</button>
            <button class="btn btn-primary" id="confirmModalActionBtn" type="button">Confirm</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.addEventListener("click", (e) => { if (e.target === overlay) closeModal("hmsConfirmModal"); });
    }
    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmModalMsg").textContent = message;
    const btn = document.getElementById("confirmModalActionBtn");
    btn.textContent = confirmLabel;
    btn.className = `btn ${isDanger ? "btn-danger" : "btn-primary"}`;
    btn.onclick = () => { closeModal("hmsConfirmModal"); onConfirm && onConfirm(); };
    openModal("hmsConfirmModal");
  }

  function animateCounter(el, target, prefix = "", suffix = "") {
    if (!el) return;
    const end = Number(target) || 0;
    const start = Number(el.dataset.val || 0);
    el.dataset.val = end;
    const t0 = performance.now();
    function tick(now) {
      const p = Math.min((now - t0) / 550, 1);
      const val = Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3)));
      el.textContent = `${prefix}${val.toLocaleString("en-IN")}${suffix}`;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function exportCSV(filename, headers, rows) {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast("CSV exported", `${filename} downloaded.`, "success");
  }

  function printArea(elementId) {
    document.querySelectorAll(".print-area").forEach(el => el.classList.remove("print-area"));
    const el = document.getElementById(elementId);
    if (!el) return;
    el.classList.add("print-area");
    window.print();
    setTimeout(() => el.classList.remove("print-area"), 400);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    document.querySelectorAll("[data-theme-toggle] i").forEach(ic => {
      ic.className = theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
    });
    window.dispatchEvent(new CustomEvent("hms:theme", { detail: { theme } }));
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  }

  function initSharedUI() {
    applyTheme(localStorage.getItem(THEME_KEY) || "light");

    document.querySelectorAll("[data-theme-toggle]").forEach(btn => btn.addEventListener("click", toggleTheme));
    document.querySelectorAll("[data-sidebar-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (window.innerWidth <= 900) {
          document.body.classList.toggle("sidebar-mobile-open");
          document.getElementById("sidebarBackdrop")?.classList.toggle("open");
        } else {
          document.body.classList.toggle("sidebar-collapsed");
        }
      });
    });
    document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
      document.body.classList.remove("sidebar-mobile-open");
      document.getElementById("sidebarBackdrop")?.classList.remove("open");
    });

    // Notification dropdown
    const bell = document.getElementById("notifBellBtn");
    const panel = document.getElementById("notifPanel");
    if (bell && panel) {
      bell.addEventListener("click", (e) => {
        e.stopPropagation();
        panel.classList.toggle("open");
        bell.classList.remove("ringing");
      });
      document.addEventListener("click", (e) => {
        if (!panel.contains(e.target) && !bell.contains(e.target)) panel.classList.remove("open");
      });
    }

    // Live clock
    const clock = document.getElementById("liveClock");
    if (clock) {
      const renderClock = () => {
        const d = new Date();
        clock.textContent = d.toLocaleDateString(undefined, { weekday: "short", day: "2-digit", month: "short" }) +
          " • " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      };
      renderClock();
      setInterval(renderClock, 1000);
    }

    // Modal backdrop & Esc key
    document.querySelectorAll(".modal-overlay").forEach(ov => {
      ov.addEventListener("click", (e) => { if (e.target === ov) closeModal(ov.id); });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay.open").forEach(m => closeModal(m.id));
        panel?.classList.remove("open");
      }
    });
  }

  function renderNotifications(role, userId) {
    const db = load();
    const list = db.notifications.filter(n => n.targetRole === role && (n.targetId === userId || n.targetId === "ALL"));
    const unread = list.filter(n => !n.read).length;
    const badge = document.getElementById("notifCount");
    const bell = document.getElementById("notifBellBtn");
    const box = document.getElementById("notifList");
    if (badge) { badge.textContent = unread; badge.classList.toggle("hidden", unread === 0); }
    if (bell) bell.classList.toggle("ringing", unread > 0);
    if (box) {
      box.innerHTML = list.length ? list.slice(0, 12).map(n => `
        <div class="notif-item ${n.read ? "" : "unread"}">
          <i class="fa-solid fa-bell" style="color:var(--primary);margin-top:3px;"></i>
          <div><strong>${escapeHtml(n.title)}</strong><div>${escapeHtml(n.message)}</div><small>${new Date(n.date).toLocaleString()}</small></div>
        </div>
      `).join("") : `<p class="muted" style="text-align:center;padding:16px;font-size:0.82rem;">No notifications yet.</p>`;
    }
    return { list, unread };
  }

  function markAllNotifsRead(role, userId) {
    const db = load();
    db.notifications.forEach(n => {
      if (n.targetRole === role && (n.targetId === userId || n.targetId === "ALL")) n.read = true;
    });
    save(db);
    renderNotifications(role, userId);
    showToast("All caught up", "Notifications marked as read.", "info");
  }

  // Fetch-API-ready placeholder for future Spring Boot JWT backend
  const API_READY = {
    baseUrl: "http://localhost:8080/api",
    useLocalStorage: true,
    async request(endpoint, options = {}) {
      if (this.useLocalStorage) return Promise.resolve(null);
      const token = getSession()?.jwt;
      const res = await fetch(`${this.baseUrl}${endpoint}`, {
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
        ...options
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    }
  };

  window.HMSDB = { load, save, reset, uid, todayOffset, notify, getSession, setSession, clearSession, requireRole };
  window.HMSAPI = API_READY;
  window.HMSUI = { escapeHtml, money, initials, badgeClass, showToast, openModal, closeModal, confirmDialog, animateCounter, exportCSV, printArea, applyTheme, toggleTheme, renderNotifications, markAllNotifsRead };

  document.addEventListener("DOMContentLoaded", initSharedUI);
})();
