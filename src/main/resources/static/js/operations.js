/* ==========================================================================
   Smart Hospital Management System — Extended Operations (operations.js)
   Modules:
   1. Inline Department Quick-Add & Department Directory
   2. Doctor Weekly Timetable & Working Hours Calculator
   3. Doctor-Signed Patient Medical Reports (with drawn/typed signature + Print)
   4. Staff Directory & Payable Salary / Payroll (Doctors + All Hospital Workers)
   ========================================================================== */

(function () {
  const { showToast, escapeHtml, openModal, closeModal } = window.HMSUI;
  const API = window.HospitalAPI;

  const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  const DAY_SHORT = { MONDAY: "Mon", TUESDAY: "Tue", WEDNESDAY: "Wed", THURSDAY: "Thu", FRIDAY: "Fri", SATURDAY: "Sat", SUNDAY: "Sun" };

  let sharedState = {
    departments: [],
    doctors: [],
    patients: [],
    appointments: [],
    medicalRecords: [],
    schedules: []
  };

  let staffFilter = "ALL";
  let staffSearch = "";
  let sigPad = null;

  // Format currency in INR
  function money(amount) {
    const num = Number(amount) || 0;
    return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  }

  // Calculate shift hours between "HH:mm:ss" strings
  function calcHours(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    const [sh, sm] = String(startTime).split(":").map(Number);
    const [eh, em] = String(endTime).split(":").map(Number);
    const mins = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
    return mins > 0 ? mins / 60 : 0;
  }

  // Calculate total weekly active hours for a doctor
  function doctorWeeklyHours(doctorId) {
    return sharedState.schedules
      .filter(s => Number(s.doctor?.doctorId) === Number(doctorId) && s.active)
      .reduce((sum, s) => sum + calcHours(s.startTime, s.endTime), 0);
  }

  // Sync hook called by dashboard.js after every API refresh
  function sync(state) {
    sharedState = state;
    renderDepartmentsStrip();
    renderDoctorTimetable();
    populateReportDropdowns();
    renderSignedReports();
    renderPayroll();
  }

  /* ------------------------------------------------------------------------
     1. DEPARTMENTS STRIP & INLINE QUICK-ADD INSIDE ADD DOCTOR MODAL
     ------------------------------------------------------------------------ */
  function renderDepartmentsStrip() {
    const box = document.getElementById("departmentsStrip");
    if (!box) return;

    if (!sharedState.departments.length) {
      box.innerHTML = `<span class="muted" style="font-size:0.84rem;">No departments yet. Click <strong>+ Add Department</strong> to create one.</span>`;
      return;
    }

    box.innerHTML = sharedState.departments.map(d => {
      const count = sharedState.doctors.filter(doc => Number(doc.department?.departmentId) === Number(d.departmentId)).length;
      return `
        <div class="dept-chip">
          <span class="badge ${API.badgeClass(d.departmentStatus)}" style="padding:3px 9px;">${escapeHtml(d.departmentName)}</span>
          <small>Floor ${escapeHtml(d.floorNumber ?? 1)} • ${count} doctor(s)</small>
        </div>
      `;
    }).join("");
  }

  function toggleInlineDept(forceState = null) {
    const box = document.getElementById("inlineDeptBox");
    if (!box) return;
    if (forceState === null) box.classList.toggle("hidden");
    else box.classList.toggle("hidden", !forceState);
    if (!box.classList.contains("hidden")) {
      document.getElementById("inlineDeptName")?.focus();
    }
  }

  async function saveInlineDept() {
    const nameInput = document.getElementById("inlineDeptName");
    const floorInput = document.getElementById("inlineDeptFloor");
    const name = (nameInput?.value || "").trim();
    const floor = Number(floorInput?.value) || 1;
    if (!name) return showToast("Department name required", "Enter a department name first.", "warning");

    try {
      const created = await API.departments.create({
        departmentName: name,
        description: `${name} medical department`,
        floorNumber: floor,
        departmentStatus: "ACTIVE"
      });
      nameInput.value = "";
      toggleInlineDept(false);
      showToast("Department added", `${created.departmentName} created and selected.`, "success");
      await window.HMSDashboard?.refreshDataSilent?.();
      // Select newly created department inside Add Doctor modal
      const sel = document.getElementById("doctorDeptSelect");
      if (sel) sel.value = created.departmentId;
    } catch (err) {
      showToast("Department failed", err.message, "error");
    }
  }

  /* ------------------------------------------------------------------------
     2. DOCTOR WEEKLY TIMETABLE & WORKING HOURS
     ------------------------------------------------------------------------ */
  function renderDoctorTimetable() {
    const tbody = document.getElementById("doctorTimetableBody");
    const summaryHours = document.getElementById("totalHospitalWeeklyHours");
    if (!tbody) return;

    if (!sharedState.doctors.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="muted" style="text-align:center;padding:26px;">Add doctors first to manage their weekly timetable.</td></tr>`;
      if (summaryHours) summaryHours.textContent = "0 hrs";
      return;
    }

    let grandTotal = 0;
    tbody.innerHTML = sharedState.doctors.map(doc => {
      const weeklyHrs = doctorWeeklyHours(doc.doctorId);
      grandTotal += weeklyHrs;

      const dayCells = DAYS.map(day => {
        const shift = sharedState.schedules.find(
          s => Number(s.doctor?.doctorId) === Number(doc.doctorId) && String(s.dayOfWeek).toUpperCase() === day
        );
        if (!shift) {
          return `<td><button class="shift-empty-btn" type="button" onclick="HMSOps.openShiftModal(${doc.doctorId}, '${day}')">+ Add</button></td>`;
        }
        const hrs = calcHours(shift.startTime, shift.endTime);
        return `
          <td>
            <div class="shift-pill ${shift.active ? "" : "off"}" onclick="HMSOps.openShiftModal(${doc.doctorId}, '${day}', ${shift.scheduleId})" title="Click to edit or delete">
              <span>${API.formatTime(shift.startTime)}–${API.formatTime(shift.endTime)}</span>
              <small>${shift.active ? `${hrs.toFixed(1)}h • ${shift.slotDurationMinutes}m` : "Off Day"}</small>
            </div>
          </td>
        `;
      }).join("");

      return `
        <tr>
          <td>
            <strong>${escapeHtml(doc.doctorName)}</strong>
            <small class="muted" style="display:block;">${escapeHtml(doc.department?.departmentName || "General")} • ${escapeHtml(doc.specialization || "")}</small>
          </td>
          ${dayCells}
          <td><span class="hours-pill">${weeklyHrs.toFixed(1)} hrs/wk</span></td>
        </tr>
      `;
    }).join("");

    if (summaryHours) summaryHours.textContent = `${grandTotal.toFixed(1)} hrs/wk`;
  }

  function openShiftModal(doctorId = "", dayOfWeek = "MONDAY", scheduleId = null) {
    const form = document.getElementById("scheduleForm");
    if (!form) return;
    form.reset();

    const idField = document.getElementById("editScheduleId");
    const delBtn = document.getElementById("deleteScheduleBtn");
    const title = document.getElementById("scheduleModalTitle");
    const docSel = document.getElementById("scheduleDoctorSelect");
    if (docSel) docSel.value = doctorId || "";
    form.elements.dayOfWeek.value = dayOfWeek;

    if (scheduleId) {
      const existing = sharedState.schedules.find(s => Number(s.scheduleId) === Number(scheduleId));
      if (existing) {
        if (idField) idField.value = existing.scheduleId;
        if (docSel) docSel.value = existing.doctor?.doctorId || "";
        form.elements.dayOfWeek.value = existing.dayOfWeek;
        form.elements.startTime.value = API.formatTime(existing.startTime);
        form.elements.endTime.value = API.formatTime(existing.endTime);
        form.elements.slotDurationMinutes.value = existing.slotDurationMinutes || 30;
        form.elements.active.checked = Boolean(existing.active);
        if (delBtn) delBtn.classList.remove("hidden");
        if (title) title.textContent = `Edit Shift (${DAY_SHORT[existing.dayOfWeek] || existing.dayOfWeek})`;
      }
    } else {
      if (idField) idField.value = "";
      if (delBtn) delBtn.classList.add("hidden");
      if (title) title.textContent = "Configure Working Schedule";
    }
    openModal("scheduleModal");
  }

  async function saveOrUpdateSchedule(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const editId = document.getElementById("editScheduleId")?.value;
    const start = f.get("startTime");
    const end = f.get("endTime");
    const payload = {
      doctorId: Number(f.get("doctorId")),
      dayOfWeek: f.get("dayOfWeek"),
      startTime: start.length === 5 ? `${start}:00` : start,
      endTime: end.length === 5 ? `${end}:00` : end,
      slotDurationMinutes: Number(f.get("slotDurationMinutes")),
      active: e.target.elements.active.checked
    };

    try {
      if (editId) {
        await API.schedules.update(editId, payload);
        showToast("Shift updated", `${payload.dayOfWeek} timetable saved.`, "success");
      } else {
        await API.schedules.create(payload);
        showToast("Shift added", `${payload.dayOfWeek} working hours configured.`, "success");
      }
      closeModal("scheduleModal");
      await window.HMSDashboard?.refreshDataSilent?.();
    } catch (err) {
      showToast("Schedule error", err.message, "error");
    }
  }

  async function deleteCurrentSchedule() {
    const editId = document.getElementById("editScheduleId")?.value;
    if (!editId) return;
    if (!confirm("Remove this shift from the doctor's weekly timetable?")) return;
    try {
      await API.schedules.remove(editId);
      closeModal("scheduleModal");
      showToast("Shift removed", "Weekly timetable updated.", "success");
      await window.HMSDashboard?.refreshDataSilent?.();
    } catch (err) {
      showToast("Delete failed", err.message, "error");
    }
  }

  async function copyShiftMonFri() {
    const doctorId = Number(document.getElementById("scheduleDoctorSelect")?.value);
    const start = document.getElementById("scheduleForm")?.elements.startTime.value;
    const end = document.getElementById("scheduleForm")?.elements.endTime.value;
    const duration = Number(document.getElementById("scheduleForm")?.elements.slotDurationMinutes.value) || 30;
    const active = document.getElementById("scheduleForm")?.elements.active.checked ?? true;

    if (!doctorId || !start || !end) {
      return showToast("Missing info", "Select a doctor, start time, and end time first.", "warning");
    }

    const startTime = start.length === 5 ? `${start}:00` : start;
    const endTime = end.length === 5 ? `${end}:00` : end;
    let saved = 0;

    for (const day of ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]) {
      const existing = sharedState.schedules.find(
        s => Number(s.doctor?.doctorId) === doctorId && String(s.dayOfWeek).toUpperCase() === day
      );
      const payload = { doctorId, dayOfWeek: day, startTime, endTime, slotDurationMinutes: duration, active };
      try {
        if (existing) await API.schedules.update(existing.scheduleId, payload);
        else await API.schedules.create(payload);
        saved++;
      } catch {}
    }

    closeModal("scheduleModal");
    showToast("Timetable populated", `Applied ${start}–${end} shift to ${saved} weekday(s).`, "success");
    await window.HMSDashboard?.refreshDataSilent?.();
  }

  /* ------------------------------------------------------------------------
     3. DOCTOR-SIGNED PATIENT REPORTS (Canvas Signature + Printable Letterhead)
     ------------------------------------------------------------------------ */
  function initSignaturePad() {
    const canvas = document.getElementById("doctorSignatureCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let drawing = false;
    let hasInk = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0) {
        canvas.width = rect.width;
        canvas.height = 130;
        ctx.strokeStyle = "#1e3a8a";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }
    };

    const getPos = (evt) => {
      const rect = canvas.getBoundingClientRect();
      const touch = evt.touches ? evt.touches[0] : evt;
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    };

    const start = (e) => {
      drawing = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      e.preventDefault();
    };
    const move = (e) => {
      if (!drawing) return;
      hasInk = true;
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      e.preventDefault();
    };
    const end = () => { drawing = false; };

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);

    sigPad = {
      reset: () => {
        resize();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasInk = false;
      },
      getDataUrl: () => (hasInk ? canvas.toDataURL("image/png") : null)
    };
  }

  function populateReportDropdowns() {
    const sel = document.getElementById("reportAppointmentSelect");
    if (!sel) return;
    const prev = sel.value;
    const recordedIds = new Set(sharedState.medicalRecords.map(r => Number(r.appointment?.appointmentId)));
    const available = sharedState.appointments.filter(a => !recordedIds.has(Number(a.appointmentId)));

    sel.innerHTML = `<option value="">Select appointment (auto-fills patient &amp; doctor)</option>` +
      available.map(a =>
        `<option value="${a.appointmentId}">#${a.appointmentId} • ${escapeHtml(a.patient?.patientName || "Patient")} — ${escapeHtml(a.doctor?.doctorName || "Doctor")} (${escapeHtml(a.appointmentDate || "")})</option>`
      ).join("");
    if (prev) sel.value = prev;
  }

  function openSignedReportModal() {
    populateReportDropdowns();
    document.getElementById("signedReportForm")?.reset();
    openModal("signedReportModal");
    setTimeout(() => sigPad?.reset(), 120);
  }

  function renderSignedReports() {
    const tbody = document.getElementById("signedReportsBody");
    if (!tbody) return;

    if (!sharedState.medicalRecords.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center;padding:28px;">No doctor-signed reports yet. Click <strong>+ Create Signed Report</strong> to issue one linked to an appointment.</td></tr>`;
      return;
    }

    const sigs = API.signatures.getAll();
    tbody.innerHTML = [...sharedState.medicalRecords]
      .sort((a, b) => String(b.recordDate || "").localeCompare(String(a.recordDate || "")))
      .map(r => {
        const sig = sigs[String(r.recordId)];
        const isSigned = Boolean(sig && (sig.image || sig.typed));
        return `
          <tr>
            <td><strong>MR-${escapeHtml(r.recordId)}</strong></td>
            <td><strong>${escapeHtml(r.patient?.patientName || "—")}</strong><small class="muted" style="display:block;">ID #${escapeHtml(r.patient?.patientId || "")}</small></td>
            <td>${escapeHtml(r.doctor?.doctorName || "—")}<small class="muted" style="display:block;">${escapeHtml(r.doctor?.department?.departmentName || "General")}</small></td>
            <td>${escapeHtml(r.diagnosis || "Evaluation")}</td>
            <td>
              ${isSigned
                ? `<span class="badge badge-emerald">Signed</span><small class="muted" style="display:block;">${escapeHtml(sig.signedAt || "")}</small>`
                : `<span class="badge badge-amber">Unsigned</span>`
              }
            </td>
            <td>
              <button class="btn btn-primary btn-sm" type="button" onclick="HMSOps.viewSignedReport(${r.recordId})">View / Print</button>
            </td>
          </tr>
        `;
      }).join("");
  }

  function viewSignedReport(recordId) {
    const r = sharedState.medicalRecords.find(x => Number(x.recordId) === Number(recordId));
    if (!r) return;
    const sig = API.signatures.get(r.recordId);
    const p = r.patient || {};
    const d = r.doctor || {};
    const age = API.calculateAge(p.dateOfBirth);
    const reportDate = r.recordDate ? new Date(r.recordDate).toLocaleString() : new Date().toLocaleString();

    const sheet = document.getElementById("printableReportArea");
    if (!sheet) return;
    sheet.innerHTML = `
      <div class="print-letterhead">
        <div class="print-letterhead-brand">
          <img src="assets/icons/logo.svg" alt="MedCare SmartHMS">
          <div>
            <h3>MedCare SmartHMS Medical Center</h3>
            <small>Official Patient Clinical Report &amp; Prescription</small>
          </div>
        </div>
        <div style="text-align:right;font-size:0.8rem;color:#475569;">
          <strong>Report ID: MR-${escapeHtml(r.recordId)}</strong><br>
          Issued: ${escapeHtml(reportDate)}
        </div>
      </div>

      <div class="print-meta-grid">
        <div><span>Patient Name</span><strong>${escapeHtml(p.patientName || "—")} (#${escapeHtml(p.patientId || "")})</strong></div>
        <div><span>Age / Gender / Blood Group</span><strong>${age !== null ? `${age} yrs` : "—"} • ${escapeHtml(p.gender || "—")} • ${escapeHtml(p.bloodGroup || "—")}</strong></div>
        <div><span>Attending Doctor</span><strong>${escapeHtml(d.doctorName || "—")} (${escapeHtml(d.qualification || d.specialization || "MD")})</strong></div>
        <div><span>Department</span><strong>${escapeHtml(d.department?.departmentName || "General Medicine")}</strong></div>
        <div><span>Appointment Ref</span><strong>#${escapeHtml(r.appointment?.appointmentId || "—")} • ${escapeHtml(r.appointment?.appointmentDate || "")}</strong></div>
        <div><span>Contact</span><strong>${escapeHtml(p.phone || "—")} • ${escapeHtml(p.email || "—")}</strong></div>
      </div>

      <div class="print-section"><h4>Reported Symptoms</h4><p>${escapeHtml(r.symptoms || "None specified")}</p></div>
      <div class="print-section"><h4>Clinical Diagnosis</h4><p>${escapeHtml(r.diagnosis || "Pending evaluation")}</p></div>
      <div class="print-section"><h4>Prescription (Rx)</h4><p>${escapeHtml(r.prescription || "As advised by physician")}</p></div>
      <div class="print-section"><h4>Doctor's Notes &amp; Follow-up</h4><p>${escapeHtml(r.notes || "No additional notes")}</p></div>

      <div class="print-signature-row">
        <div>
          <span class="verified-stamp">✓ ${sig ? "Digitally Signed & Verified" : "Clinical Record"}</span>
          <div style="font-size:0.74rem;color:#64748b;margin-top:6px;">
            Verification Code: HMS-${escapeHtml(r.recordId)}-${String(r.appointment?.appointmentId || 0).padStart(3, "0")}
          </div>
        </div>
        <div class="sig-box">
          ${sig?.image
            ? `<img src="${sig.image}" alt="Doctor signature">`
            : `<div class="sig-typed">${escapeHtml(sig?.typed || d.doctorName || "Authorized Doctor")}</div>`
          }
          <div class="sig-line">${escapeHtml(d.doctorName || "Authorized Doctor")}</div>
          <small style="color:#64748b;">${escapeHtml(d.specialization || "Consultant")} • ${escapeHtml(sig?.signedAt || reportDate)}</small>
        </div>
      </div>
    `;
    openModal("viewSignedReportModal");
  }

  /* ------------------------------------------------------------------------
     4. HOSPITAL WORKFORCE & PAYABLE SALARY / PAYROLL (Doctors + All Workers)
     ------------------------------------------------------------------------ */
  function buildPayrollRows() {
    const docOverrides = API.staff.getDoctorOverrides();
    const doctorRows = sharedState.doctors.map(d => {
      const ov = docOverrides[String(d.doctorId)] || {};
      const completedAppts = sharedState.appointments.filter(
        a => Number(a.doctor?.doctorId) === Number(d.doctorId) && String(a.status).toUpperCase() === "COMPLETED"
      ).length;
      const weeklyHrs = doctorWeeklyHours(d.doctorId);
      const consultBonus = Math.round(completedAppts * (Number(d.consultationFee) || 0) * 0.25);
      const baseSalary = ov.baseSalary !== undefined ? Number(ov.baseSalary) : 120000;
      const allowances = ov.allowances !== undefined ? Number(ov.allowances) : (15000 + consultBonus);
      const deductions = ov.deductions !== undefined ? Number(ov.deductions) : 8500;
      const netPayable = Math.max(0, baseSalary + allowances - deductions);

      return {
        isDoctor: true,
        key: `DOC-${d.doctorId}`,
        empId: `DOC-${String(d.doctorId).padStart(3, "0")}`,
        doctorId: d.doctorId,
        name: d.doctorName,
        role: d.specialization || "Doctor",
        category: "Doctors",
        department: d.department?.departmentName || "General",
        phone: d.phone || "—",
        email: d.email || "—",
        shift: weeklyHrs > 0 ? `${weeklyHrs.toFixed(1)} hrs/wk` : "Not scheduled",
        joinDate: ov.joinDate || "—",
        baseSalary,
        allowances,
        deductions,
        netPayable,
        status: ov.status || "PENDING"
      };
    });

    const workers = API.staff.getAll().map(w => ({
      isDoctor: false,
      key: w.empId,
      ...w,
      netPayable: Math.max(0, (Number(w.baseSalary) || 0) + (Number(w.allowances) || 0) - (Number(w.deductions) || 0))
    }));

    return [...doctorRows, ...workers];
  }

  function renderPayroll() {
    const tbody = document.getElementById("payrollTableBody");
    if (!tbody) return;

    const allRows = buildPayrollRows();
    const totalPayable = allRows.reduce((s, r) => s + r.netPayable, 0);
    const totalPaid = allRows.filter(r => r.status === "PAID").reduce((s, r) => s + r.netPayable, 0);
    const totalPending = allRows.filter(r => r.status !== "PAID").reduce((s, r) => s + r.netPayable, 0);

    const kStaff = document.getElementById("payrollTotalStaff");
    const kTotal = document.getElementById("payrollTotalAmount");
    const kPaid = document.getElementById("payrollPaidAmount");
    const kPending = document.getElementById("payrollPendingAmount");
    if (kStaff) kStaff.textContent = allRows.length;
    if (kTotal) kTotal.textContent = money(totalPayable);
    if (kPaid) kPaid.textContent = money(totalPaid);
    if (kPending) kPending.textContent = money(totalPending);

    const q = staffSearch.trim().toLowerCase();
    const filtered = allRows.filter(r => {
      const catOk = staffFilter === "ALL" || r.category === staffFilter;
      const qOk = !q ||
        r.name.toLowerCase().includes(q) ||
        r.empId.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="muted" style="text-align:center;padding:28px;">No staff members match your filter.</td></tr>`;
      return;
    }

    const avatarColors = { Doctors: "", Nurses: "teal", "Lab & Pharmacy": "purple", Admin: "sky", "Support Staff": "teal" };
    tbody.innerHTML = filtered.map(r => `
      <tr>
        <td>
          <div class="cell-primary">
            <div class="avatar-circle ${avatarColors[r.category] || ""}">${escapeHtml(API.initials(r.name))}</div>
            <div>
              <strong>${escapeHtml(r.name)}</strong>
              <small>${escapeHtml(r.empId)} • ${escapeHtml(r.phone)}</small>
            </div>
          </div>
        </td>
        <td>
          <strong>${escapeHtml(r.role)}</strong>
          <small class="muted" style="display:block;">${escapeHtml(r.department)} • ${escapeHtml(r.category)}</small>
        </td>
        <td><small>${escapeHtml(r.shift)}</small></td>
        <td>${money(r.baseSalary)}</td>
        <td><span style="color:var(--emerald);font-weight:700;">+${money(r.allowances)}</span><br><small style="color:var(--danger);">-${money(r.deductions)}</small></td>
        <td><strong style="font-size:0.96rem;color:var(--primary);">${money(r.netPayable)}</strong></td>
        <td><span class="badge ${API.badgeClass(r.status)}">${escapeHtml(r.status)}</span></td>
        <td>
          <div class="table-actions">
            ${r.status !== "PAID"
              ? `<button class="btn btn-teal btn-sm" type="button" onclick="HMSOps.markPaid('${escapeHtml(r.key)}')">Pay</button>` : ""}
            <button class="btn btn-secondary btn-sm btn-icon" data-tooltip="Payslip" type="button" onclick="HMSOps.viewPayslip('${escapeHtml(r.key)}')">₹</button>
            <button class="btn btn-secondary btn-sm" data-tooltip="Modify details & salary" type="button" onclick="HMSOps.openEditPayroll('${escapeHtml(r.key)}')">Edit</button>
            ${r.isDoctor
              ? `<button class="btn btn-danger btn-sm" data-tooltip="Remove doctor" type="button" onclick="HMSDashboard.confirmDeleteDoctor(${r.doctorId})">Remove</button>`
              : `<button class="btn btn-danger btn-sm" data-tooltip="Remove worker" type="button" onclick="HMSOps.deleteWorker('${escapeHtml(r.empId)}')">Remove</button>`
            }
          </div>
        </td>
      </tr>
    `).join("");
  }

  function updateWorkerNetPreview() {
    const base = Number(document.getElementById("workerBaseSalary")?.value) || 0;
    const allow = Number(document.getElementById("workerAllowances")?.value) || 0;
    const ded = Number(document.getElementById("workerDeductions")?.value) || 0;
    const el = document.getElementById("workerNetPreview");
    if (el) el.textContent = money(Math.max(0, base + allow - ded));
  }

  function openAddWorkerModal() {
    document.getElementById("workerForm")?.reset();
    document.getElementById("editWorkerKey").value = "";
    document.getElementById("editWorkerIsDoctor").value = "0";
    document.getElementById("workerModalTitle").textContent = "Add Hospital Worker";
    const joinEl = document.getElementById("workerJoinDate");
    if (joinEl) { joinEl.value = API.todayISO(); joinEl.disabled = false; }
    const docBtn = document.getElementById("editDocProfileFromPayrollBtn");
    if (docBtn) docBtn.classList.add("hidden");
    ["workerName", "workerRole", "workerCategory", "workerDept", "workerPhone", "workerEmail", "workerShift"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = false;
    });
    updateWorkerNetPreview();
    openModal("workerModal");
  }

  function openEditPayroll(key) {
    const row = buildPayrollRows().find(r => r.key === key);
    if (!row) return;
    document.getElementById("editWorkerKey").value = row.key;
    document.getElementById("editWorkerIsDoctor").value = row.isDoctor ? "1" : "0";
    document.getElementById("workerModalTitle").textContent = row.isDoctor
      ? `Modify Doctor Salary — ${row.name}`
      : `Modify Worker — ${row.name}`;

    document.getElementById("workerName").value = row.name;
    document.getElementById("workerRole").value = row.role;
    document.getElementById("workerCategory").value = row.category;
    document.getElementById("workerDept").value = row.department;
    document.getElementById("workerPhone").value = row.phone === "—" ? "" : row.phone;
    document.getElementById("workerEmail").value = row.email === "—" ? "" : row.email;
    document.getElementById("workerShift").value = row.shift;
    const joinEl = document.getElementById("workerJoinDate");
    if (joinEl) {
      joinEl.value = row.joinDate && row.joinDate !== "—" ? row.joinDate : "";
      joinEl.disabled = row.isDoctor;
    }
    document.getElementById("workerBaseSalary").value = row.baseSalary;
    document.getElementById("workerAllowances").value = row.allowances;
    document.getElementById("workerDeductions").value = row.deductions;
    document.getElementById("workerPayStatus").value = row.status;

    const docBtn = document.getElementById("editDocProfileFromPayrollBtn");
    if (docBtn) {
      docBtn.classList.toggle("hidden", !row.isDoctor);
      docBtn.onclick = () => {
        closeModal("workerModal");
        window.HMSDashboard?.openEditDoctorModal(row.doctorId);
      };
    }

    // Doctor profile fields come from live DB; only salary/status are edited here
    ["workerName", "workerRole", "workerCategory", "workerDept", "workerPhone", "workerEmail", "workerShift"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = row.isDoctor;
    });
    updateWorkerNetPreview();
    openModal("workerModal");
  }

  function markPaid(key) {
    if (key.startsWith("DOC-")) {
      const docId = key.replace("DOC-", "");
      const ov = API.staff.getDoctorOverrides();
      ov[docId] = { ...(ov[docId] || {}), status: "PAID" };
      API.staff.saveDoctorOverrides(ov);
    } else {
      const list = API.staff.getAll();
      const target = list.find(w => w.empId === key);
      if (target) target.status = "PAID";
      API.staff.saveAll(list);
    }
    renderPayroll();
    showToast("Salary marked PAID", `Payment status updated for ${key}.`, "success");
  }

  function payAllPending() {
    if (!confirm("Mark all pending doctor and worker salaries as PAID for this month?")) return;
    const ov = API.staff.getDoctorOverrides();
    sharedState.doctors.forEach(d => {
      ov[String(d.doctorId)] = { ...(ov[String(d.doctorId)] || {}), status: "PAID" };
    });
    API.staff.saveDoctorOverrides(ov);

    const list = API.staff.getAll().map(w => ({ ...w, status: "PAID" }));
    API.staff.saveAll(list);
    renderPayroll();
    showToast("Payroll completed", "All doctor & worker salaries marked PAID.", "success");
  }

  function deleteWorker(empId) {
    const target = API.staff.getAll().find(w => w.empId === empId);
    if (!target) return;
    document.getElementById("entityDeleteTitle").textContent = "Remove Hospital Worker";
    document.getElementById("entityDeleteSub").textContent = `Employee ID: ${empId}`;
    document.getElementById("entityDeleteMessage").textContent =
      `Are you sure you want to remove "${target.name}" (${target.role}, ${target.department}) from the staff directory and payroll?`;
    const btn = document.getElementById("confirmEntityDeleteBtn");
    btn.onclick = () => {
      const list = API.staff.getAll().filter(w => w.empId !== empId);
      API.staff.saveAll(list);
      closeModal("confirmEntityDeleteModal");
      renderPayroll();
      showToast("Worker removed", `${target.name} (${empId}) deleted from staff payroll.`, "success");
    };
    openModal("confirmEntityDeleteModal");
  }

  function viewPayslip(key) {
    const r = buildPayrollRows().find(x => x.key === key);
    if (!r) return;
    const monthName = new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const area = document.getElementById("printablePayslipArea");
    if (!area) return;

    area.innerHTML = `
      <div class="print-letterhead">
        <div class="print-letterhead-brand">
          <img src="assets/icons/logo.svg" alt="MedCare SmartHMS">
          <div>
            <h3>MedCare SmartHMS — Salary Payslip</h3>
            <small>Pay Period: ${escapeHtml(monthName)}</small>
          </div>
        </div>
        <span class="badge ${API.badgeClass(r.status)}">${escapeHtml(r.status)}</span>
      </div>

      <div class="print-meta-grid">
        <div><span>Employee Name</span><strong>${escapeHtml(r.name)}</strong></div>
        <div><span>Employee ID</span><strong>${escapeHtml(r.empId)}</strong></div>
        <div><span>Role / Designation</span><strong>${escapeHtml(r.role)}</strong></div>
        <div><span>Department</span><strong>${escapeHtml(r.department)}</strong></div>
        <div><span>Shift / Weekly Hours</span><strong>${escapeHtml(r.shift)}</strong></div>
        <div><span>Contact</span><strong>${escapeHtml(r.phone)} • ${escapeHtml(r.email)}</strong></div>
      </div>

      <table class="payslip-table">
        <tr><td>Basic Monthly Salary</td><td class="text-right"><strong>${money(r.baseSalary)}</strong></td></tr>
        <tr><td>Allowances / Consultation Incentives</td><td class="text-right" style="color:#059669;"><strong>+${money(r.allowances)}</strong></td></tr>
        <tr><td>Tax &amp; Statutory Deductions</td><td class="text-right" style="color:#e11d48;"><strong>-${money(r.deductions)}</strong></td></tr>
        <tr class="total"><td>Net Payable Salary</td><td class="text-right">${money(r.netPayable)}</td></tr>
      </table>

      <div class="print-signature-row">
        <div style="font-size:0.78rem;color:#64748b;">Generated electronically by MedCare SmartHMS Payroll Desk.</div>
        <div class="sig-box"><div class="sig-line">Hospital Finance &amp; HR Officer</div></div>
      </div>
    `;
    openModal("payslipModal");
  }

  function exportPayrollCSV() {
    const rows = buildPayrollRows();
    API.downloadCSV("hospital-payroll.csv",
      ["Emp ID", "Name", "Category", "Role", "Department", "Phone", "Email", "Shift/Hours", "Base Salary", "Allowances", "Deductions", "Net Payable", "Status"],
      rows.map(r => [r.empId, r.name, r.category, r.role, r.department, r.phone, r.email, r.shift, r.baseSalary, r.allowances, r.deductions, r.netPayable, r.status])
    );
    showToast("Payroll CSV exported", `Downloaded ${rows.length} employee rows.`, "success");
  }

  // Dedicated Print helper
  function printElement(elementId) {
    document.querySelectorAll(".print-area").forEach(el => el.classList.remove("print-area"));
    const target = document.getElementById(elementId);
    if (!target) return;
    target.classList.add("print-area");
    window.print();
    setTimeout(() => target.classList.remove("print-area"), 500);
  }

  // Expose API globally
  window.HMSOps = {
    sync,
    toggleInlineDept,
    saveInlineDept,
    openShiftModal,
    deleteCurrentSchedule,
    copyShiftMonFri,
    openSignedReportModal,
    viewSignedReport,
    clearSignature: () => sigPad?.reset(),
    openAddWorkerModal,
    openEditPayroll,
    markPaid,
    payAllPending,
    deleteWorker,
    viewPayslip,
    exportPayrollCSV,
    printElement,
    setStaffFilter: (cat, btnEl) => {
      staffFilter = cat;
      document.querySelectorAll("[data-staff-filter]").forEach(b => b.classList.remove("active"));
      if (btnEl) btnEl.classList.add("active");
      renderPayroll();
    }
  };

  // Wire up forms & controls on DOMContentLoaded
  document.addEventListener("DOMContentLoaded", () => {
    initSignaturePad();

    // Schedule modal submit (replaces default create-only handler)
    document.getElementById("scheduleForm")?.addEventListener("submit", saveOrUpdateSchedule);

    // Report auto-fill preview when selecting appointment
    document.getElementById("reportAppointmentSelect")?.addEventListener("change", (e) => {
      const a = sharedState.appointments.find(x => Number(x.appointmentId) === Number(e.target.value));
      const preview = document.getElementById("reportApptPreview");
      const typed = document.getElementById("doctorTypedSig");
      if (preview) {
        preview.textContent = a
          ? `Patient: ${a.patient?.patientName || "—"} • Doctor: ${a.doctor?.doctorName || "—"} (${a.doctor?.department?.departmentName || "General"}) • Date: ${a.appointmentDate || ""}`
          : "Select an appointment to link patient and attending doctor automatically.";
      }
      if (typed && a?.doctor?.doctorName) typed.value = a.doctor.doctorName;
    });

    // Save Signed Report -> POST /api/medical-records + persist signature
    document.getElementById("signedReportForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const apptId = Number(document.getElementById("reportAppointmentSelect").value);
      const appt = sharedState.appointments.find(x => Number(x.appointmentId) === apptId);
      if (!appt) return showToast("Appointment required", "Select an appointment to issue a report.", "warning");

      const f = new FormData(e.target);
      const drawn = sigPad?.getDataUrl() || null;
      const typed = (f.get("typedSignature") || "").trim() || appt.doctor?.doctorName || "Authorized Doctor";

      try {
        const record = await API.medicalRecords.create({
          patientId: appt.patient.patientId,
          doctorId: appt.doctor.doctorId,
          appointmentId: appt.appointmentId,
          symptoms: (f.get("symptoms") || "").trim(),
          diagnosis: (f.get("diagnosis") || "").trim(),
          prescription: (f.get("prescription") || "").trim(),
          notes: (f.get("notes") || "").trim()
        });
        API.signatures.set(record.recordId, {
          image: drawn,
          typed,
          signedAt: new Date().toLocaleString()
        });
        closeModal("signedReportModal");
        showToast("Report signed & saved", `Medical Report MR-${record.recordId} issued.`, "success");
        await window.HMSDashboard?.refreshDataSilent?.();
        viewSignedReport(record.recordId);
      } catch (err) {
        showToast("Report save failed", err.message, "error");
      }
    });

    // Staff & Payroll search & live net payable preview
    document.getElementById("payrollSearchInput")?.addEventListener("input", (e) => {
      staffSearch = e.target.value;
      renderPayroll();
    });
    ["workerBaseSalary", "workerAllowances", "workerDeductions"].forEach(id => {
      document.getElementById(id)?.addEventListener("input", updateWorkerNetPreview);
    });

    // Add / Edit Worker or Doctor salary form
    document.getElementById("workerForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const key = document.getElementById("editWorkerKey").value;
      const isDoc = document.getElementById("editWorkerIsDoctor").value === "1";
      const baseSalary = Number(document.getElementById("workerBaseSalary").value) || 0;
      const allowances = Number(document.getElementById("workerAllowances").value) || 0;
      const deductions = Number(document.getElementById("workerDeductions").value) || 0;
      const status = document.getElementById("workerPayStatus").value;

      if (isDoc) {
        const docId = key.replace("DOC-", "");
        const ov = API.staff.getDoctorOverrides();
        ov[docId] = { ...(ov[docId] || {}), baseSalary, allowances, deductions, status };
        API.staff.saveDoctorOverrides(ov);
        showToast("Doctor salary updated", "Payable amount recalculated.", "success");
      } else {
        const list = API.staff.getAll();
        const entry = {
          empId: key || `EMP-${Date.now().toString().slice(-4)}`,
          name: document.getElementById("workerName").value.trim(),
          role: document.getElementById("workerRole").value.trim(),
          category: document.getElementById("workerCategory").value,
          department: document.getElementById("workerDept").value.trim(),
          phone: document.getElementById("workerPhone").value.trim() || "—",
          email: document.getElementById("workerEmail").value.trim() || "—",
          shift: document.getElementById("workerShift").value.trim() || "General (09:00–17:00)",
          joinDate: document.getElementById("workerJoinDate")?.value || API.todayISO(),
          baseSalary,
          allowances,
          deductions,
          status
        };
        if (key) {
          const idx = list.findIndex(w => w.empId === key);
          if (idx >= 0) list[idx] = { ...list[idx], ...entry };
        } else {
          list.unshift(entry);
        }
        API.staff.saveAll(list);
        showToast(key ? "Worker updated" : "Worker added", `${entry.name} saved to staff payroll.`, "success");
      }

      closeModal("workerModal");
      renderPayroll();
    });
  });
})();
