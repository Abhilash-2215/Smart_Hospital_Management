/* ==========================================================================
   Smart Hospital Management System — Admin Control Desk Logic (js/admin.js)
   ========================================================================== */

(function () {
  const { load, save, uid, requireRole, todayOffset, notify, reset } = window.HMSDB;
  const { escapeHtml, money, initials, badgeClass, showToast, openModal, closeModal, confirmDialog, animateCounter, exportCSV, renderNotifications, markAllNotifsRead } = window.HMSUI;
  const APPT = window.HMSAppointments;
  const BILL = window.HMSBilling;

  let session = null;
  let hospTab = "departments";
  let charts = {};

  const TITLES = {
    overview: ["Admin Dashboard", "KPIs, revenue & live analytics"],
    requests: ["Appointment Requests", "Approve, reject or reschedule applications"],
    doctors: ["Doctor Management", "Specialists, departments, schedules & holidays"],
    patients: ["Patient Management", "Records, history & account status"],
    billing: ["Billing Management", "Itemized invoices, payments & revenue"],
    hospital: ["Hospital Management", "Departments, rooms, services, staff & announcements"],
    settings: ["Settings", "Hospital profile & demo database reset"]
  };

  function go(view) {
    if (!TITLES[view]) view = "overview";
    document.querySelectorAll(".view-section").forEach(s => s.classList.toggle("active", s.dataset.view === view));
    document.querySelectorAll(".nav-item[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    document.getElementById("pageHeading").textContent = TITLES[view][0];
    document.getElementById("pageSub").textContent = TITLES[view][1];
    document.body.classList.remove("sidebar-mobile-open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
    renderAll();
  }

  function renderAll() {
    const db = load();
    const today = todayOffset(0);
    const pending = db.appointments.filter(a => a.status === "PENDING").length;
    const paidRev = db.bills.filter(b => b.status === "PAID").reduce((s, b) => s + b.total, 0);
    const unpaidRev = db.bills.filter(b => b.status !== "PAID").reduce((s, b) => s + b.total, 0);

    animateCounter(document.getElementById("akPatients"), db.patients.length);
    animateCounter(document.getElementById("akDoctors"), db.doctors.length);
    animateCounter(document.getElementById("akToday"), db.appointments.filter(a => a.date === today).length);
    animateCounter(document.getElementById("akPending"), pending);
    animateCounter(document.getElementById("akApproved"), db.appointments.filter(a => a.status === "APPROVED").length);
    animateCounter(document.getElementById("akRejected"), db.appointments.filter(a => a.status === "REJECTED").length);
    animateCounter(document.getElementById("akRevenue"), paidRev, "₹");
    animateCounter(document.getElementById("akUnpaid"), unpaidRev, "₹");
    document.getElementById("navReqBadge").textContent = pending;

    renderNotifications("admin", "ADM-1");
    renderCharts(db);
    renderRequests(db);
    renderDoctors(db);
    renderPatients(db);
    renderBills(db);
    renderHospitalTab(db);
    fillSettings(db);
  }

  function renderCharts(db) {
    if (typeof Chart === "undefined") return;
    Object.values(charts).forEach(c => c && c.destroy());
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    Chart.defaults.color = isDark ? "#cbd5e1" : "#475569";

    const st = { PENDING: 0, APPROVED: 0, COMPLETED: 0, REJECTED: 0, CANCELLED: 0 };
    db.appointments.forEach(a => { if (st[a.status] !== undefined) st[a.status]++; });
    const c1 = document.getElementById("adminStatusChart");
    if (c1) {
      charts.status = new Chart(c1, {
        type: "doughnut",
        data: { labels: Object.keys(st), datasets: [{ data: Object.values(st), backgroundColor: ["#f59e0b", "#10b981", "#7c3aed", "#e11d48", "#64748b"], borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: "64%", plugins: { legend: { position: "bottom" } } }
      });
    }

    const paid = db.bills.filter(b => b.status === "PAID").reduce((s, b) => s + b.total, 0);
    const unpaid = db.bills.filter(b => b.status !== "PAID").reduce((s, b) => s + b.total, 0);
    const c2 = document.getElementById("adminRevenueChart");
    if (c2) {
      charts.rev = new Chart(c2, {
        type: "bar",
        data: { labels: ["Paid Revenue", "Pending Payments"], datasets: [{ label: "Amount (₹)", data: [paid, unpaid], backgroundColor: ["#0d9488", "#7c3aed"], borderRadius: 12, maxBarThickness: 72 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
      });
    }
  }

  function renderRequests(db) {
    const q = (document.getElementById("reqSearch")?.value || "").trim().toLowerCase();
    const st = document.getElementById("reqStatusFilter")?.value || "";
    const list = db.appointments.filter(a => {
      const p = db.patients.find(x => x.id === a.patientId);
      const d = db.doctors.find(x => x.id === a.doctorId);
      const okQ = !q || a.id.toLowerCase().includes(q) || (p?.name || "").toLowerCase().includes(q) || (d?.name || "").toLowerCase().includes(q) || (a.symptoms || "").toLowerCase().includes(q);
      return okQ && (!st || a.status === st);
    });
    document.getElementById("adminReqBody").innerHTML = list.length ? list.map(a => {
      const p = db.patients.find(x => x.id === a.patientId);
      const d = db.doctors.find(x => x.id === a.doctorId);
      const dep = db.departments.find(x => x.id === a.departmentId);
      return `<tr>
        <td><strong>${escapeHtml(a.id)}</strong></td>
        <td><strong>${escapeHtml(p?.name || a.patientId)}</strong><br><small class="muted">${escapeHtml(p?.phone || "")}</small></td>
        <td><strong>${escapeHtml(d?.name || "—")}</strong><br><small class="muted">${escapeHtml(dep?.name || "")}</small></td>
        <td>${escapeHtml(a.date)} • ${escapeHtml(a.time)}</td>
        <td style="max-width:200px;">${escapeHtml(a.symptoms)}</td>
        <td><span class="badge ${badgeClass(a.status)}">${a.status}</span></td>
        <td><div class="table-actions">
          ${a.status === "PENDING" ? `
            <button class="btn btn-teal btn-sm" onclick="HMSAdmin.accept('${a.id}')">Accept</button>
            <button class="btn btn-danger btn-sm" onclick="HMSAdmin.openReject('${a.id}')">Reject</button>` : ""}
          ${["PENDING", "APPROVED"].includes(a.status) ? `<button class="btn btn-secondary btn-sm" onclick="HMSAdmin.openResched('${a.id}')">Reschedule</button>` : ""}
        </div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="muted" style="text-align:center;padding:24px;">No appointment applications match.</td></tr>`;
  }

  function renderDoctors(db) {
    document.getElementById("adminDoctorGrid").innerHTML = db.doctors.map(d => {
      const dep = db.departments.find(x => x.id === d.departmentId);
      return `<article class="doctor-card">
        <div class="doctor-card-top">
          <img src="${escapeHtml(d.photo || 'assets/images/doc-arun.jpg')}" alt="${escapeHtml(d.name)}">
          <span class="badge ${d.status === "ACTIVE" && d.available ? "badge-available" : "badge-inactive"}">${d.status === "INACTIVE" ? "Inactive" : d.available ? "Available" : "Unavailable"}</span>
        </div>
        <div class="doctor-card-body">
          <div><h4>${escapeHtml(d.name)}</h4><small class="muted">${escapeHtml(d.specialization)} • ${escapeHtml(dep?.name || "")}</small></div>
          <div class="doctor-card-stats">
            <div><span>Fee</span><strong>${money(d.fee)}</strong></div>
            <div><span>Experience</span><strong>${d.experience} yrs</strong></div>
            <div style="grid-column:1/-1;"><span>Working Days</span><strong>${d.workingDays.join(", ")}</strong></div>
          </div>
          <div class="flex-row">
            <button class="btn btn-secondary btn-sm" onclick="HMSAdmin.toggleDocAvail('${d.id}')">${d.available ? "Set Off" : "Set Available"}</button>
            <button class="btn btn-secondary btn-sm" onclick="HMSAdmin.openDoctorModal('${d.id}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="HMSAdmin.deleteDoctor('${d.id}')">Delete</button>
          </div>
        </div>
      </article>`;
    }).join("");
  }

  function renderPatients(db) {
    const q = (document.getElementById("patSearch")?.value || "").trim().toLowerCase();
    const list = db.patients.filter(p => !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || (p.phone || "").includes(q));
    document.getElementById("adminPatientsBody").innerHTML = list.map(p => {
      const ac = db.appointments.filter(a => a.patientId === p.id).length;
      const bc = db.bills.filter(b => b.patientId === p.id).length;
      return `<tr>
        <td><div class="cell-user"><div class="avatar">${escapeHtml(initials(p.name))}</div><div><strong>${escapeHtml(p.name)}</strong><br><small class="muted">${escapeHtml(p.id)}</small></div></div></td>
        <td>${escapeHtml(p.email)}<br><small class="muted">${escapeHtml(p.phone)}</small></td>
        <td>${escapeHtml(p.bloodGroup)} • ${escapeHtml(p.gender)}</td>
        <td>${ac} appts • ${bc} bills</td>
        <td><span class="badge ${badgeClass(p.status)}">${p.status}</span></td>
        <td><div class="table-actions">
          <button class="btn btn-secondary btn-sm" onclick="HMSAdmin.openPatientModal('${p.id}')">Edit</button>
          <button class="btn btn-secondary btn-sm" onclick="HMSAdmin.togglePatStatus('${p.id}')">${p.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>
        </div></td>
      </tr>`;
    }).join("");
  }

  function renderBills(db) {
    document.getElementById("adminBillsBody").innerHTML = db.bills.map(b => {
      const p = db.patients.find(x => x.id === b.patientId);
      return `<tr>
        <td><strong>${escapeHtml(b.id)}</strong></td>
        <td>${escapeHtml(p?.name || b.patientId)}</td>
        <td>${escapeHtml(b.date)}</td>
        <td><small>Consult ${money(b.consultationFee)} • Lab ${money(b.labFee)} • Meds ${money(b.medicineFee)}</small></td>
        <td><strong>${money(b.total)}</strong></td>
        <td><span class="badge ${badgeClass(b.status)}">${b.status}</span></td>
        <td><div class="table-actions">
          ${b.status !== "PAID" ? `<button class="btn btn-teal btn-sm" onclick="HMSAdmin.markBillPaid('${b.id}')">Mark Paid</button>` : ""}
          <button class="btn btn-secondary btn-sm" onclick="HMSAdmin.openBillModal('${b.id}')">Edit</button>
          <button class="btn btn-secondary btn-sm" onclick="HMSBilling.openInvoiceModal('${b.id}')">Invoice</button>
        </div></td>
      </tr>`;
    }).join("");
  }

  function renderHospitalTab(db) {
    const box = document.getElementById("hospTabContent");
    if (!box) return;
    if (hospTab === "departments") {
      box.innerHTML = `<div class="flex-between" style="margin-bottom:12px;"><strong>Hospital Departments</strong><button class="btn btn-primary btn-sm" onclick="HMSAdmin.addDepartment()">+ Add Department</button></div>
        <div class="mini-grid">${db.departments.map(d => `<div class="mini-card"><strong>${escapeHtml(d.name)}</strong><small class="muted">Floor ${d.floor} • ${escapeHtml(d.description)}</small><span class="badge badge-active" style="width:fit-content;">${d.status}</span></div>`).join("")}</div>`;
    } else if (hospTab === "rooms") {
      box.innerHTML = `<div class="flex-between" style="margin-bottom:12px;"><strong>Rooms &amp; Wards</strong><button class="btn btn-primary btn-sm" onclick="HMSAdmin.addRoom()">+ Add Room</button></div>
        <div class="mini-grid">${db.rooms.map(r => `<div class="mini-card"><div class="flex-between"><strong>Room ${escapeHtml(r.roomNo)}</strong><span class="badge ${badgeClass(r.status)}">${r.status}</span></div><small class="muted">${escapeHtml(r.ward)} • ${escapeHtml(r.type)} • ${money(r.rate)}/day</small><button class="btn btn-secondary btn-sm" onclick="HMSAdmin.cycleRoom('${r.id}')">Toggle Status</button></div>`).join("")}</div>`;
    } else if (hospTab === "services") {
      box.innerHTML = `<div class="mini-grid">${db.services.map(s => `<div class="mini-card"><strong>${escapeHtml(s.name)}</strong><small class="muted">${escapeHtml(s.dept)} • ${money(s.charge)}</small><span class="badge badge-active" style="width:fit-content;">${s.status}</span></div>`).join("")}</div>`;
    } else if (hospTab === "staff") {
      box.innerHTML = `<div class="flex-between" style="margin-bottom:12px;"><strong>Hospital Staff Directory</strong><button class="btn btn-primary btn-sm" onclick="HMSAdmin.addStaff()">+ Add Staff</button></div>
        <div class="table-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Shift</th><th>Salary</th><th>Action</th></tr></thead>
        <tbody>${db.staff.map(s => `<tr><td><strong>${escapeHtml(s.name)}</strong></td><td>${escapeHtml(s.role)}</td><td>${escapeHtml(s.dept)}</td><td>${escapeHtml(s.shift)}</td><td>${money(s.salary)}</td><td><button class="btn btn-danger btn-sm" onclick="HMSAdmin.removeStaff('${s.id}')">Remove</button></td></tr>`).join("")}</tbody></table></div>`;
    } else if (hospTab === "announcements") {
      box.innerHTML = `<div class="flex-between" style="margin-bottom:12px;"><strong>Announcements</strong><button class="btn btn-primary btn-sm" onclick="HMSAdmin.addAnnouncement()">+ Post Announcement</button></div>
        <div class="timeline">${db.announcements.map(a => `<div class="timeline-card"><div class="flex-between"><strong>${escapeHtml(a.title)}</strong><span class="badge badge-blue">${a.audience}</span></div><div class="muted" style="font-size:0.84rem;">${escapeHtml(a.message)} • ${a.date}</div></div>`).join("")}</div>`;
    } else if (hospTab === "schedReqs") {
      const reqs = db.scheduleRequests || [];
      box.innerHTML = reqs.length ? `<div class="timeline">${reqs.map(r => `<div class="timeline-card amber"><strong>${escapeHtml(r.doctorName)}</strong> — ${escapeHtml(r.note)}<div class="muted">${escapeHtml(r.date)}</div></div>`).join("")}</div>` : `<p class="muted">No schedule change requests from doctors yet.</p>`;
    }
  }

  function fillSettings(db) {
    document.getElementById("setHospName").value = db.settings.hospitalName;
    document.getElementById("setHospAddr").value = db.settings.address;
    document.getElementById("setHospPhone").value = db.settings.phone;
  }

  window.HMSAdmin = {
    go,
    accept: (id) => {
      confirmDialog("Accept Appointment", `Approve request ${id}? Patient & Doctor will be notified immediately.`, () => {
        try { APPT.updateStatus(id, "APPROVED"); showToast("Approved!", `${id} confirmed.`, "success"); renderAll(); }
        catch (e) { showToast("Error", e.message, "error"); }
      }, "Accept", false);
    },
    openReject: (id) => { document.getElementById("rejectApptId").value = id; document.getElementById("rejectReason").value = ""; openModal("rejectModal"); },
    openResched: (id) => {
      const db = load();
      const a = db.appointments.find(x => x.id === id);
      if (!a) return;
      document.getElementById("arId").value = id;
      document.getElementById("arDate").value = a.date >= todayOffset(0) ? a.date : todayOffset(1);
      const fill = () => {
        const res = APPT.getSlotsForDoctorDate(a.doctorId, document.getElementById("arDate").value, id);
        document.getElementById("arTime").innerHTML = res.ok
          ? res.slots.filter(s => s.available).map(s => `<option value="${s.time}">${s.time}</option>`).join("")
          : `<option value="">${escapeHtml(res.reason)}</option>`;
      };
      document.getElementById("arDate").onchange = fill;
      fill();
      openModal("reschedModal");
    },
    openDoctorModal: (id = "") => {
      const db = load();
      document.getElementById("docDept").innerHTML = db.departments.map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("");
      document.getElementById("doctorForm").reset();
      document.getElementById("docEditId").value = id;
      if (id) {
        const d = db.doctors.find(x => x.id === id);
        if (d) {
          document.getElementById("docModalTitle").textContent = `Edit ${d.name}`;
          document.getElementById("docName").value = d.name;
          document.getElementById("docEmail").value = d.email;
          document.getElementById("docDept").value = d.departmentId;
          document.getElementById("docSpec").value = d.specialization;
          document.getElementById("docQual").value = d.qualification;
          document.getElementById("docExp").value = d.experience;
          document.getElementById("docFee").value = d.fee;
          document.getElementById("docPhone").value = d.phone || "";
          document.getElementById("docDays").value = (d.workingDays || []).join(", ");
          document.getElementById("docHolidays").value = (d.holidays || []).join(", ");
        }
      } else {
        document.getElementById("docModalTitle").textContent = "Add New Doctor";
      }
      openModal("doctorModal");
    },
    toggleDocAvail: (id) => {
      const db = load();
      const d = db.doctors.find(x => x.id === id);
      if (d) { d.available = !d.available; save(db); showToast("Updated", `${d.name} availability updated.`, "info"); renderAll(); }
    },
    deleteDoctor: (id) => {
      confirmDialog("Delete Doctor", `Remove ${id} from hospital directory?`, () => {
        const db = load();
        db.doctors = db.doctors.filter(d => d.id !== id);
        save(db); showToast("Deleted", "Doctor removed.", "success"); renderAll();
      }, "Delete", true);
    },
    openPatientModal: (id = "") => {
      const db = load();
      document.getElementById("adminPatForm").reset();
      document.getElementById("patEditId").value = id;
      document.getElementById("patModalTitle").textContent = id ? "Edit Patient" : "Add Patient";
      if (id) {
        const p = db.patients.find(x => x.id === id);
        if (p) {
          document.getElementById("apName").value = p.name;
          document.getElementById("apEmail").value = p.email;
          document.getElementById("apPhone").value = p.phone;
          document.getElementById("apBlood").value = p.bloodGroup;
          document.getElementById("apGender").value = p.gender;
          document.getElementById("apDob").value = p.dob || "";
          document.getElementById("apAddr").value = p.address || "";
        }
      }
      openModal("patientModal");
    },
    togglePatStatus: (id) => {
      const db = load();
      const p = db.patients.find(x => x.id === id);
      if (p) { p.status = p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"; save(db); showToast("Status changed", `${p.name} is now ${p.status}.`, "info"); renderAll(); }
    },
    openBillModal: (id = "") => {
      const db = load();
      document.getElementById("billForm").reset();
      document.getElementById("billEditId").value = id;
      document.getElementById("billPatient").innerHTML = db.patients.map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${p.id})</option>`).join("");
      document.getElementById("billAppt").innerHTML = `<option value="">None</option>` + db.appointments.map(a => `<option value="${a.id}">${a.id} • ${a.date} (${a.status})</option>`).join("");
      if (id) {
        const b = db.bills.find(x => x.id === id);
        if (b) {
          document.getElementById("billModalTitle").textContent = `Edit ${b.id}`;
          document.getElementById("billPatient").value = b.patientId;
          document.getElementById("billAppt").value = b.appointmentId || "";
          document.getElementById("billConsult").value = b.consultationFee;
          document.getElementById("billLab").value = b.labFee;
          document.getElementById("billMed").value = b.medicineFee;
          document.getElementById("billStatus").value = b.status;
          document.getElementById("billNotes").value = b.notes || "";
        }
      } else {
        document.getElementById("billModalTitle").textContent = "Generate Patient Bill";
      }
      openModal("billModal");
    },
    markBillPaid: (id) => {
      const db = load();
      const b = db.bills.find(x => x.id === id);
      if (!b) return;
      BILL.updateBill(id, { consultationFee: b.consultationFee, labFee: b.labFee, medicineFee: b.medicineFee, status: "PAID" });
      showToast("Bill Paid", `${id} marked paid.`, "success");
      renderAll();
    },
    setHospTab: (tab, btn) => {
      hospTab = tab;
      document.querySelectorAll("[data-hosp-tab]").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      renderHospitalTab(load());
    },
    addDepartment: () => {
      const name = prompt("New department name:");
      if (!name) return;
      const db = load();
      db.departments.push({ id: uid("DEPT"), name: name.trim(), floor: 1, description: "Clinical department", status: "ACTIVE" });
      save(db); showToast("Added", `${name} created.`, "success"); renderAll();
    },
    addRoom: () => {
      const roomNo = prompt("Room number (e.g. 401):");
      if (!roomNo) return;
      const db = load();
      db.rooms.push({ id: uid("RM"), roomNo: roomNo.trim(), ward: "General", type: "Private", floor: 4, rate: 3200, status: "AVAILABLE" });
      save(db); showToast("Added", `Room ${roomNo} added.`, "success"); renderAll();
    },
    cycleRoom: (id) => {
      const db = load();
      const r = db.rooms.find(x => x.id === id);
      const order = ["AVAILABLE", "OCCUPIED", "MAINTENANCE"];
      if (r) { r.status = order[(order.indexOf(r.status) + 1) % order.length]; save(db); renderHospitalTab(db); }
    },
    addStaff: () => {
      const name = prompt("Worker full name:");
      if (!name) return;
      const role = prompt("Role (e.g. Nurse, Lab Tech, Security):", "Staff Nurse") || "Staff";
      const salary = Number(prompt("Monthly Salary (₹):", "30000")) || 25000;
      const db = load();
      db.staff.push({ id: uid("STF"), name: name.trim(), role: role.trim(), dept: "General", phone: "9800000000", shift: "Morning", salary, status: "ACTIVE" });
      save(db); showToast("Staff added", `${name} added to directory.`, "success"); renderAll();
    },
    removeStaff: (id) => {
      confirmDialog("Remove Staff", "Delete this worker from directory?", () => {
        const db = load(); db.staff = db.staff.filter(s => s.id !== id); save(db); renderHospitalTab(db);
      }, "Remove", true);
    },
    addAnnouncement: () => {
      const title = prompt("Announcement title:");
      if (!title) return;
      const msg = prompt("Message:");
      if (!msg) return;
      const db = load();
      db.announcements.unshift({ id: uid("ANN"), title: title.trim(), message: msg.trim(), audience: "ALL", date: todayOffset(0) });
      save(db); notify("patient", "ALL", title.trim(), msg.trim());
      showToast("Posted", "Announcement published to portals.", "success"); renderAll();
    },
    exportApptsCSV: () => {
      const db = load();
      exportCSV("appointments.csv", ["ID", "PatientID", "DoctorID", "Date", "Time", "Status", "Symptoms"], db.appointments.map(a => [a.id, a.patientId, a.doctorId, a.date, a.time, a.status, a.symptoms]));
    },
    exportPatientsCSV: () => {
      const db = load();
      exportCSV("patients.csv", ["ID", "Name", "Email", "Phone", "BloodGroup", "Status"], db.patients.map(p => [p.id, p.name, p.email, p.phone, p.bloodGroup, p.status]));
    },
    exportBillsCSV: () => {
      const db = load();
      exportCSV("bills.csv", ["BillID", "PatientID", "Date", "Consult", "Lab", "Medicine", "Total", "Status"], db.bills.map(b => [b.id, b.patientId, b.date, b.consultationFee, b.labFee, b.medicineFee, b.total, b.status]));
    },
    resetDemoData: () => {
      confirmDialog("Reset Database", "Restore initial demo doctors, patients, appointments & bills?", () => {
        reset(); showToast("Database reset", "Default demo records restored.", "info"); renderAll();
      }, "Reset Now", true);
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    session = requireRole("admin");
    if (!session) return;
    document.querySelectorAll(".nav-item[data-view]").forEach(btn => btn.addEventListener("click", () => go(btn.dataset.view)));
    document.getElementById("markNotifsReadBtn")?.addEventListener("click", () => markAllNotifsRead("admin", "ADM-1"));
    ["reqSearch", "reqStatusFilter", "patSearch"].forEach(id => document.getElementById(id)?.addEventListener("input", () => renderAll()));
    window.addEventListener("hms:theme", () => renderCharts(load()));

    document.getElementById("rejectForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      APPT.updateStatus(document.getElementById("rejectApptId").value, "REJECTED", document.getElementById("rejectReason").value.trim());
      closeModal("rejectModal"); showToast("Rejected", "Patient notified with reason.", "info"); renderAll();
    });

    document.getElementById("adminReschedForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        APPT.reschedule(document.getElementById("arId").value, document.getElementById("arDate").value, document.getElementById("arTime").value, "admin");
        closeModal("reschedModal"); showToast("Rescheduled", "Patient & Doctor notified.", "success"); renderAll();
      } catch (err) { showToast("Error", err.message, "error"); }
    });

    document.getElementById("doctorForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      const id = document.getElementById("docEditId").value;
      const days = document.getElementById("docDays").value.split(",").map(s => s.trim()).filter(Boolean);
      const hols = document.getElementById("docHolidays").value.split(",").map(s => s.trim()).filter(Boolean);
      const payload = {
        name: document.getElementById("docName").value.trim(),
        email: document.getElementById("docEmail").value.trim(),
        departmentId: document.getElementById("docDept").value,
        specialization: document.getElementById("docSpec").value.trim(),
        qualification: document.getElementById("docQual").value.trim(),
        experience: Number(document.getElementById("docExp").value) || 0,
        fee: Number(document.getElementById("docFee").value) || 0,
        phone: document.getElementById("docPhone").value.trim(),
        workingDays: days.length ? days : ["Mon", "Tue", "Wed", "Thu", "Fri"],
        holidays: hols
      };
      if (id) {
        const idx = db.doctors.findIndex(x => x.id === id);
        if (idx >= 0) db.doctors[idx] = { ...db.doctors[idx], ...payload };
      } else {
        db.doctors.unshift({ id: uid("DOC"), password: "Password@123", role: "doctor", photo: "assets/images/doc-vikram.jpg", status: "ACTIVE", available: true, slots: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"], ...payload });
      }
      save(db); closeModal("doctorModal"); showToast("Saved", "Doctor profile updated.", "success"); renderAll();
    });

    document.getElementById("adminPatForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      const id = document.getElementById("patEditId").value;
      const data = {
        name: document.getElementById("apName").value.trim(),
        email: document.getElementById("apEmail").value.trim(),
        phone: document.getElementById("apPhone").value.trim(),
        bloodGroup: document.getElementById("apBlood").value,
        gender: document.getElementById("apGender").value,
        dob: document.getElementById("apDob").value,
        address: document.getElementById("apAddr").value.trim()
      };
      if (id) {
        const idx = db.patients.findIndex(x => x.id === id);
        if (idx >= 0) db.patients[idx] = { ...db.patients[idx], ...data };
      } else {
        db.patients.unshift({ id: uid("PAT"), password: "Password@123", role: "patient", status: "ACTIVE", emergencyContact: "", medicalHistory: "", createdAt: todayOffset(0), ...data });
      }
      save(db); closeModal("patientModal"); showToast("Saved", "Patient record updated.", "success"); renderAll();
    });

    document.getElementById("billForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("billEditId").value;
      const payload = {
        patientId: document.getElementById("billPatient").value,
        appointmentId: document.getElementById("billAppt").value,
        consultationFee: document.getElementById("billConsult").value,
        labFee: document.getElementById("billLab").value,
        medicineFee: document.getElementById("billMed").value,
        status: document.getElementById("billStatus").value,
        notes: document.getElementById("billNotes").value
      };
      try {
        if (id) BILL.updateBill(id, payload);
        else BILL.createBill(payload);
        closeModal("billModal"); showToast("Invoice saved", "Patient dashboard updated.", "success"); renderAll();
      } catch (err) { showToast("Error", err.message, "error"); }
    });

    document.getElementById("settingsForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      db.settings.hospitalName = document.getElementById("setHospName").value.trim();
      db.settings.address = document.getElementById("setHospAddr").value.trim();
      db.settings.phone = document.getElementById("setHospPhone").value.trim();
      save(db); showToast("Settings saved", "Hospital profile updated.", "success");
    });

    renderAll();
  });
})();
