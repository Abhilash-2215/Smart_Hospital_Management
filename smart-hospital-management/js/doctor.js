/* ==========================================================================
   Smart Hospital Management System — Doctor Portal Logic (js/doctor.js)
   ========================================================================== */

(function () {
  const { load, save, uid, requireRole, todayOffset, notify } = window.HMSDB;
  const { escapeHtml, initials, badgeClass, showToast, openModal, closeModal, animateCounter, renderNotifications, markAllNotifsRead } = window.HMSUI;
  const APPT = window.HMSAppointments;

  let session = null;
  let calView = "month";

  function go(view) {
    document.querySelectorAll(".view-section").forEach(s => s.classList.toggle("active", s.dataset.view === view));
    document.querySelectorAll(".nav-item[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    document.body.classList.remove("sidebar-mobile-open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
    renderAll();
  }

  function renderAll() {
    const db = load();
    const me = db.doctors.find(d => d.id === session.id);
    if (!me) return;

    document.getElementById("sideName").textContent = me.name;
    document.getElementById("sideSpec").textContent = me.specialization;
    if (me.photo) document.getElementById("docSidePhoto").src = me.photo;

    const myAppts = db.appointments.filter(a => a.doctorId === me.id && ["APPROVED", "COMPLETED"].includes(a.status));
    const today = todayOffset(0);
    const todays = myAppts.filter(a => a.date === today && a.status === "APPROVED");
    const upcoming = myAppts.filter(a => a.date >= today && a.status === "APPROVED");
    const completed = myAppts.filter(a => a.status === "COMPLETED");

    animateCounter(document.getElementById("dkToday"), todays.length);
    animateCounter(document.getElementById("dkUpcoming"), upcoming.length);
    animateCounter(document.getElementById("dkCompleted"), completed.length);
    document.getElementById("navTodayBadge").textContent = todays.length;

    renderNotifications("doctor", me.id);

    document.getElementById("docTodayList").innerHTML = todays.length ? todays.map(a => {
      const p = db.patients.find(x => x.id === a.patientId);
      return `<div class="timeline-card">
        <div class="flex-between">
          <div><strong>${escapeHtml(a.time)} — ${escapeHtml(p?.name || "Patient")}</strong> (${escapeHtml(a.id)})<br><small class="muted">${escapeHtml(a.symptoms)}</small></div>
          <div class="flex-row">
            <button class="btn btn-secondary btn-sm" onclick="HMSDoctor.viewHistory('${a.patientId}')">History</button>
            <button class="btn btn-primary btn-sm" onclick="HMSDoctor.openConsult('${a.id}')">Complete &amp; Write Rx</button>
          </div>
        </div>
      </div>`;
    }).join("") : `<div class="empty-state"><h4>No approved visits scheduled for today</h4><p>Admin-approved appointments automatically appear here.</p></div>`;

    document.getElementById("docApptsBody").innerHTML = myAppts.length ? myAppts.map(a => {
      const p = db.patients.find(x => x.id === a.patientId);
      return `<tr>
        <td><strong>${escapeHtml(a.id)}</strong></td>
        <td>${escapeHtml(p?.name || a.patientId)}</td>
        <td>${escapeHtml(a.date)} • ${escapeHtml(a.time)}</td>
        <td>${escapeHtml(a.symptoms)}</td>
        <td><span class="badge ${badgeClass(a.status)}">${a.status}</span></td>
        <td><div class="table-actions">
          <button class="btn btn-secondary btn-sm" onclick="HMSDoctor.viewHistory('${a.patientId}')">History</button>
          ${a.status === "APPROVED" ? `<button class="btn btn-teal btn-sm" onclick="HMSDoctor.openConsult('${a.id}')">Consult</button>` : ""}
        </div></td>
      </tr>`;
    }).join("") : `<tr><td colspan="6" class="muted" style="text-align:center;padding:24px;">No consultations yet.</td></tr>`;

    const patIds = [...new Set(myAppts.map(a => a.patientId))];
    document.getElementById("docPatientsGrid").innerHTML = patIds.length ? patIds.map(pid => {
      const p = db.patients.find(x => x.id === pid);
      if (!p) return "";
      return `<div class="mini-card">
        <div class="cell-user"><div class="avatar teal">${escapeHtml(initials(p.name))}</div><div><strong>${escapeHtml(p.name)}</strong><br><small class="muted">${p.bloodGroup} • ${p.gender}</small></div></div>
        <small class="muted">${escapeHtml(p.medicalHistory || "No chronic conditions logged")}</small>
        <button class="btn btn-secondary btn-sm" onclick="HMSDoctor.viewHistory('${p.id}')">View Medical History</button>
      </div>`;
    }).join("") : `<p class="muted">No assigned patients yet.</p>`;

    APPT.renderCalendar("doctorCalendar", myAppts, { view: calView, refDate: today, role: "doctor" });

    document.getElementById("docAvailText").innerHTML = `Current status: <span class="badge ${me.available ? "badge-available" : "badge-unavailable"}">${me.available ? "AVAILABLE" : "UNAVAILABLE"}</span> • Working days: <strong>${me.workingDays.join(", ")}</strong>`;
  }

  window.HMSDoctor = {
    go,
    setCal: (v) => {
      calView = v;
      document.querySelectorAll(".cal-tab").forEach(t => t.classList.toggle("active", t.dataset.cal === v));
      renderAll();
    },
    openConsult: (apptId) => {
      const db = load();
      const a = db.appointments.find(x => x.id === apptId);
      const p = db.patients.find(x => x.id === a?.patientId);
      document.getElementById("consultForm").reset();
      document.getElementById("cApptId").value = apptId;
      document.getElementById("consultTitle").textContent = `Consultation — ${p?.name || "Patient"} (${apptId})`;
      openModal("consultModal");
    },
    viewHistory: (patientId) => {
      const db = load();
      const p = db.patients.find(x => x.id === patientId);
      const recs = db.medicalRecords.filter(r => r.patientId === patientId);
      document.getElementById("histTitle").textContent = `Medical History — ${p?.name || patientId}`;
      document.getElementById("histBody").innerHTML = recs.length ? recs.map(r => `
        <div class="timeline-card lavender">
          <strong>${escapeHtml(r.diagnosis)}</strong> <small class="muted">• ${escapeHtml(r.date)}</small>
          <div style="font-size:0.84rem;margin-top:4px;white-space:pre-line;"><strong>Rx:</strong> ${escapeHtml(r.prescription)}</div>
          <small class="muted">Labs: ${escapeHtml((r.labTests || []).join(", ") || "None")} • Notes: ${escapeHtml(r.notes || "—")}</small>
        </div>`).join("") : `<p class="muted">No previous medical records on file.</p>`;
      openModal("patHistModal");
    },
    toggleAvailability: () => {
      const db = load();
      const me = db.doctors.find(d => d.id === session.id);
      if (!me) return;
      me.available = !me.available;
      save(db);
      showToast("Availability updated", `You are now ${me.available ? "AVAILABLE" : "UNAVAILABLE"}.`, "info");
      renderAll();
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    session = requireRole("doctor");
    if (!session) return;
    document.querySelectorAll(".nav-item[data-view]").forEach(b => b.addEventListener("click", () => go(b.dataset.view)));
    document.getElementById("markNotifsReadBtn")?.addEventListener("click", () => markAllNotifsRead("doctor", session.id));

    document.getElementById("consultForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const db = load();
      const apptId = document.getElementById("cApptId").value;
      const a = db.appointments.find(x => x.id === apptId);
      if (!a) return;

      const labs = document.getElementById("cLabs").value.split(",").map(s => s.trim()).filter(Boolean);
      const followUp = document.getElementById("cFollowUp").value;
      db.medicalRecords.unshift({
        id: uid("MR"),
        appointmentId: a.id,
        patientId: a.patientId,
        doctorId: a.doctorId,
        date: todayOffset(0),
        diagnosis: document.getElementById("cDiagnosis").value.trim(),
        prescription: document.getElementById("cRx").value.trim(),
        labTests: labs,
        notes: document.getElementById("cNotes").value.trim(),
        followUpDate: followUp
      });
      save(db);

      APPT.updateStatus(a.id, "COMPLETED");
      if (followUp && followUp >= todayOffset(0)) {
        const db2 = load();
        const doc = db2.doctors.find(d => d.id === a.doctorId);
        db2.appointments.unshift({
          id: uid("APP"), patientId: a.patientId, doctorId: a.doctorId, departmentId: a.departmentId,
          date: followUp, time: doc?.slots?.[0] || "10:00", symptoms: "Scheduled doctor follow-up", reason: "Follow-up", status: "PENDING", rejectionReason: "", createdAt: todayOffset(0)
        });
        save(db2);
        notify("admin", "ADM-1", "Follow-up Scheduled", `${session.name} requested a follow-up on ${followUp} for ${a.patientId}.`);
      }

      closeModal("consultModal");
      showToast("Consultation saved!", "Prescription sent to patient & Admin alerted for billing.", "success");
      renderAll();
    });

    document.getElementById("schedReqForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const note = document.getElementById("schedReqNote").value.trim();
      const db = load();
      db.scheduleRequests = db.scheduleRequests || [];
      db.scheduleRequests.unshift({ id: uid("SR"), doctorId: session.id, doctorName: session.name, note, date: todayOffset(0) });
      save(db);
      notify("admin", "ADM-1", "Doctor Schedule Request", `${session.name}: ${note}`);
      e.target.reset();
      showToast("Request sent", "Admin Desk notified.", "success");
    });

    renderAll();
  });
})();
