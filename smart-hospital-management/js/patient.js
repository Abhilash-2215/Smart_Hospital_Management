/* ==========================================================================
   Smart Hospital Management System — Patient Portal Logic (js/patient.js)
   ========================================================================== */

(function () {
  const { load, save, requireRole, todayOffset } = window.HMSDB;
  const { escapeHtml, money, initials, badgeClass, showToast, openModal, closeModal, confirmDialog, animateCounter, renderNotifications, markAllNotifsRead } = window.HMSUI;
  const APPT = window.HMSAppointments;
  const BILL = window.HMSBilling;

  let session = null;
  let calView = "month";
  let calDate = new Date();
  let billFilter = "ALL";

  const TITLES = {
    overview: ["Patient Dashboard", "Your health summary, approvals & billing"],
    book: ["Book Appointment", "Select department, doctor & conflict-free slot"],
    appointments: ["My Appointments", "Track request status, reschedule or cancel"],
    doctors: ["Doctor Directory", "Browse specialists, experience & fees"],
    schedule: ["My Schedule", "Interactive daily, weekly & monthly calendar"],
    billing: ["Billing & Payments", "Pay invoices & download payment receipts"],
    records: ["Medical Records", "Prescriptions, consultation notes & lab reports"],
    profile: ["My Profile", "Update personal details & password"]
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

  function currentPatient(db) {
    return db.patients.find(p => p.id === session.id);
  }

  function renderAll() {
    const db = load();
    const me = currentPatient(db);
    if (!me) return;

    document.getElementById("sideAvatar").textContent = initials(me.name);
    document.getElementById("sideName").textContent = me.name;
    document.getElementById("sideId").textContent = `${me.id} • ${me.bloodGroup || "O+"}`;
    document.getElementById("welcomeTitle").textContent = `Welcome back, ${me.name}!`;

    const myAppts = db.appointments.filter(a => a.patientId === me.id);
    const myBills = db.bills.filter(b => b.patientId === me.id);
    const myRecords = db.medicalRecords.filter(r => r.patientId === me.id);

    const pending = myAppts.filter(a => a.status === "PENDING").length;
    const approved = myAppts.filter(a => a.status === "APPROVED").length;
    const rejected = myAppts.filter(a => a.status === "REJECTED").length;
    const unpaid = myBills.filter(b => b.status !== "PAID");
    const unpaidTotal = unpaid.reduce((s, b) => s + b.total, 0);

    animateCounter(document.getElementById("kpiApproved"), approved);
    animateCounter(document.getElementById("kpiPending"), pending);
    animateCounter(document.getElementById("kpiRejected"), rejected);
    animateCounter(document.getElementById("kpiDue"), unpaidTotal, "₹");
    document.getElementById("navPendingBadge").textContent = pending;
    document.getElementById("navUnpaidBadge").textContent = unpaid.length;

    renderNotifications("patient", me.id);
    renderOverview(db, myAppts, myRecords);
    renderMyAppts(db, myAppts);
    renderDoctorDirectory(db);
    renderBookingDropdowns(db);
    renderCalendar(myAppts);
    renderBills(myBills);
    renderRecords(db, myRecords);
    fillProfile(me);
  }

  function renderOverview(db, myAppts, myRecords) {
    const upBox = document.getElementById("overviewUpcoming");
    const upcoming = myAppts.filter(a => ["APPROVED", "PENDING"].includes(a.status)).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).slice(0, 4);
    upBox.innerHTML = upcoming.length ? upcoming.map(a => {
      const doc = db.doctors.find(d => d.id === a.doctorId);
      return `<div class="timeline-card ${a.status === "PENDING" ? "amber" : ""}">
        <div class="flex-between"><strong>${escapeHtml(doc?.name || "Doctor")}</strong><span class="badge ${badgeClass(a.status)}">${a.status}</span></div>
        <small class="muted">${escapeHtml(a.date)} at ${escapeHtml(a.time)} • ${escapeHtml(a.reason || a.symptoms)}</small>
      </div>`;
    }).join("") : `<div class="empty-state"><h4>No upcoming visits</h4><button class="btn btn-primary btn-sm" onclick="HMSPatient.go('book')">Book Appointment</button></div>`;

    const annBox = document.getElementById("overviewAnnouncements");
    const anns = db.announcements.filter(x => x.audience === "ALL" || x.audience === "PATIENTS").slice(0, 2);
    const rx = myRecords.slice(0, 1);
    annBox.innerHTML = [
      ...rx.map(r => {
        const doc = db.doctors.find(d => d.id === r.doctorId);
        return `<div class="timeline-card lavender"><strong>Recent Prescription (${escapeHtml(r.id)})</strong><div style="font-size:0.83rem;">${escapeHtml(r.diagnosis)} — ${escapeHtml(doc?.name || "")}</div></div>`;
      }),
      ...anns.map(a => `<div class="timeline-card"><strong>${escapeHtml(a.title)}</strong><div class="muted" style="font-size:0.82rem;">${escapeHtml(a.message)}</div></div>`)
    ].join("") || `<p class="muted">No announcements right now.</p>`;
  }

  function renderBookingDropdowns(db) {
    const dSel = document.getElementById("bookDept");
    const docSel = document.getElementById("bookDoctor");
    const prevDept = dSel.value;
    const prevDoc = docSel.value;
    dSel.innerHTML = `<option value="">All Departments</option>` + db.departments.map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("");
    if (prevDept) dSel.value = prevDept;
    const activeDocs = db.doctors.filter(d => d.status === "ACTIVE" && (!dSel.value || d.departmentId === dSel.value));
    docSel.innerHTML = `<option value="">Select doctor</option>` + activeDocs.map(d => `<option value="${d.id}">${escapeHtml(d.name)} — ${escapeHtml(d.specialization)} (₹${d.fee})</option>`).join("");
    if (prevDoc && activeDocs.some(d => d.id === prevDoc)) docSel.value = prevDoc;
    const dateInput = document.getElementById("bookDate");
    if (!dateInput.value) dateInput.value = todayOffset(1);
    dateInput.min = todayOffset(0);
    renderBookSlots();
  }

  function renderBookSlots() {
    const docId = document.getElementById("bookDoctor").value;
    const date = document.getElementById("bookDate").value;
    const grid = document.getElementById("bookSlotGrid");
    const msg = document.getElementById("bookSlotMsg");
    const feeEl = document.getElementById("bookFeeInfo");
    const timeHidden = document.getElementById("bookSelectedTime");
    timeHidden.value = "";
    grid.innerHTML = "";
    if (!docId || !date) { msg.textContent = "Select a doctor and date to view available slots."; feeEl.textContent = ""; return; }

    const res = APPT.getSlotsForDoctorDate(docId, date);
    if (!res.ok) { msg.textContent = res.reason; feeEl.textContent = ""; return; }
    msg.textContent = `Available slots on ${date} (${res.doctor.workingDays.join(", ")})`;
    feeEl.textContent = `Consultation Fee: ${money(res.doctor.fee)}`;
    grid.innerHTML = res.slots.map(s =>
      `<button type="button" class="slot-btn" ${s.available ? "" : "disabled"} data-time="${s.time}">${s.time}${s.available ? "" : " • Taken"}</button>`
    ).join("");
    grid.querySelectorAll(".slot-btn:not(:disabled)").forEach(btn => {
      btn.addEventListener("click", () => {
        grid.querySelectorAll(".selected").forEach(x => x.classList.remove("selected"));
        btn.classList.add("selected");
        timeHidden.value = btn.dataset.time;
      });
    });
  }

  function renderMyAppts(db, myAppts) {
    const q = (document.getElementById("apptSearch").value || "").trim().toLowerCase();
    const st = document.getElementById("apptStatusFilter").value;
    const rows = myAppts.filter(a => {
      const doc = db.doctors.find(d => d.id === a.doctorId);
      const qOk = !q || a.id.toLowerCase().includes(q) || (doc?.name || "").toLowerCase().includes(q) || (a.symptoms || "").toLowerCase().includes(q);
      return qOk && (!st || a.status === st);
    });
    const tbody = document.getElementById("myApptsBody");
    tbody.innerHTML = rows.length ? rows.map(a => {
      const doc = db.doctors.find(d => d.id === a.doctorId);
      const dept = db.departments.find(x => x.id === a.departmentId);
      return `<tr>
        <td><strong>${escapeHtml(a.id)}</strong></td>
        <td><strong>${escapeHtml(doc?.name || "—")}</strong><br><small class="muted">${escapeHtml(dept?.name || "")}</small></td>
        <td>${escapeHtml(a.date)} • ${escapeHtml(a.time)}</td>
        <td>${escapeHtml(a.symptoms)}${a.rejectionReason ? `<br><small style="color:var(--rose);"><strong>Reason:</strong> ${escapeHtml(a.rejectionReason)}</small>` : ""}</td>
        <td><span class="badge ${badgeClass(a.status)}">${a.status}</span></td>
        <td>
          <div class="table-actions">
            ${["PENDING", "APPROVED"].includes(a.status) ? `
              <button class="btn btn-secondary btn-sm" onclick="HMSPatient.openResched('${a.id}')">Reschedule</button>
              <button class="btn btn-danger btn-sm" onclick="HMSPatient.cancelAppt('${a.id}')">Cancel</button>` : `<span class="muted">—</span>`}
          </div>
        </td>
      </tr>`;
    }).join("") : `<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">No matching appointments found.</td></tr>`;
  }

  function renderDoctorDirectory(db) {
    const filter = document.getElementById("docDeptFilter");
    const prev = filter.value;
    filter.innerHTML = `<option value="">All Departments</option>` + db.departments.map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("");
    if (prev) filter.value = prev;
    const q = (document.getElementById("docSearch").value || "").trim().toLowerCase();
    const list = db.doctors.filter(d => d.status === "ACTIVE" && (!filter.value || d.departmentId === filter.value) &&
      (!q || d.name.toLowerCase().includes(q) || d.specialization.toLowerCase().includes(q)));

    document.getElementById("patDoctorGrid").innerHTML = list.length ? list.map(d => {
      const dept = db.departments.find(x => x.id === d.departmentId);
      return `<article class="doctor-card">
        <div class="doctor-card-top">
          <img src="${escapeHtml(d.photo || 'assets/images/doc-arun.jpg')}" alt="${escapeHtml(d.name)}">
          <span class="badge ${d.available ? "badge-available" : "badge-unavailable"}">${d.available ? "Available" : "Unavailable"}</span>
        </div>
        <div class="doctor-card-body">
          <div><h4>${escapeHtml(d.name)}</h4><small class="muted">${escapeHtml(d.specialization)} • ${escapeHtml(dept?.name || "")}</small></div>
          <div class="doctor-card-stats">
            <div><span>Experience</span><strong>${d.experience} yrs</strong></div>
            <div><span>Fee</span><strong>${money(d.fee)}</strong></div>
            <div style="grid-column:1/-1;"><span>Working Days</span><strong>${d.workingDays.join(", ")}</strong></div>
          </div>
          <button class="btn btn-primary btn-sm" style="margin-top:auto;" onclick="HMSPatient.quickBookDoctor('${d.id}', '${d.departmentId}')">Book Appointment</button>
        </div>
      </article>`;
    }).join("") : `<div class="empty-state" style="grid-column:1/-1;"><h4>No doctors match your search</h4></div>`;
  }

  function renderCalendar(myAppts) {
    const label = calDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    document.getElementById("calTitle").textContent = calView === "day" ? calDate.toDateString() : label;
    const refISO = `${calDate.getFullYear()}-${String(calDate.getMonth() + 1).padStart(2, "0")}-${String(calDate.getDate()).padStart(2, "0")}`;
    APPT.renderCalendar("patientCalendar", myAppts, { view: calView, refDate: refISO, role: "patient" });
  }

  function renderBills(myBills) {
    const list = myBills.filter(b => billFilter === "ALL" || b.status === billFilter);
    document.getElementById("patBillsBody").innerHTML = list.length ? list.map(b => `<tr>
      <td><strong>${escapeHtml(b.id)}</strong>${b.receiptNo ? `<br><small class="muted">${escapeHtml(b.receiptNo)}</small>` : ""}</td>
      <td>${escapeHtml(b.date)}</td>
      <td><small>Consult ${money(b.consultationFee)} • Lab ${money(b.labFee)} • Meds ${money(b.medicineFee)}</small></td>
      <td><strong style="color:var(--primary);">${money(b.total)}</strong></td>
      <td><span class="badge ${badgeClass(b.status)}">${b.status}</span>${b.paymentMethod ? `<br><small class="muted">${escapeHtml(b.paymentMethod)}</small>` : ""}</td>
      <td><div class="table-actions">
        ${b.status !== "PAID" ? `<button class="btn btn-teal btn-sm" onclick="HMSPatient.pay('${b.id}')"><i class="fa-solid fa-credit-card"></i> Pay Now</button>` : ""}
        <button class="btn btn-secondary btn-sm" onclick="HMSBilling.openInvoiceModal('${b.id}')">Receipt</button>
        <button class="btn btn-secondary btn-sm btn-icon" title="Download" onclick="HMSBilling.downloadReceiptText('${b.id}')"><i class="fa-solid fa-download"></i></button>
      </div></td>
    </tr>`).join("") : `<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">No bills found.</td></tr>`;
  }

  function renderRecords(db, myRecords) {
    const box = document.getElementById("patRecordsList");
    box.innerHTML = myRecords.length ? myRecords.map(r => {
      const doc = db.doctors.find(d => d.id === r.doctorId);
      return `<div class="timeline-card lavender">
        <div class="flex-between">
          <div><strong>${escapeHtml(r.diagnosis)}</strong><br><small class="muted">${escapeHtml(r.id)} • ${escapeHtml(doc?.name || "Doctor")} • ${escapeHtml(r.date)}</small></div>
          <button class="btn btn-primary btn-sm" onclick="HMSPatient.viewRx('${r.id}')"><i class="fa-solid fa-print"></i> View / Download</button>
        </div>
        <p style="margin:8px 0 4px;font-size:0.85rem;white-space:pre-line;"><strong>Rx:</strong> ${escapeHtml(r.prescription)}</p>
        <small class="muted"><strong>Lab Tests:</strong> ${escapeHtml((r.labTests || []).join(", ") || "None")}${r.followUpDate ? ` • Follow-up: ${escapeHtml(r.followUpDate)}` : ""}</small>
      </div>`;
    }).join("") : `<div class="empty-state"><img src="assets/images/medical-team.jpg" alt="Empty"><h4>No medical records yet</h4><p>After your consultation is completed, prescriptions and lab reports appear here.</p></div>`;
  }

  function fillProfile(me) {
    document.getElementById("profName").value = me.name || "";
    document.getElementById("profPhone").value = me.phone || "";
    document.getElementById("profDob").value = me.dob || "";
    document.getElementById("profBlood").value = me.bloodGroup || "O+";
    document.getElementById("profEmergency").value = me.emergencyContact || "";
    document.getElementById("profAddress").value = me.address || "";
    document.getElementById("profHistory").value = me.medicalHistory || "";
  }

  window.HMSPatient = {
    go,
    quickBookDoctor: (docId, deptId) => {
      go("book");
      document.getElementById("bookDept").value = deptId;
      renderBookingDropdowns(load());
      document.getElementById("bookDoctor").value = docId;
      renderBookSlots();
    },
    cancelAppt: (id) => {
      confirmDialog("Cancel Appointment", `Are you sure you want to cancel ${id}?`, () => {
        try { APPT.updateStatus(id, "CANCELLED"); showToast("Cancelled", `${id} cancelled.`, "info"); renderAll(); }
        catch (e) { showToast("Error", e.message, "error"); }
      }, "Yes, Cancel", true);
    },
    openResched: (id) => {
      const db = load();
      const a = db.appointments.find(x => x.id === id);
      if (!a) return;
      document.getElementById("reschedId").value = id;
      document.getElementById("reschedDate").value = todayOffset(2);
      document.getElementById("reschedDate").min = todayOffset(0);
      const fillSlots = () => {
        const res = APPT.getSlotsForDoctorDate(a.doctorId, document.getElementById("reschedDate").value, id);
        document.getElementById("reschedTime").innerHTML = res.ok
          ? res.slots.filter(s => s.available).map(s => `<option value="${s.time}">${s.time}</option>`).join("")
          : `<option value="">${escapeHtml(res.reason)}</option>`;
      };
      document.getElementById("reschedDate").onchange = fillSlots;
      fillSlots();
      openModal("rescheduleModal");
    },
    pay: (billId) => BILL.openCheckoutModal(billId, () => renderAll()),
    viewRx: (recId) => {
      const db = load();
      const r = db.medicalRecords.find(x => x.id === recId);
      if (!r) return;
      const doc = db.doctors.find(d => d.id === r.doctorId);
      const me = currentPatient(db);
      document.getElementById("rxPrintArea").innerHTML = `
        <div class="print-head"><div><h3>${escapeHtml(db.settings.hospitalName)} — Prescription</h3><small style="color:#475569;">${escapeHtml(db.settings.address)}</small></div><strong>${escapeHtml(r.id)}</strong></div>
        <div class="print-meta">
          <div><span>Patient</span><strong>${escapeHtml(me?.name)} (${escapeHtml(me?.id)})</strong></div>
          <div><span>Blood / Gender</span><strong>${escapeHtml(me?.bloodGroup)} • ${escapeHtml(me?.gender)}</strong></div>
          <div><span>Doctor</span><strong>${escapeHtml(doc?.name)} (${escapeHtml(doc?.qualification)})</strong></div>
          <div><span>Date</span><strong>${escapeHtml(r.date)}</strong></div>
        </div>
        <div><h4 style="margin:0 0 4px;color:#0d9488;">Diagnosis</h4><p style="margin:0;">${escapeHtml(r.diagnosis)}</p></div>
        <div><h4 style="margin:0 0 4px;color:#2563eb;">Prescription (Rx)</h4><p style="margin:0;white-space:pre-line;">${escapeHtml(r.prescription)}</p></div>
        <div><h4 style="margin:0 0 4px;color:#7c3aed;">Lab Tests &amp; Reports</h4><p style="margin:0;">${escapeHtml((r.labTests || []).join(", ") || "None")}</p></div>
        <div><h4 style="margin:0 0 4px;color:#475569;">Doctor Notes</h4><p style="margin:0;">${escapeHtml(r.notes || "—")}</p></div>
        <div class="print-sig"><small style="color:#64748b;">Follow-up: ${escapeHtml(r.followUpDate || "As needed")}</small><div style="text-align:center;"><div class="sig-script">${escapeHtml(doc?.name || "")}</div><div style="border-top:1px solid #0f172a;font-size:0.78rem;font-weight:700;padding-top:3px;">Authorized Signature</div></div></div>`;
      openModal("rxModal");
    },
    setCalView: (v) => {
      calView = v;
      document.querySelectorAll(".cal-tab").forEach(t => t.classList.toggle("active", t.dataset.cal === v));
      renderAll();
    },
    shiftCal: (dir) => {
      if (calView === "day") calDate.setDate(calDate.getDate() + dir);
      else if (calView === "week") calDate.setDate(calDate.getDate() + dir * 7);
      else calDate.setMonth(calDate.getMonth() + dir);
      renderAll();
    },
    setBillFilter: (f, btn) => {
      billFilter = f;
      document.querySelectorAll("[data-bill-filter]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderAll();
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    session = requireRole("patient");
    if (!session) return;

    document.querySelectorAll(".nav-item[data-view]").forEach(btn => btn.addEventListener("click", () => go(btn.dataset.view)));
    document.getElementById("markNotifsReadBtn")?.addEventListener("click", () => markAllNotifsRead("patient", session.id));
    document.getElementById("bookDept")?.addEventListener("change", () => renderBookingDropdowns(load()));
    document.getElementById("bookDoctor")?.addEventListener("change", renderBookSlots);
    document.getElementById("bookDate")?.addEventListener("change", renderBookSlots);
    ["apptSearch", "apptStatusFilter"].forEach(id => document.getElementById(id)?.addEventListener("input", renderAll));
    ["docSearch", "docDeptFilter"].forEach(id => document.getElementById(id)?.addEventListener("input", () => renderDoctorDirectory(load())));

    document.getElementById("bookForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const time = document.getElementById("bookSelectedTime").value;
      if (!time) return showToast("Select a time slot", "Please click an available slot.", "warning");
      try {
        const appt = APPT.createRequest({
          patientId: session.id,
          doctorId: document.getElementById("bookDoctor").value,
          departmentId: document.getElementById("bookDept").value,
          date: document.getElementById("bookDate").value,
          time,
          symptoms: document.getElementById("bookSymptoms").value,
          reason: document.getElementById("bookReason").value
        });
        showToast("Request submitted!", `${appt.id} sent to Admin for approval.`, "success");
        e.target.reset();
        go("appointments");
      } catch (err) {
        showToast("Booking failed", err.message, "error");
      }
    });

    document.getElementById("rescheduleForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        APPT.reschedule(document.getElementById("reschedId").value, document.getElementById("reschedDate").value, document.getElementById("reschedTime").value, "patient");
        closeModal("rescheduleModal");
        showToast("Reschedule requested", "Awaiting admin confirmation.", "success");
        renderAll();
      } catch (err) {
        showToast("Reschedule failed", err.message, "error");
      }
    });

    document.getElementById("profileForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      const me = currentPatient(db);
      if (!me) return;
      me.name = document.getElementById("profName").value.trim();
      me.phone = document.getElementById("profPhone").value.trim();
      me.dob = document.getElementById("profDob").value;
      me.bloodGroup = document.getElementById("profBlood").value;
      me.emergencyContact = document.getElementById("profEmergency").value.trim();
      me.address = document.getElementById("profAddress").value.trim();
      me.medicalHistory = document.getElementById("profHistory").value.trim();
      save(db);
      showToast("Profile updated", "Your personal details are saved.", "success");
      renderAll();
    });

    document.getElementById("passwordForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      const me = currentPatient(db);
      const oldP = document.getElementById("oldPwd").value;
      const newP = document.getElementById("newPwd").value;
      const cnfP = document.getElementById("confirmPwd").value;
      if (me.password !== oldP) return showToast("Incorrect password", "Current password does not match.", "error");
      if (newP.length < 6) return showToast("Weak password", "Use at least 6 characters.", "warning");
      if (newP !== cnfP) return showToast("Mismatch", "New passwords do not match.", "error");
      me.password = newP;
      save(db);
      e.target.reset();
      showToast("Password changed", "Use your new password next sign-in.", "success");
    });

    renderAll();
  });
})();
