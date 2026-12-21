/* ==========================================================================
   Smart Hospital Management System — Patient Management (patients.js)
   Features: Add/Edit modal with validation, View Details modal, Delete confirm,
             Instant search (name/ID), Multi-filter (doctor, disease, age, status),
             Pagination, CSV Export, Skeleton loaders, Empty states, Toast alerts.
   ========================================================================== */

(function () {
  const { showToast, escapeHtml, openModal, closeModal, animateCounter } = window.HMSUI;
  const API = window.HospitalAPI;

  let allPatients = [];
  let filteredPatients = [];
  let appointments = [];
  let medicalRecords = [];
  let currentPage = 1;
  let pageSize = 6;
  let deleteTargetId = null;

  function showSkeletonRows() {
    const tbody = document.getElementById("patientsTableBody");
    if (!tbody) return;
    tbody.innerHTML = Array.from({ length: 5 }).map(() => `
      <tr>
        <td><div class="skeleton" style="height:36px;width:170px;"></div></td>
        <td><div class="skeleton" style="height:18px;width:60px;"></div></td>
        <td><div class="skeleton" style="height:18px;width:110px;"></div></td>
        <td><div class="skeleton" style="height:18px;width:120px;"></div></td>
        <td><div class="skeleton" style="height:18px;width:120px;"></div></td>
        <td><div class="skeleton" style="height:24px;width:85px;border-radius:999px;"></div></td>
        <td><div class="skeleton" style="height:30px;width:110px;"></div></td>
      </tr>
    `).join("");
  }

  async function loadPatients(notify = false) {
    showSkeletonRows();
    try {
      const [rawPatients, appts, recs] = await Promise.all([
        API.patients.getAll(),
        API.appointments.getAll().catch(() => []),
        API.medicalRecords.getAll().catch(() => [])
      ]);
      appointments = appts;
      medicalRecords = recs;
      allPatients = API.enrichPatients(rawPatients, appointments, medicalRecords);
      API.setConnectionStatus(true);
      updateFilterOptions();
      updateSummaryCards();
      applyFilters();
      if (notify) showToast("Patients synced", `Loaded ${allPatients.length} patient record(s).`, "success");
    } catch (err) {
      API.setConnectionStatus(false);
      allPatients = [];
      filteredPatients = [];
      renderTable();
      showToast("Failed to load patients", `Make sure Spring Boot is running on ${API.getApiBase()}.`, "error");
    }
  }

  function updateSummaryCards() {
    animateCounter(document.getElementById("statTotal"), allPatients.length);
    animateCounter(document.getElementById("statActive"), allPatients.filter(p => p.status === "ACTIVE").length);
    animateCounter(document.getElementById("statAdmitted"), allPatients.filter(p => p.status === "ADMITTED").length);
    animateCounter(document.getElementById("statDischarged"), allPatients.filter(p => p.status === "DISCHARGED").length);
    const badge = document.getElementById("navPatientsBadge");
    if (badge) badge.textContent = allPatients.length;
  }

  function updateFilterOptions() {
    const doctorSel = document.getElementById("filterDoctor");
    const diseaseSel = document.getElementById("filterDisease");

    const doctors = [...new Set(allPatients.map(p => p.doctorName).filter(Boolean))].sort();
    const diseases = [...new Set(allPatients.map(p => p.disease).filter(Boolean))].sort();

    if (doctorSel) {
      const prev = doctorSel.value;
      doctorSel.innerHTML = `<option value="">All Doctors</option>` +
        doctors.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("");
      doctorSel.value = prev;
    }

    if (diseaseSel) {
      const prev = diseaseSel.value;
      diseaseSel.innerHTML = `<option value="">All Diseases / Reasons</option>` +
        diseases.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("");
      diseaseSel.value = prev;
    }
  }

  function applyFilters() {
    const query = (document.getElementById("patientSearchInput")?.value || "").trim().toLowerCase();
    const doctorFilter = document.getElementById("filterDoctor")?.value || "";
    const diseaseFilter = document.getElementById("filterDisease")?.value || "";
    const ageFilter = document.getElementById("filterAge")?.value || "";
    const statusFilter = document.getElementById("filterStatus")?.value || "";

    filteredPatients = allPatients.filter(p => {
      const matchesSearch = !query ||
        (p.patientName || "").toLowerCase().includes(query) ||
        String(p.patientId || "").includes(query) ||
        (p.phone || "").toLowerCase().includes(query) ||
        (p.email || "").toLowerCase().includes(query);

      const matchesDoctor = !doctorFilter || p.doctorName === doctorFilter;
      const matchesDisease = !diseaseFilter || p.disease === diseaseFilter;
      const matchesStatus = !statusFilter || p.status === statusFilter;

      let matchesAge = true;
      if (ageFilter) {
        if (p.age === null) {
          matchesAge = false;
        } else if (ageFilter === "0-18") {
          matchesAge = p.age < 18;
        } else if (ageFilter === "18-40") {
          matchesAge = p.age >= 18 && p.age <= 40;
        } else if (ageFilter === "41-60") {
          matchesAge = p.age >= 41 && p.age <= 60;
        } else if (ageFilter === "60+") {
          matchesAge = p.age > 60;
        }
      }

      return matchesSearch && matchesDoctor && matchesDisease && matchesAge && matchesStatus;
    });

    currentPage = 1;
    renderTable();
  }

  function renderTable() {
    const tbody = document.getElementById("patientsTableBody");
    const paginationInfo = document.getElementById("paginationInfo");
    const pageButtons = document.getElementById("pageButtons");
    if (!tbody) return;

    const total = filteredPatients.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const pageItems = filteredPatients.slice(startIdx, startIdx + pageSize);

    if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="empty-state">
              <img src="assets/images/medical-team.jpg" alt="No patients found">
              <h4>No matching patients found</h4>
              <p>${allPatients.length === 0 ? "Add your first patient using the button below to get started." : "Try adjusting your search query or clearing filters."}</p>
              <button class="btn btn-primary btn-sm" onclick="HMSPatients.openAddModal()">+ Add New Patient</button>
            </div>
          </td>
        </tr>
      `;
      if (paginationInfo) paginationInfo.textContent = "Showing 0 of 0 patients";
      if (pageButtons) pageButtons.innerHTML = "";
      return;
    }

    const avatarColors = ["", "teal", "purple", "sky"];
    tbody.innerHTML = pageItems.map((p, idx) => `
      <tr>
        <td>
          <div class="cell-primary">
            <div class="avatar-circle ${avatarColors[idx % avatarColors.length]}">${escapeHtml(API.initials(p.patientName))}</div>
            <div>
              <strong>${escapeHtml(p.patientName)}</strong>
              <small>ID #${escapeHtml(p.patientId)} • ${escapeHtml(p.bloodGroup || "Blood N/A")}</small>
            </div>
          </div>
        </td>
        <td>
          <strong>${p.age !== null ? `${p.age} yrs` : "—"}</strong>
          <small class="muted" style="display:block;">${escapeHtml(p.gender || "—")}</small>
        </td>
        <td>
          <span>${escapeHtml(p.phone || "—")}</span>
          <small class="muted" style="display:block;">${escapeHtml(p.email || "—")}</small>
        </td>
        <td>
          <strong>${escapeHtml(p.doctorName)}</strong>
          <small class="muted" style="display:block;">${escapeHtml(p.departmentName)}</small>
        </td>
        <td>${escapeHtml(p.disease)}</td>
        <td>
          <span class="badge ${API.badgeClass(p.status)}">${escapeHtml(p.status)}</span>
          ${p.assignedRoom ? `<small class="muted" style="display:block;margin-top:2px;">Room ${escapeHtml(p.assignedRoom.roomNo)}</small>` : ""}
        </td>
        <td>
          <div class="table-actions">
            <button class="btn btn-secondary btn-sm btn-icon" data-tooltip="View details" onclick="HMSPatients.viewPatient(${p.patientId})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button class="btn btn-secondary btn-sm btn-icon" data-tooltip="Edit" onclick="HMSPatients.openEditModal(${p.patientId})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="btn btn-danger btn-sm btn-icon" data-tooltip="Delete" onclick="HMSPatients.confirmDelete(${p.patientId})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join("");

    const endIdx = Math.min(startIdx + pageSize, total);
    if (paginationInfo) {
      paginationInfo.textContent = `Showing ${startIdx + 1}–${endIdx} of ${total} patient(s)`;
    }

    if (pageButtons) {
      let html = `<button class="page-btn" ${currentPage === 1 ? "disabled" : ""} onclick="HMSPatients.goToPage(${currentPage - 1})">Prev</button>`;
      for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
          html += `<button class="page-btn ${i === currentPage ? "active" : ""}" onclick="HMSPatients.goToPage(${i})">${i}</button>`;
        } else if (Math.abs(i - currentPage) === 2) {
          html += `<span class="muted" style="padding:0 4px;">…</span>`;
        }
      }
      html += `<button class="page-btn" ${currentPage === totalPages ? "disabled" : ""} onclick="HMSPatients.goToPage(${currentPage + 1})">Next</button>`;
      pageButtons.innerHTML = html;
    }
  }

  // Inline Form Validation
  function clearValidation() {
    document.querySelectorAll("#patientForm .form-control").forEach(el => el.classList.remove("invalid"));
    document.querySelectorAll("#patientForm .field-error").forEach(el => el.textContent = "");
  }

  function setError(fieldId, msg) {
    const input = document.getElementById(fieldId);
    const err = document.getElementById(`${fieldId}Error`);
    if (input) input.classList.add("invalid");
    if (err) err.textContent = msg;
  }

  function validateForm() {
    clearValidation();
    let valid = true;
    const name = document.getElementById("patientName").value.trim();
    const email = document.getElementById("patientEmail").value.trim();
    const phone = document.getElementById("patientPhone").value.trim();
    const dob = document.getElementById("patientDob").value;

    if (name.length < 2) {
      setError("patientName", "Enter a valid full name (min 2 characters).");
      valid = false;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("patientEmail", "Enter a valid email address.");
      valid = false;
    }
    if (phone && !/^[0-9+\-\s]{7,15}$/.test(phone)) {
      setError("patientPhone", "Enter a valid phone number (7–15 digits).");
      valid = false;
    }
    if (dob && dob > API.todayISO()) {
      setError("patientDob", "Date of birth cannot be in the future.");
      valid = false;
    }
    return valid;
  }

  // Modals & CRUD
  function openAddModal() {
    clearValidation();
    document.getElementById("patientForm").reset();
    document.getElementById("editPatientId").value = "";
    document.getElementById("patientModalTitle").textContent = "Register New Patient";
    document.getElementById("patientModalSub").textContent = "Save directly to your Spring Boot MySQL database.";
    document.getElementById("patientSubmitBtn").textContent = "Register Patient";
    openModal("patientModal");
  }

  function openEditModal(id) {
    const p = allPatients.find(x => Number(x.patientId) === Number(id));
    if (!p) return;
    clearValidation();
    document.getElementById("editPatientId").value = p.patientId;
    document.getElementById("patientName").value = p.patientName || "";
    document.getElementById("patientEmail").value = p.email || "";
    document.getElementById("patientPhone").value = p.phone || "";
    document.getElementById("patientDob").value = p.dateOfBirth || "";
    document.getElementById("patientGender").value = p.gender || "";
    document.getElementById("patientBloodGroup").value = p.bloodGroup || "";
    document.getElementById("patientAddress").value = p.address || "";
    document.getElementById("patientModalTitle").textContent = `Edit Patient #${p.patientId}`;
    document.getElementById("patientModalSub").textContent = "Update patient profile details.";
    document.getElementById("patientSubmitBtn").textContent = "Save Changes";
    openModal("patientModal");
  }

  function viewPatient(id) {
    const p = allPatients.find(x => Number(x.patientId) === Number(id));
    if (!p) return;
    document.getElementById("detailTitle").textContent = p.patientName;
    document.getElementById("detailSub").textContent = `Patient ID #${p.patientId} • Registered ${p.registeredAt ? new Date(p.registeredAt).toLocaleDateString() : "—"}`;
    document.getElementById("detailStatusBadge").className = `badge ${API.badgeClass(p.status)}`;
    document.getElementById("detailStatusBadge").textContent = p.status;

    document.getElementById("detailGrid").innerHTML = `
      <div class="detail-item"><span>Age / Gender</span><strong>${p.age !== null ? `${p.age} yrs` : "—"} • ${escapeHtml(p.gender || "—")}</strong></div>
      <div class="detail-item"><span>Blood Group</span><strong>${escapeHtml(p.bloodGroup || "—")}</strong></div>
      <div class="detail-item"><span>Phone</span><strong>${escapeHtml(p.phone || "—")}</strong></div>
      <div class="detail-item"><span>Email</span><strong>${escapeHtml(p.email || "—")}</strong></div>
      <div class="detail-item"><span>Assigned Doctor</span><strong>${escapeHtml(p.doctorName)}</strong></div>
      <div class="detail-item"><span>Diagnosis / Reason</span><strong>${escapeHtml(p.disease)}</strong></div>
      <div class="detail-item" style="grid-column:1/-1;"><span>Address</span><strong>${escapeHtml(p.address || "—")}</strong></div>
    `;

    const apptBox = document.getElementById("detailAppointments");
    if (!p.appointments?.length) {
      apptBox.innerHTML = `<p class="muted" style="font-size:0.84rem;">No appointments recorded for this patient yet.</p>`;
    } else {
      apptBox.innerHTML = p.appointments.map(a => `
        <div class="timeline-item">
          <strong>${escapeHtml(a.appointmentDate || "")} at ${escapeHtml(API.formatTime(a.appointmentTime))}</strong> — ${escapeHtml(a.doctor?.doctorName || "Doctor")}
          <div class="muted">${escapeHtml(a.reason || "Checkup")} • <span class="badge ${API.badgeClass(a.status)}">${escapeHtml(a.status)}</span></div>
        </div>
      `).join("");
    }

    const recBox = document.getElementById("detailRecords");
    if (!p.records?.length) {
      recBox.innerHTML = `<p class="muted" style="font-size:0.84rem;">No medical records linked yet.</p>`;
    } else {
      recBox.innerHTML = p.records.map(r => `
        <div class="timeline-item" style="border-left-color:var(--purple);">
          <strong>${escapeHtml(r.diagnosis || "Evaluation")}</strong> — ${escapeHtml(r.doctor?.doctorName || "Doctor")}
          <div class="muted">Rx: ${escapeHtml(r.prescription || "—")} | Notes: ${escapeHtml(r.notes || "—")}</div>
        </div>
      `).join("");
    }

    const editBtn = document.getElementById("detailEditBtn");
    if (editBtn) {
      editBtn.onclick = () => {
        closeModal("viewPatientModal");
        openEditModal(p.patientId);
      };
    }
    const delBtn = document.getElementById("detailDeleteBtn");
    if (delBtn) {
      delBtn.onclick = () => {
        closeModal("viewPatientModal");
        confirmDelete(p.patientId);
      };
    }

    openModal("viewPatientModal");
  }

  function confirmDelete(id) {
    const p = allPatients.find(x => Number(x.patientId) === Number(id));
    if (!p) return;
    deleteTargetId = id;
    document.getElementById("deleteMessage").textContent =
      `Are you sure you want to permanently delete "${p.patientName}" (ID #${p.patientId})? This action cannot be undone.`;
    openModal("deleteModal");
  }

  window.HMSPatients = {
    openAddModal,
    openEditModal,
    viewPatient,
    confirmDelete,
    refresh: () => loadPatients(true),
    goToPage: (page) => {
      currentPage = page;
      renderTable();
      window.scrollTo({ top: 180, behavior: "smooth" });
    },
    resetFilters: () => {
      ["patientSearchInput", "filterDoctor", "filterDisease", "filterAge", "filterStatus"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      applyFilters();
    },
    exportCSV: () => {
      API.downloadCSV("patients-filtered.csv",
        ["ID", "Name", "Age", "Gender", "Blood Group", "Phone", "Email", "Doctor", "Diagnosis", "Status", "Address"],
        filteredPatients.map(p => [p.patientId, p.patientName, p.age ?? "", p.gender || "", p.bloodGroup || "", p.phone || "", p.email || "", p.doctorName, p.disease, p.status, p.address || ""])
      );
      showToast("CSV exported", `Exported ${filteredPatients.length} patient row(s).`, "success");
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    // Support ?search= from dashboard header
    const params = new URLSearchParams(window.location.search);
    if (params.get("search")) {
      const s = document.getElementById("patientSearchInput");
      if (s) s.value = params.get("search");
    }
    if (params.get("new") === "1") {
      setTimeout(openAddModal, 250);
    }

    // Live filter listeners
    ["patientSearchInput", "filterDoctor", "filterDisease", "filterAge", "filterStatus"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", applyFilters);
        el.addEventListener("change", applyFilters);
      }
    });

    const pageSizeSel = document.getElementById("pageSizeSelect");
    if (pageSizeSel) {
      pageSizeSel.addEventListener("change", (e) => {
        pageSize = Number(e.target.value) || 6;
        currentPage = 1;
        renderTable();
      });
    }

    // Add / Edit form submission
    document.getElementById("patientForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!validateForm()) return;

      const editId = document.getElementById("editPatientId").value;
      const payload = {
        patientName: document.getElementById("patientName").value.trim(),
        email: document.getElementById("patientEmail").value.trim() || null,
        phone: document.getElementById("patientPhone").value.trim() || null,
        dateOfBirth: document.getElementById("patientDob").value || null,
        gender: document.getElementById("patientGender").value || null,
        bloodGroup: document.getElementById("patientBloodGroup").value.trim().toUpperCase() || null,
        address: document.getElementById("patientAddress").value.trim() || null
      };

      const btn = document.getElementById("patientSubmitBtn");
      btn.disabled = true;
      try {
        if (editId) {
          await API.patients.update(editId, payload);
          showToast("Patient updated", `${payload.patientName} updated successfully.`, "success");
        } else {
          const created = await API.patients.create(payload);
          showToast("Patient registered", `${created.patientName} saved (ID #${created.patientId}).`, "success");
        }
        closeModal("patientModal");
        await loadPatients();
      } catch (err) {
        showToast("Save failed", err.message, "error");
      } finally {
        btn.disabled = false;
      }
    });

    // Delete confirm button
    document.getElementById("confirmDeleteBtn")?.addEventListener("click", async () => {
      if (!deleteTargetId) return;
      try {
        await API.patients.remove(deleteTargetId);
        showToast("Patient deleted", `Patient #${deleteTargetId} removed permanently.`, "success");
        deleteTargetId = null;
        closeModal("deleteModal");
        await loadPatients();
      } catch (err) {
        showToast("Delete failed", err.message, "error");
      }
    });

    loadPatients();
  });
})();
