/* ==========================================================================
   Smart Hospital Management System — Appointments & Calendar (js/appointments.js)
   Handles: Conflict/holiday checks, Booking, Approval/Rejection/Reschedule,
            Notifications across dashboards, and Daily/Weekly/Monthly Calendar.
   ========================================================================== */

(function () {
  const { load, save, uid, notify, todayOffset } = window.HMSDB;
  const { escapeHtml } = window.HMSUI;

  const DOW_MAP = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function getDayName(dateStr) {
    return DOW_MAP[new Date(`${dateStr}T00:00:00`).getDay()];
  }

  function isDoctorWorking(doctor, dateStr) {
    if (!doctor || !doctor.available || doctor.status === "INACTIVE") {
      return { ok: false, reason: "Doctor is currently unavailable." };
    }
    if ((doctor.holidays || []).includes(dateStr)) {
      return { ok: false, reason: `${doctor.name} is on holiday on ${dateStr}.` };
    }
    const dayName = getDayName(dateStr);
    if (doctor.workingDays?.length && !doctor.workingDays.includes(dayName)) {
      return { ok: false, reason: `${doctor.name} does not work on ${dayName}. Working days: ${doctor.workingDays.join(", ")}.` };
    }
    return { ok: true, reason: "" };
  }

  function getSlotsForDoctorDate(doctorId, dateStr, ignoreApptId = null) {
    const db = load();
    const doc = db.doctors.find(d => d.id === doctorId);
    if (!doc) return { ok: false, reason: "Doctor not found.", slots: [] };
    const work = isDoctorWorking(doc, dateStr);
    if (!work.ok) return { ok: false, reason: work.reason, slots: [] };

    const taken = new Set(
      db.appointments
        .filter(a => a.doctorId === doctorId && a.date === dateStr && a.id !== ignoreApptId && !["REJECTED", "CANCELLED"].includes(a.status))
        .map(a => a.time)
    );
    const slots = (doc.slots || []).map(time => ({ time, available: !taken.has(time) }));
    return { ok: true, reason: "", slots, doctor: doc };
  }

  function createRequest({ patientId, doctorId, departmentId, date, time, symptoms, reason }) {
    const db = load();
    const doc = db.doctors.find(d => d.id === doctorId);
    const pat = db.patients.find(p => p.id === patientId);
    if (!doc || !pat) throw new Error("Invalid patient or doctor selected.");
    if (!date || date < todayOffset(0)) throw new Error("Appointment date cannot be in the past.");

    const work = isDoctorWorking(doc, date);
    if (!work.ok) throw new Error(work.reason);

    const conflict = db.appointments.some(
      a => a.doctorId === doctorId && a.date === date && a.time === time && !["REJECTED", "CANCELLED"].includes(a.status)
    );
    if (conflict) throw new Error(`Time slot ${time} on ${date} is already booked for ${doc.name}.`);

    const duplicatePatient = db.appointments.some(
      a => a.patientId === patientId && a.doctorId === doctorId && a.date === date && a.time === time && !["REJECTED", "CANCELLED"].includes(a.status)
    );
    if (duplicatePatient) throw new Error("You already have an appointment request for this exact slot.");

    const appt = {
      id: uid("APP"),
      patientId, doctorId, departmentId: departmentId || doc.departmentId,
      date, time, symptoms: symptoms.trim(), reason: (reason || symptoms).trim(),
      status: "PENDING", rejectionReason: "", createdAt: todayOffset(0)
    };
    db.appointments.unshift(appt);
    save(db);
    notify("admin", "ADM-1", "New Appointment Request", `${pat.name} requested ${doc.name} on ${date} at ${time} (${appt.id}).`);
    return appt;
  }

  function updateStatus(apptId, status, rejectionReason = "") {
    const db = load();
    const a = db.appointments.find(x => x.id === apptId);
    if (!a) throw new Error("Appointment not found.");
    const doc = db.doctors.find(d => d.id === a.doctorId);
    const pat = db.patients.find(p => p.id === a.patientId);

    a.status = status;
    a.rejectionReason = status === "REJECTED" ? rejectionReason : "";
    save(db);

    if (status === "APPROVED") {
      notify("patient", a.patientId, "Appointment Approved", `Your appointment ${a.id} with ${doc?.name || "Doctor"} on ${a.date} at ${a.time} is confirmed!`);
      notify("doctor", a.doctorId, "New Approved Consultation", `${pat?.name || "Patient"} added to your schedule for ${a.date} at ${a.time} (${a.id}).`);
    } else if (status === "REJECTED") {
      notify("patient", a.patientId, "Appointment Rejected", `${a.id} was declined. Reason: ${rejectionReason || "Schedule unavailable."}`);
    } else if (status === "CANCELLED") {
      notify("admin", "ADM-1", "Appointment Cancelled", `${pat?.name || "Patient"} cancelled ${a.id}.`);
      notify("doctor", a.doctorId, "Appointment Cancelled", `${a.id} on ${a.date} at ${a.time} was cancelled.`);
    } else if (status === "COMPLETED") {
      notify("patient", a.patientId, "Consultation Completed", `Visit ${a.id} completed. View your prescription in Medical Records.`);
      notify("admin", "ADM-1", "Ready for Billing", `${doc?.name || "Doctor"} completed ${a.id} for ${pat?.name || "Patient"}. Generate bill now.`);
    }
    return a;
  }

  function reschedule(apptId, newDate, newTime, byRole = "admin") {
    const db = load();
    const a = db.appointments.find(x => x.id === apptId);
    if (!a) throw new Error("Appointment not found.");
    const check = getSlotsForDoctorDate(a.doctorId, newDate, a.id);
    if (!check.ok) throw new Error(check.reason);
    const slotObj = check.slots.find(s => s.time === newTime);
    if (slotObj && !slotObj.available) throw new Error(`Slot ${newTime} on ${newDate} is already occupied.`);

    a.date = newDate;
    a.time = newTime;
    a.status = byRole === "admin" ? "APPROVED" : "PENDING";
    save(db);

    const doc = db.doctors.find(d => d.id === a.doctorId);
    if (byRole === "admin") {
      notify("patient", a.patientId, "Appointment Rescheduled", `${a.id} moved to ${newDate} at ${newTime} with ${doc?.name || "Doctor"}.`);
      notify("doctor", a.doctorId, "Schedule Updated", `${a.id} rescheduled to ${newDate} at ${newTime}.`);
    } else {
      notify("admin", "ADM-1", "Reschedule Requested", `${a.id} requested move to ${newDate} at ${newTime}.`);
    }
    return a;
  }

  // Interactive Daily / Weekly / Monthly Calendar Renderer
  function renderCalendar(containerId, appointments, opts = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const db = load();
    const view = opts.view || "month";
    const refDate = opts.refDate ? new Date(`${opts.refDate}T00:00:00`) : new Date();
    const todayStr = todayOffset(0);

    const labelFor = (a) => {
      const other = opts.role === "doctor"
        ? (db.patients.find(p => p.id === a.patientId)?.name || "Patient")
        : (db.doctors.find(d => d.id === a.doctorId)?.name || "Doctor");
      return `${a.time} • ${other}`;
    };

    const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    if (view === "day") {
      const ds = toISO(refDate);
      const list = appointments.filter(a => a.date === ds).sort((x, y) => x.time.localeCompare(y.time));
      container.innerHTML = list.length ? `
        <div class="timeline">${list.map(a => `
          <div class="timeline-card ${a.status === "PENDING" ? "amber" : a.status === "COMPLETED" ? "lavender" : ""}">
            <div class="flex-between">
              <strong>${escapeHtml(labelFor(a))}</strong>
              <span class="badge ${window.HMSUI.badgeClass(a.status)}">${a.status}</span>
            </div>
            <small class="muted">${escapeHtml(a.reason || a.symptoms || "Consultation")} • ${a.id}</small>
          </div>`).join("")}
        </div>` : `<div class="empty-state"><h4>No appointments on ${ds}</h4><p>Select another date or switch to Week/Month view.</p></div>`;
      return;
    }

    if (view === "week") {
      const start = new Date(refDate);
      start.setDate(start.getDate() - start.getDay());
      const cols = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const ds = toISO(d);
        const dayAppts = appointments.filter(a => a.date === ds).sort((x, y) => x.time.localeCompare(y.time));
        return `
          <div class="cal-day ${ds === todayStr ? "today" : ""}" style="min-height:170px;">
            <div class="cal-day-num">${DOW_MAP[i]} ${d.getDate()}</div>
            ${dayAppts.map(a => `<div class="cal-event ${a.status}" title="${escapeHtml(a.id + ' - ' + a.status)}">${escapeHtml(labelFor(a))}</div>`).join("")}
          </div>`;
      }).join("");
      container.innerHTML = `<div class="cal-month-grid">${cols}</div>`;
      return;
    }

    // Monthly view
    const year = refDate.getFullYear();
    const month = refDate.getMonth();
    const first = new Date(year, month, 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());

    const headers = DOW_MAP.map(d => `<div class="cal-dow">${d}</div>`).join("");
    const cells = Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const ds = toISO(d);
      const isOther = d.getMonth() !== month;
      const dayAppts = appointments.filter(a => a.date === ds).sort((x, y) => x.time.localeCompare(y.time));
      return `
        <div class="cal-day ${isOther ? "other" : ""} ${ds === todayStr ? "today" : ""}">
          <div class="cal-day-num">${d.getDate()}</div>
          ${dayAppts.slice(0, 3).map(a => `<div class="cal-event ${a.status}" title="${escapeHtml(labelFor(a) + ' (' + a.status + ')')}">${escapeHtml(a.time)} ${escapeHtml(labelFor(a).split(" • ")[1] || "")}</div>`).join("")}
          ${dayAppts.length > 3 ? `<small class="muted">+${dayAppts.length - 3} more</small>` : ""}
        </div>`;
    }).join("");

    container.innerHTML = `<div class="cal-month-grid">${headers}${cells}</div>`;
  }

  window.HMSAppointments = { isDoctorWorking, getSlotsForDoctorDate, createRequest, updateStatus, reschedule, renderCalendar };
})();
