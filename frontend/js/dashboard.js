/* ==========================================================================
   Smart Hospital Management System — Dashboard Logic (dashboard.js)
   Drives: KPI counters, 4 Chart.js charts, Notifications, Doctor Mgmt,
           Appointments & Smart Slot Finder, Rooms, Admissions, Discharge,
           Reports (CSV export), and Settings — all wired to Spring Boot APIs.
   ========================================================================== */

(function () {
  const { showToast, escapeHtml, animateCounter, openModal, closeModal, closeMobileSidebar } = window.HMSUI;
  const API = window.HospitalAPI;

  let state = {
    departments: [],
    doctors: [],
    patients: [],
    appointments: [],
    medicalRecords: [],
    payments: [],
    schedules: [],
    rooms: API.rooms.getAll(),
    discharges: API.rooms.getDischarges(),
    selectedSlot: null,
    online: false
  };

  let charts = {};

  const VIEW_META = {
    overview: { title: "Hospital Overview", subtitle: "Live analytics, appointments, and operational metrics" },
    doctors: { title: "Doctor Management", subtitle: "Directory, availability status, and weekly schedules" },
    appointments: { title: "Appointments", subtitle: "Smart time-slot finder, booking, and live queue" },
    rooms: { title: "Room Management", subtitle: "Interactive ward & bed occupancy tracker (local browser storage)" },
    admissions: { title: "Admissions", subtitle: "Assign incoming patients to available rooms and wards" },
    discharge: { title: "Discharge Management", subtitle: "Completed visits, patient discharges, and billing summary" },
    payroll: { title: "Staff & Payroll", subtitle: "Doctors and hospital workers directory with payable salaries & payslips" },
    reports: { title: "Reports & Signed Records", subtitle: "Doctor-signed patient reports, CSV exports, and key analytics" },
    settings: { title: "Settings", subtitle: "API configuration, appearance preferences, and system health" }
  };

  function getActiveView() {
    const hash = (window.location.hash || "#overview").replace("#", "");
    return VIEW_META[hash] ? hash : "overview";
  }

  function switchView(viewName, updateHash = true) {
    const target = VIEW_META[viewName] ? viewName : "overview";
    document.querySelectorAll(".view-panel").forEach(p => {
      p.classList.toggle("active", p.dataset.view === target);
    });
    document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === target);
    });

    const titleEl = document.getElementById("pageTitle");
    const subEl = document.getElementById("pageSubtitle");
    if (titleEl) titleEl.textContent = VIEW_META[target].title;
    if (subEl) subEl.textContent = VIEW_META[target].subtitle;

    if (updateHash && window.location.hash !== `#${target}`) {
      window.location.hash = target;
    }

    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (target === "overview" || target === "reports") {
      setTimeout(() => Object.values(charts).forEach(c => c && c.resize()), 120);
    }
  }

  // Load real data from Spring Boot API
  async function loadDashboard(showSuccessToast = false) {
    try {
      const snap = await API.fetchSnapshot();
      state = { ...state, ...snap, online: true };
      renderAll();
      if (showSuccessToast) {
        showToast("Dashboard refreshed", "Live data synced from Spring Boot API.", "success");
      }
    } catch (err) {
      state.online = false;
      state.rooms = API.rooms.getAll();
      state.discharges = API.rooms.getDischarges();
      API.setConnectionStatus(false, "API unreachable on :8080");
      renderAll();
      showToast("Backend not reachable", `Could not connect to ${API.getApiBase()}. Start Spring Boot to load live data.`, "warning");
    }
  }

  function renderAll() {
    renderKPIs();
    renderNotifications();
    renderCharts();
    renderRecentAppointments();
    renderDoctorDirectory();
    renderAppointmentsTable();
    renderRooms();
    renderAdmissions();
    renderDischarges();
    renderReports();
    populateDropdowns();
    updateSidebarBadges();
    window.HMSOps?.sync(state);
  }

  function updateSidebarBadges() {
    const pBadge = document.getElementById("navPatientsBadge");
    const aBadge = document.getElementById("navApptsBadge");
    if (pBadge) pBadge.textContent = state.patients.length;
    if (aBadge) aBadge.textContent = state.appointments.length;
  }

  // 6 Animated KPI Cards
  function renderKPIs() {
    const today = API.todayISO();
    const availableRooms = state.rooms.filter(r => r.status === "AVAILABLE").length;
    const admittedPatients = state.rooms.filter(r => r.status === "OCCUPIED").length;
    const todaysAppts = state.appointments.filter(a => a.appointmentDate === today).length;
    const dischargedPatients = state.patients.filter(p => p.status === "DISCHARGED").length;

    animateCounter(document.getElementById("kpiTotalPatients"), state.patients.length);
    animateCounter(document.getElementById("kpiTotalDoctors"), state.doctors.length);
    animateCounter(document.getElementById("kpiAvailableRooms"), availableRooms);
    animateCounter(document.getElementById("kpiAdmittedPatients"), admittedPatients);
    animateCounter(document.getElementById("kpiTodayAppointments"), todaysAppts);
    animateCounter(document.getElementById("kpiDischargedPatients"), dischargedPatients);
  }

  // Animated notification bell list derived from real data
  function renderNotifications() {
    const list = document.getElementById("notificationList");
    const badge = document.getElementById("notificationCount");
    const bell = document.getElementById("notificationBell");
    if (!list) return;

    const alerts = [];
    const today = API.todayISO();

    if (!state.online) {
      alerts.push({ tone: "amber", title: "Backend API offline", desc: `Cannot reach ${API.getApiBase()}. Check Spring Boot server.` });
    }

    const todayAppts = state.appointments.filter(a => a.appointmentDate === today && String(a.status).toUpperCase() !== "CANCELLED");
    if (todayAppts.length > 0) {
      alerts.push({ tone: "teal", title: `${todayAppts.length} appointment(s) today`, desc: `Next: ${todayAppts[0].patient?.patientName || "Patient"} at ${API.formatTime(todayAppts[0].appointmentTime)}` });
    }

    const pendingPayments = state.payments.filter(p => String(p.paymentStatus).toUpperCase() === "PENDING");
    if (pendingPayments.length > 0) {
      alerts.push({ tone: "purple", title: `${pendingPayments.length} pending payment(s)`, desc: "Follow up in Discharge & Billing." });
    }

    const maintRooms = state.rooms.filter(r => r.status === "MAINTENANCE");
    if (maintRooms.length > 0) {
      alerts.push({ tone: "amber", title: `Room ${maintRooms[0].roomNo} under maintenance`, desc: `${maintRooms.length} room(s) currently unavailable.` });
    }

    if (alerts.length === 0) {
      alerts.push({ tone: "teal", title: "All systems normal", desc: "No urgent alerts at this moment." });
    }

    list.innerHTML = alerts.map(a => `
      <div class="notif-item ${a.tone}">
        <span class="notif-dot"></span>
        <div>
          <p>${escapeHtml(a.title)}</p>
          <small>${escapeHtml(a.desc)}</small>
        </div>
      </div>
    `).join("");

    if (badge) {
      const count = alerts.filter(a => a.title !== "All systems normal").length;
      badge.textContent = count;
      badge.classList.toggle("hidden", count === 0);
      if (bell) bell.classList.toggle("ringing", count > 0);
    }
  }

  // Interactive Chart.js Visualizations
  function getChartColors() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      text: isDark ? "#cbd5e1" : "#475569",
      grid: isDark ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.06)",
      blue: "#2563eb",
      teal: "#0d9488",
      purple: "#7c3aed",
      amber: "#f59e0b",
      rose: "#e11d48",
      emerald: "#10b981"
    };
  }

  function destroyCharts() {
    Object.keys(charts).forEach(key => {
      if (charts[key]) {
        charts[key].destroy();
        delete charts[key];
      }
    });
  }

  function renderCharts() {
    if (typeof Chart === "undefined") return;
    destroyCharts();
    const c = getChartColors();

    Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
    Chart.defaults.color = c.text;

    // 1. Monthly Patient Admissions (from real registeredAt + appointments)
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const last6Labels = [];
    const last6Counts = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      last6Labels.push(`${months[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`);
      const count = state.patients.filter(p => {
        if (!p.registeredAt) return false;
        const rd = new Date(p.registeredAt);
        return rd.getFullYear() === d.getFullYear() && rd.getMonth() === d.getMonth();
      }).length;
      last6Counts.push(count);
    }

    const monthlyCanvas = document.getElementById("monthlyAdmissionsChart");
    if (monthlyCanvas) {
      const ctx = monthlyCanvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 0, 260);
      grad.addColorStop(0, "rgba(37, 99, 235, 0.32)");
      grad.addColorStop(1, "rgba(124, 58, 237, 0.02)");
      charts.monthly = new Chart(ctx, {
        type: "line",
        data: {
          labels: last6Labels,
          datasets: [{
            label: "Registered Patients",
            data: last6Counts,
            borderColor: c.blue,
            backgroundColor: grad,
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 5,
            pointBackgroundColor: "#ffffff",
            pointBorderColor: c.blue,
            pointBorderWidth: 2.5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: c.grid } },
            x: { grid: { display: false } }
          }
        }
      });
    }

    // 2. Patient Status Distribution
    const statusCanvas = document.getElementById("patientStatusChart");
    if (statusCanvas) {
      const statusCounts = { ACTIVE: 0, ADMITTED: 0, DISCHARGED: 0, INACTIVE: 0 };
      state.patients.forEach(p => {
        const key = statusCounts[p.status] !== undefined ? p.status : "ACTIVE";
        statusCounts[key]++;
      });
      const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);
      charts.status = new Chart(statusCanvas, {
        type: "doughnut",
        data: {
          labels: ["Active", "Admitted", "Discharged", "Inactive"],
          datasets: [{
            data: total > 0 ? [statusCounts.ACTIVE, statusCounts.ADMITTED, statusCounts.DISCHARGED, statusCounts.INACTIVE] : [1, 0, 0, 0],
            backgroundColor: total > 0 ? [c.teal, c.blue, c.purple, c.rose] : ["rgba(148,163,184,0.3)"],
            borderWidth: 0,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "66%",
          plugins: {
            legend: { position: "bottom", labels: { usePointStyle: true, padding: 14 } }
          }
        }
      });
    }

    // 3. Department-wise Patient Counts
    const deptCanvas = document.getElementById("departmentChart");
    if (deptCanvas) {
      const deptMap = new Map();
      state.departments.forEach(d => deptMap.set(d.departmentName, 0));
      state.patients.forEach(p => {
        const name = p.departmentName || "General";
        deptMap.set(name, (deptMap.get(name) || 0) + 1);
      });
      const labels = deptMap.size ? Array.from(deptMap.keys()) : ["No departments"];
      const values = deptMap.size ? Array.from(deptMap.values()) : [0];
      charts.department = new Chart(deptCanvas, {
        type: "bar",
        data: {
          labels,
          datasets: [{
            label: "Patients",
            data: values,
            backgroundColor: [c.blue, c.teal, c.purple, "#0284c7", c.amber, c.rose],
            borderRadius: 10,
            maxBarThickness: 46
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: c.grid } },
            x: { grid: { display: false } }
          }
        }
      });
    }

    // 4. Weekly Appointments (Mon–Sun)
    const weeklyCanvas = document.getElementById("weeklyAppointmentsChart");
    if (weeklyCanvas) {
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const jsToIdx = [6, 0, 1, 2, 3, 4, 5];
      const activeCounts = new Array(7).fill(0);
      const completedCounts = new Array(7).fill(0);

      state.appointments.forEach(a => {
        if (!a.appointmentDate) return;
        const d = new Date(`${a.appointmentDate}T00:00:00`);
        const idx = jsToIdx[d.getDay()];
        const st = String(a.status || "").toUpperCase();
        if (st === "COMPLETED") completedCounts[idx]++;
        else if (st !== "CANCELLED") activeCounts[idx]++;
      });

      charts.weekly = new Chart(weeklyCanvas, {
        type: "bar",
        data: {
          labels: days,
          datasets: [
            { label: "Booked / Confirmed", data: activeCounts, backgroundColor: c.blue, borderRadius: 7 },
            { label: "Completed", data: completedCounts, backgroundColor: c.teal, borderRadius: 7 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: "bottom", labels: { usePointStyle: true, padding: 12 } } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: c.grid } },
            x: { grid: { display: false } }
          }
        }
      });
    }
  }

  // Recent Appointments (Overview widget)
  function renderRecentAppointments() {
    const tbody = document.getElementById("recentAppointmentsBody");
    if (!tbody) return;
    if (state.appointments.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:28px;">No appointments found yet. Use the Smart Slot Finder to book one!</td></tr>`;
      return;
    }
    const items = [...state.appointments]
      .sort((a, b) => `${b.appointmentDate || ""} ${b.appointmentTime || ""}`.localeCompare(`${a.appointmentDate || ""} ${a.appointmentTime || ""}`))
      .slice(0, 6);

    tbody.innerHTML = items.map(a => `
      <tr>
        <td>
          <div class="cell-primary">
            <div class="avatar-circle">${escapeHtml(API.initials(a.patient?.patientName))}</div>
            <div>
              <strong>${escapeHtml(a.patient?.patientName || "—")}</strong>
              <small>ID #${escapeHtml(a.patient?.patientId || "")}</small>
            </div>
          </div>
        </td>
        <td>${escapeHtml(a.doctor?.doctorName || "—")}</td>
        <td>${escapeHtml(a.appointmentDate || "—")} • ${escapeHtml(API.formatTime(a.appointmentTime))}</td>
        <td>${escapeHtml(a.reason || "Checkup")}</td>
        <td><span class="badge ${API.badgeClass(a.status)}">${escapeHtml(a.status || "BOOKED")}</span></td>
      </tr>
    `).join("");
  }

  // Doctor Management Cards
  function renderDoctorDirectory(filterText = "") {
    const grid = document.getElementById("doctorDirectoryGrid");
    if (!grid) return;
    const q = filterText.trim().toLowerCase();
    const list = state.doctors.filter(d =>
      !q ||
      (d.doctorName || "").toLowerCase().includes(q) ||
      (d.specialization || "").toLowerCase().includes(q) ||
      (d.department?.departmentName || "").toLowerCase().includes(q)
    );

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <img src="assets/images/medical-team.jpg" alt="Medical team illustration">
          <h4>No doctors found</h4>
          <p>${state.online ? "Add your first doctor to start scheduling appointments." : "Connect your Spring Boot backend to load doctors."}</p>
          <button class="btn btn-primary" onclick="HMSUI.openModal('doctorModal')">Add Doctor</button>
        </div>
      `;
      return;
    }

    const gradients = ["", "teal", "purple", "sky"];
    grid.innerHTML = list.map((d, idx) => {
      const schedCount = state.schedules.filter(s => Number(s.doctor?.doctorId) === Number(d.doctorId) && s.active).length;
      const isAvail = String(d.availabilityStatus || "").toUpperCase() === "AVAILABLE";
      return `
        <article class="doctor-card">
          <div class="doctor-head">
            <div class="avatar-circle ${gradients[idx % gradients.length]}">${escapeHtml(API.initials(d.doctorName))}</div>
            <div style="min-width:0;flex:1;">
              <strong style="display:block;font-size:0.98rem;">${escapeHtml(d.doctorName)}</strong>
              <small class="muted">${escapeHtml(d.specialization || "Specialist")} • ${escapeHtml(d.department?.departmentName || "General")}</small>
            </div>
            <span class="badge ${API.badgeClass(d.availabilityStatus)}">${escapeHtml(d.availabilityStatus || "AVAILABLE")}</span>
          </div>
          <div class="doctor-meta">
            <div><span>Qualification</span><strong>${escapeHtml(d.qualification || "MBBS")}</strong></div>
            <div><span>Fee</span><strong>₹${escapeHtml(d.consultationFee ?? "—")}</strong></div>
            <div><span>Phone</span><strong>${escapeHtml(d.phone || "—")}</strong></div>
            <div><span>Active Days</span><strong>${schedCount} day(s)/wk</strong></div>
          </div>
          <div class="gap-row">
            <button class="btn btn-secondary btn-sm" onclick="HMSDashboard.toggleDoctorAvailability(${d.doctorId})">
              ${isAvail ? "Set Unavailable" : "Set Available"}
            </button>
            <button class="btn btn-teal btn-sm" onclick="HMSDashboard.openScheduleForDoctor(${d.doctorId})">
              Timetable
            </button>
            <button class="btn btn-secondary btn-sm" onclick="HMSDashboard.openEditDoctorModal(${d.doctorId})" data-tooltip="Modify doctor">
              Edit
            </button>
            <button class="btn btn-danger btn-sm" onclick="HMSDashboard.confirmDeleteDoctor(${d.doctorId})" data-tooltip="Remove doctor">
              Remove
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  // Full Appointments Table + Status Controls
  function renderAppointmentsTable() {
    const tbody = document.getElementById("appointmentsTableBody");
    if (!tbody) return;
    if (state.appointments.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;" class="muted">No appointments scheduled yet.</td></tr>`;
      return;
    }

    const sorted = [...state.appointments].sort((a, b) =>
      `${b.appointmentDate || ""} ${b.appointmentTime || ""}`.localeCompare(`${a.appointmentDate || ""} ${a.appointmentTime || ""}`)
    );

    tbody.innerHTML = sorted.map(a => `
      <tr>
        <td><strong>#${escapeHtml(a.appointmentId)}</strong></td>
        <td>${escapeHtml(a.patient?.patientName || "—")}</td>
        <td>${escapeHtml(a.doctor?.doctorName || "—")}</td>
        <td>${escapeHtml(a.appointmentDate || "—")} • ${escapeHtml(API.formatTime(a.appointmentTime))}</td>
        <td><span class="badge ${API.badgeClass(a.status)}">${escapeHtml(a.status)}</span></td>
        <td>
          <div class="table-actions">
            ${a.status !== "CONFIRMED" && a.status !== "COMPLETED" && a.status !== "CANCELLED"
              ? `<button class="btn btn-secondary btn-sm" onclick="HMSDashboard.updateApptStatus(${a.appointmentId}, 'CONFIRMED')">Confirm</button>` : ""}
            ${a.status !== "COMPLETED" && a.status !== "CANCELLED"
              ? `<button class="btn btn-teal btn-sm" onclick="HMSDashboard.updateApptStatus(${a.appointmentId}, 'COMPLETED')">Complete</button>` : ""}
            ${a.status !== "CANCELLED" && a.status !== "COMPLETED"
              ? `<button class="btn btn-secondary btn-sm" onclick="HMSDashboard.updateApptStatus(${a.appointmentId}, 'CANCELLED')">Cancel</button>` : ""}
            <button class="btn btn-danger btn-sm btn-icon" data-tooltip="Delete" onclick="HMSDashboard.deleteAppointment(${a.appointmentId})">✕</button>
          </div>
        </td>
      </tr>
    `).join("");
  }

  // Room Management Grid (localStorage-backed)
  function renderRooms(filterStatus = "ALL") {
    const grid = document.getElementById("roomsGrid");
    if (!grid) return;
    const list = state.rooms.filter(r => filterStatus === "ALL" || r.status === filterStatus);

    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h4>No rooms match this filter</h4></div>`;
      return;
    }

    grid.innerHTML = list.map(r => `
      <div class="room-card ${r.status.toLowerCase()}">
        <div class="room-number">
          <span>Room ${escapeHtml(r.roomNo)}</span>
          <span class="badge ${API.badgeClass(r.status)}">${escapeHtml(r.status)}</span>
        </div>
        <div class="muted" style="font-size:0.82rem;">${escapeHtml(r.ward)} • Floor ${escapeHtml(r.floor)} • ${escapeHtml(r.type)}</div>
        ${r.status === "OCCUPIED"
          ? `<div style="font-size:0.84rem;"><strong>Patient:</strong> ${escapeHtml(r.patientName || `#${r.patientId}`)}</div>`
          : `<div class="muted" style="font-size:0.82rem;">${r.status === "AVAILABLE" ? "Ready for admission" : "Under sanitization / repair"}</div>`
        }
        <div class="gap-row" style="margin-top:auto;">
          ${r.status === "AVAILABLE"
            ? `<button class="btn btn-primary btn-sm" onclick="HMSDashboard.openAdmitModal('${escapeHtml(r.roomNo)}')">Admit</button>
               <button class="btn btn-secondary btn-sm" onclick="HMSDashboard.toggleRoomMaintenance('${escapeHtml(r.roomNo)}')">Maintenance</button>`
            : r.status === "OCCUPIED"
              ? `<button class="btn btn-teal btn-sm" onclick="HMSDashboard.dischargeRoom('${escapeHtml(r.roomNo)}')">Discharge</button>`
              : `<button class="btn btn-secondary btn-sm" onclick="HMSDashboard.toggleRoomMaintenance('${escapeHtml(r.roomNo)}')">Mark Ready</button>`
          }
        </div>
      </div>
    `).join("");
  }

  // Admissions Table
  function renderAdmissions() {
    const tbody = document.getElementById("admissionsTableBody");
    if (!tbody) return;
    const occupied = state.rooms.filter(r => r.status === "OCCUPIED");
    if (occupied.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:28px;">No patients are currently admitted. Click <strong>Admit Patient</strong> to assign a room.</td></tr>`;
      return;
    }
    tbody.innerHTML = occupied.map(r => `
      <tr>
        <td><strong>Room ${escapeHtml(r.roomNo)}</strong></td>
        <td>${escapeHtml(r.ward)} (${escapeHtml(r.type)})</td>
        <td><strong>${escapeHtml(r.patientName)}</strong> <small class="muted">#${escapeHtml(r.patientId)}</small></td>
        <td><span class="badge badge-blue">ADMITTED</span></td>
        <td>
          <button class="btn btn-teal btn-sm" onclick="HMSDashboard.dischargeRoom('${escapeHtml(r.roomNo)}')">Discharge Patient</button>
        </td>
      </tr>
    `).join("");
  }

  // Discharge History Table
  function renderDischarges() {
    const tbody = document.getElementById("dischargeTableBody");
    if (!tbody) return;
    const dischargedPatients = state.patients.filter(p => p.status === "DISCHARGED");

    if (dischargedPatients.length === 0 && state.discharges.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:28px;">No discharged patients yet. Complete an appointment or discharge an admitted patient.</td></tr>`;
      return;
    }

    const rows = dischargedPatients.map(p => {
      const rec = state.discharges.find(d => Number(d.patientId) === Number(p.patientId));
      const paid = state.payments
        .filter(pay => Number(pay.patient?.patientId) === Number(p.patientId) && String(pay.paymentStatus).toUpperCase() === "PAID")
        .reduce((sum, pay) => sum + Number(pay.amount || 0), 0);
      return `
        <tr>
          <td><strong>#${escapeHtml(p.patientId)}</strong></td>
          <td>${escapeHtml(p.patientName)}</td>
          <td>${escapeHtml(p.doctorName)}</td>
          <td>${escapeHtml(rec?.date || p.latestAppointment?.appointmentDate || "—")} ${rec?.roomNo ? `• Room ${escapeHtml(rec.roomNo)}` : ""}</td>
          <td><span class="badge badge-purple">DISCHARGED</span> ${paid > 0 ? `<small class="muted">• ₹${paid.toFixed(0)} paid</small>` : ""}</td>
        </tr>
      `;
    });
    tbody.innerHTML = rows.join("");
  }

  // Reports Metrics
  function renderReports() {
    const revenue = state.payments
      .filter(p => String(p.paymentStatus).toUpperCase() === "PAID")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const pending = state.payments.filter(p => String(p.paymentStatus).toUpperCase() === "PENDING").length;
    const completionRate = state.appointments.length
      ? Math.round((state.appointments.filter(a => String(a.status).toUpperCase() === "COMPLETED").length / state.appointments.length) * 100)
      : 0;

    const rEl = document.getElementById("reportRevenue");
    const pEl = document.getElementById("reportPending");
    const cEl = document.getElementById("reportCompletion");
    const dEl = document.getElementById("reportDepartments");
    if (rEl) rEl.textContent = `₹${revenue.toFixed(0)}`;
    if (pEl) pEl.textContent = pending;
    if (cEl) cEl.textContent = `${completionRate}%`;
    if (dEl) dEl.textContent = state.departments.length;
  }

  // Populate select inputs across modals & slot finder
  function populateDropdowns() {
    const fill = (id, items, placeholder, valFn, labelFn) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = `<option value="">${placeholder}</option>` +
        items.map(i => `<option value="${escapeHtml(valFn(i))}">${escapeHtml(labelFn(i))}</option>`).join("");
      if (prev) sel.value = prev;
    };

    const docLabel = d => `${d.doctorName} (${d.specialization || "Specialist"})`;
    fill("slotDoctorSelect", state.doctors, "Select doctor", d => d.doctorId, docLabel);
    fill("scheduleDoctorSelect", state.doctors, "Select doctor", d => d.doctorId, docLabel);
    fill("quickBookPatientSelect", state.patients, "Select patient", p => p.patientId, p => `${p.patientName} (#${p.patientId})`);
    fill("doctorDeptSelect", state.departments, "Select department", d => d.departmentId, d => d.departmentName);
    fill("admitPatientSelect", state.patients, "Select patient", p => p.patientId, p => `${p.patientName} (#${p.patientId})`);
    fill("admitRoomSelect", state.rooms.filter(r => r.status === "AVAILABLE"), "Select available room", r => r.roomNo, r => `Room ${r.roomNo} • ${r.ward} (${r.type})`);

    const slotDate = document.getElementById("slotDateInput");
    if (slotDate && !slotDate.value) slotDate.value = API.todayISO();
  }

  // Smart Slot Finder
  async function checkAvailableSlots(highlightTime = null) {
    const doctorId = document.getElementById("slotDoctorSelect")?.value;
    const date = document.getElementById("slotDateInput")?.value;
    const summary = document.getElementById("slotSummary");
    const grid = document.getElementById("slotGrid");
    const bar = document.getElementById("quickBookForm");
    if (!doctorId || !date) {
      showToast("Missing details", "Choose both a doctor and a date.", "warning");
      return;
    }

    try {
      const data = await API.schedules.availableSlots(doctorId, date);
      state.selectedSlot = null;
      bar.classList.add("hidden");
      summary.innerHTML = "";
      grid.innerHTML = "";

      if (!data.workingDay || !data.slots?.length) {
        grid.innerHTML = `<p class="muted" style="grid-column:1/-1;">${escapeHtml(data.message || "No working schedule configured for this day.")}</p>`;
        return;
      }

      summary.innerHTML = `
        <span class="badge badge-blue">${escapeHtml(data.dayOfWeek)} • ${API.formatTime(data.startTime)}–${API.formatTime(data.endTime)}</span>
        <span class="badge badge-emerald">${data.availableCount} Open</span>
        <span class="badge badge-danger">${data.bookedCount} Booked</span>
      `;

      data.slots.forEach(slot => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `slot-chip ${slot.status.toLowerCase()}`;
        btn.textContent = `${API.formatTime(slot.time)} • ${slot.status === "AVAILABLE" ? "Open" : slot.status}`;
        if (!slot.available) {
          btn.disabled = true;
        } else {
          btn.addEventListener("click", () => {
            grid.querySelectorAll(".selected").forEach(x => x.classList.remove("selected"));
            btn.classList.add("selected");
            state.selectedSlot = { doctorId: data.doctorId, doctorName: data.doctorName, date: data.date, time: slot.time };
            document.getElementById("quickBookBanner").textContent =
              `Selected: ${data.doctorName} on ${data.date} (${data.dayOfWeek}) at ${API.formatTime(slot.time)}`;
            bar.classList.remove("hidden");
          });
          if (highlightTime && API.formatTime(slot.time) === API.formatTime(highlightTime)) {
            btn.click();
          }
        }
        grid.appendChild(btn);
      });
    } catch (err) {
      showToast("Could not load slots", err.message, "error");
    }
  }

  async function findNextAvailable() {
    const doctorId = document.getElementById("slotDoctorSelect")?.value;
    if (!doctorId) {
      showToast("Select a doctor", "Choose a doctor to find the next open slot.", "warning");
      return;
    }
    try {
      const fromDate = document.getElementById("slotDateInput")?.value || API.todayISO();
      const next = await API.schedules.nextAvailable(doctorId, fromDate, 14);
      document.getElementById("slotDateInput").value = next.date;
      await checkAvailableSlots(next.time);
      showToast("Next slot found", `${next.date} (${next.dayOfWeek}) at ${API.formatTime(next.time)}`, "success");
    } catch (err) {
      showToast("No slots found", err.message, "warning");
    }
  }

  // Interactive Actions exposed globally for inline buttons
  const Actions = {
    switchView,
    refresh: () => loadDashboard(true),
    refreshDataSilent: () => loadDashboard(false),
    checkAvailableSlots,
    findNextAvailable,

    async updateApptStatus(id, status) {
      try {
        await API.appointments.updateStatus(id, status);
        showToast("Appointment updated", `Appointment #${id} marked ${status}.`, "success");
        await loadDashboard();
      } catch (err) {
        showToast("Update failed", err.message, "error");
      }
    },

    async deleteAppointment(id) {
      if (!confirm(`Delete appointment #${id}?`)) return;
      try {
        await API.appointments.remove(id);
        showToast("Appointment deleted", `Appointment #${id} removed.`, "success");
        await loadDashboard();
      } catch (err) {
        showToast("Delete failed", err.message, "error");
      }
    },

    async toggleDoctorAvailability(doctorId) {
      const d = state.doctors.find(x => Number(x.doctorId) === Number(doctorId));
      if (!d) return;
      const nextStatus = String(d.availabilityStatus).toUpperCase() === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
      try {
        await API.doctors.update(doctorId, {
          doctorName: d.doctorName,
          email: d.email,
          phone: d.phone,
          specialization: d.specialization,
          qualification: d.qualification,
          consultationFee: d.consultationFee,
          departmentId: d.department?.departmentId,
          availabilityStatus: nextStatus
        });
        showToast("Doctor updated", `${d.doctorName} is now ${nextStatus}.`, "success");
        await loadDashboard();
      } catch (err) {
        showToast("Update failed", err.message, "error");
      }
    },

    openAddDoctorModal() {
      populateDropdowns();
      const form = document.getElementById("doctorForm");
      if (form) form.reset();
      const idEl = document.getElementById("editDoctorId");
      if (idEl) idEl.value = "";
      document.getElementById("doctorModalTitle").textContent = "Add New Doctor";
      document.getElementById("doctorModalSub").textContent = "Creates a specialist profile in /api/doctors";
      document.getElementById("doctorSubmitBtn").textContent = "Save Doctor";
      window.HMSOps?.toggleInlineDept(false);
      openModal("doctorModal");
    },

    openEditDoctorModal(doctorId) {
      const d = state.doctors.find(x => Number(x.doctorId) === Number(doctorId));
      if (!d) return;
      populateDropdowns();
      document.getElementById("editDoctorId").value = d.doctorId;
      document.getElementById("doctorNameInput").value = d.doctorName || "";
      document.getElementById("doctorEmailInput").value = d.email || "";
      document.getElementById("doctorPhoneInput").value = d.phone || "";
      document.getElementById("doctorSpecInput").value = d.specialization || "";
      document.getElementById("doctorQualInput").value = d.qualification || "";
      document.getElementById("doctorFeeInput").value = d.consultationFee ?? 0;
      document.getElementById("doctorDeptSelect").value = d.department?.departmentId || "";
      document.getElementById("doctorStatusInput").value = d.availabilityStatus || "AVAILABLE";
      document.getElementById("doctorModalTitle").textContent = `Edit Doctor #${d.doctorId}`;
      document.getElementById("doctorModalSub").textContent = "Update specialist details via PUT /api/doctors/" + d.doctorId;
      document.getElementById("doctorSubmitBtn").textContent = "Save Changes";
      window.HMSOps?.toggleInlineDept(false);
      openModal("doctorModal");
    },

    confirmDeleteDoctor(doctorId) {
      const d = state.doctors.find(x => Number(x.doctorId) === Number(doctorId));
      if (!d) return;
      document.getElementById("entityDeleteTitle").textContent = "Remove Doctor";
      document.getElementById("entityDeleteSub").textContent = `Calls DELETE /api/doctors/${d.doctorId}`;
      document.getElementById("entityDeleteMessage").textContent =
        `Are you sure you want to remove "${d.doctorName}" (${d.specialization || "Doctor"})? Their weekly timetable shifts will also be deleted.`;
      const btn = document.getElementById("confirmEntityDeleteBtn");
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          await API.doctors.remove(d.doctorId);
          closeModal("confirmEntityDeleteModal");
          showToast("Doctor removed", `${d.doctorName} deleted successfully.`, "success");
          await loadDashboard();
        } catch (err) {
          closeModal("confirmEntityDeleteModal");
          showToast("Cannot remove doctor", "Doctor may have linked appointments or medical records. " + err.message, "error");
        } finally {
          btn.disabled = false;
        }
      };
      openModal("confirmEntityDeleteModal");
    },

    openScheduleForDoctor(doctorId) {
      populateDropdowns();
      if (window.HMSOps) {
        window.HMSOps.openShiftModal(doctorId);
      } else {
        const sel = document.getElementById("scheduleDoctorSelect");
        if (sel) sel.value = doctorId;
        openModal("scheduleModal");
      }
    },

    openAdmitModal(roomNo = "") {
      populateDropdowns();
      const sel = document.getElementById("admitRoomSelect");
      if (sel && roomNo) sel.value = roomNo;
      openModal("admitModal");
    },

    toggleRoomMaintenance(roomNo) {
      const room = state.rooms.find(r => r.roomNo === roomNo);
      if (!room) return;
      room.status = room.status === "MAINTENANCE" ? "AVAILABLE" : "MAINTENANCE";
      API.rooms.saveAll(state.rooms);
      renderAll();
      showToast("Room updated", `Room ${roomNo} is now ${room.status}.`, "info");
    },

    dischargeRoom(roomNo) {
      const room = state.rooms.find(r => r.roomNo === roomNo);
      if (!room || !room.patientId) return;
      if (!confirm(`Discharge ${room.patientName} from Room ${roomNo}?`)) return;
      const discharges = API.rooms.getDischarges();
      discharges.unshift({
        patientId: room.patientId,
        patientName: room.patientName,
        roomNo: room.roomNo,
        date: API.todayISO()
      });
      API.rooms.saveDischarges(discharges);
      room.status = "AVAILABLE";
      room.patientId = null;
      room.patientName = "";
      API.rooms.saveAll(state.rooms);
      state.discharges = discharges;
      state.patients = API.enrichPatients(state.rawPatients || [], state.appointments, state.medicalRecords, state.rooms);
      renderAll();
      showToast("Patient discharged", `Room ${roomNo} is now available.`, "success");
    },

    exportCSV(type) {
      if (type === "patients") {
        API.downloadCSV("patients-report.csv",
          ["ID", "Name", "Age", "Gender", "Blood Group", "Phone", "Email", "Doctor", "Diagnosis", "Status"],
          state.patients.map(p => [p.patientId, p.patientName, p.age ?? "", p.gender || "", p.bloodGroup || "", p.phone || "", p.email || "", p.doctorName, p.disease, p.status])
        );
      } else if (type === "appointments") {
        API.downloadCSV("appointments-report.csv",
          ["ID", "Patient", "Doctor", "Date", "Time", "Reason", "Status"],
          state.appointments.map(a => [a.appointmentId, a.patient?.patientName || "", a.doctor?.doctorName || "", a.appointmentDate || "", a.appointmentTime || "", a.reason || "", a.status || ""])
        );
      } else if (type === "payments") {
        API.downloadCSV("payments-report.csv",
          ["ID", "Patient", "Appointment ID", "Amount", "Method", "Status", "Date"],
          state.payments.map(p => [p.paymentId, p.patient?.patientName || "", p.appointment?.appointmentId || "", p.amount ?? "", p.paymentMethod || "", p.paymentStatus || "", p.transactionDate || ""])
        );
      }
      showToast("CSV exported", `${type}-report.csv downloaded.`, "success");
    }
  };

  window.HMSDashboard = Actions;

  // Bind UI events
  document.addEventListener("DOMContentLoaded", () => {
    // Sidebar navigation buttons
    document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    window.addEventListener("hashchange", () => switchView(getActiveView(), false));
    window.addEventListener("hms:theme-change", () => renderCharts());

    // Global search box redirects/filters
    const globalSearch = document.getElementById("globalSearchInput");
    if (globalSearch) {
      globalSearch.addEventListener("input", (e) => {
        const val = e.target.value;
        if (getActiveView() === "doctors") renderDoctorDirectory(val);
      });
      globalSearch.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && globalSearch.value.trim()) {
          window.location.href = `patients.html?search=${encodeURIComponent(globalSearch.value.trim())}`;
        }
      });
    }

    // Room status filter chips
    document.querySelectorAll("[data-room-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-room-filter]").forEach(b => b.classList.remove("active", "btn-primary"));
        btn.classList.add("active", "btn-primary");
        renderRooms(btn.dataset.roomFilter);
      });
    });

    // Quick book slot form
    document.getElementById("quickBookForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.selectedSlot) return showToast("Select a slot", "Click an open time slot first.", "warning");
      const form = new FormData(e.target);
      try {
        const created = await API.appointments.create({
          patientId: Number(form.get("patientId")),
          doctorId: state.selectedSlot.doctorId,
          appointmentDate: state.selectedSlot.date,
          appointmentTime: state.selectedSlot.time,
          reason: form.get("reason"),
          status: "BOOKED"
        });
        showToast("Appointment booked", `ID #${created.appointmentId} confirmed for ${created.appointmentDate}.`, "success");
        e.target.reset();
        await loadDashboard();
        await checkAvailableSlots();
      } catch (err) {
        showToast("Booking failed", err.message, "error");
      }
    });

    // Add / Edit Doctor form
    document.getElementById("doctorForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const editId = document.getElementById("editDoctorId")?.value;
      const payload = {
        doctorName: f.get("doctorName").trim(),
        email: f.get("email").trim(),
        phone: f.get("phone").trim(),
        specialization: f.get("specialization").trim(),
        qualification: f.get("qualification").trim(),
        consultationFee: Number(f.get("consultationFee")),
        departmentId: Number(f.get("departmentId")),
        availabilityStatus: f.get("availabilityStatus") || "AVAILABLE"
      };
      try {
        if (editId) {
          await API.doctors.update(editId, payload);
          showToast("Doctor updated", `${payload.doctorName} updated successfully.`, "success");
        } else {
          await API.doctors.create(payload);
          showToast("Doctor added", `${payload.doctorName} saved successfully.`, "success");
        }
        e.target.reset();
        document.getElementById("editDoctorId").value = "";
        closeModal("doctorModal");
        await loadDashboard();
      } catch (err) {
        showToast(editId ? "Failed to update doctor" : "Failed to add doctor", err.message, "error");
      }
    });

    // Admit patient modal (scheduleForm is handled by operations.js for create + update)
    document.getElementById("admitForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const roomNo = f.get("roomNo");
      const patientId = Number(f.get("patientId"));
      const room = state.rooms.find(r => r.roomNo === roomNo);
      const patient = state.patients.find(p => Number(p.patientId) === patientId);
      if (!room || !patient) return showToast("Selection invalid", "Choose a patient and available room.", "warning");

      room.status = "OCCUPIED";
      room.patientId = patient.patientId;
      room.patientName = patient.patientName;
      API.rooms.saveAll(state.rooms);

      // Remove from discharged history if re-admitted
      const discharges = API.rooms.getDischarges().filter(d => Number(d.patientId) !== patientId);
      API.rooms.saveDischarges(discharges);
      state.discharges = discharges;
      state.patients = API.enrichPatients(state.rawPatients || [], state.appointments, state.medicalRecords, state.rooms);

      closeModal("admitModal");
      renderAll();
      showToast("Patient admitted", `${patient.patientName} assigned to Room ${roomNo}.`, "success");
    });

    // Add Room modal
    document.getElementById("addRoomForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const roomNo = f.get("roomNo").trim();
      if (state.rooms.some(r => r.roomNo === roomNo)) {
        return showToast("Duplicate room", `Room ${roomNo} already exists.`, "warning");
      }
      state.rooms.push({
        roomNo,
        ward: f.get("ward").trim(),
        floor: Number(f.get("floor")) || 1,
        type: f.get("type"),
        status: "AVAILABLE",
        patientId: null,
        patientName: ""
      });
      API.rooms.saveAll(state.rooms);
      e.target.reset();
      closeModal("roomModal");
      renderAll();
      showToast("Room added", `Room ${roomNo} added to tracker.`, "success");
    });

    // Settings API base URL
    const apiInput = document.getElementById("settingsApiBase");
    if (apiInput) apiInput.value = API.getApiBase();
    document.getElementById("saveApiSettingsBtn")?.addEventListener("click", () => {
      API.setApiBase(apiInput.value);
      showToast("API URL updated", `Connecting to ${API.getApiBase()}`, "info");
      loadDashboard(true);
    });
    document.getElementById("resetRoomsBtn")?.addEventListener("click", () => {
      if (!confirm("Reset local room assignments, staff payroll, and discharge history?")) return;
      state.rooms = API.rooms.reset();
      API.staff.reset();
      state.discharges = [];
      state.patients = API.enrichPatients(state.rawPatients || [], state.appointments, state.medicalRecords, state.rooms);
      renderAll();
      showToast("Tracker reset", "Default rooms and sample staff restored.", "info");
    });

    switchView(getActiveView(), false);
    loadDashboard();
  });
})();
