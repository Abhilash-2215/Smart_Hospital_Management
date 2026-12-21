/* ==========================================================================
   Smart Hospital Management System — Authentication Module (js/auth.js)
   Handles: Role-based Login (Patient / Doctor / Admin), Patient Registration,
            Show/Hide Password, Remember Me, Forgot Password, Logout.
   ========================================================================== */

(function () {
  const { load, save, uid, setSession, clearSession, notify, todayOffset } = window.HMSDB;
  const { showToast, openModal, closeModal } = window.HMSUI;

  const REMEMBER_KEY = "shm_remember_email";
  let selectedRole = "patient";

  const ROLE_DASHBOARDS = {
    patient: "patient-dashboard.html",
    doctor: "doctor-dashboard.html",
    admin: "admin-dashboard.html"
  };

  const DEMO_CREDS = {
    patient: { email: "rahul@patient.local", password: "Password@123", label: "Rahul Sharma (Patient)" },
    doctor: { email: "arun@medcare.local", password: "Password@123", label: "Dr. Arun Kumar (Cardiology)" },
    admin: { email: "admin@medcare.local", password: "Password@123", label: "Admin Control Desk" }
  };

  function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isPass = input.type === "password";
    input.type = isPass ? "text" : "password";
    const icon = btn.querySelector("i");
    if (icon) icon.className = isPass ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
  }

  function setRole(role) {
    selectedRole = ROLE_DASHBOARDS[role] ? role : "patient";
    document.querySelectorAll(".role-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.role === selectedRole);
    });
    const demoBox = document.getElementById("demoCredBox");
    const regLink = document.getElementById("registerPrompt");
    if (demoBox) {
      const c = DEMO_CREDS[selectedRole];
      demoBox.innerHTML = `
        <div class="flex-between">
          <div><strong>Demo ${selectedRole.toUpperCase()}:</strong> ${c.email}<br><small>Password: <code>${c.password}</code></small></div>
          <button type="button" class="btn btn-teal btn-sm" onclick="HMSAuth.fillDemo()">Auto-fill</button>
        </div>`;
    }
    if (regLink) regLink.classList.toggle("hidden", selectedRole !== "patient");
  }

  function fillDemo() {
    const c = DEMO_CREDS[selectedRole];
    const em = document.getElementById("loginEmail");
    const pw = document.getElementById("loginPassword");
    if (em) em.value = c.email;
    if (pw) pw.value = c.password;
    showToast("Demo filled", `Ready to sign in as ${c.label}`, "info");
  }

  function logout() {
    clearSession();
    window.location.href = "login.html";
  }

  function setFieldErr(id, msg) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    if (input) input.classList.toggle("invalid", Boolean(msg));
    if (err) err.textContent = msg || "";
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Login Page Logic
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
      const params = new URLSearchParams(window.location.search);
      setRole(params.get("role") || "patient");

      document.querySelectorAll(".role-tab").forEach(tab => {
        tab.addEventListener("click", () => setRole(tab.dataset.role));
      });

      const remembered = localStorage.getItem(REMEMBER_KEY);
      if (remembered) {
        const em = document.getElementById("loginEmail");
        const rm = document.getElementById("rememberMe");
        if (em) em.value = remembered;
        if (rm) rm.checked = true;
      }

      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = document.getElementById("loginEmail").value.trim().toLowerCase();
        const password = document.getElementById("loginPassword").value;
        const remember = document.getElementById("rememberMe")?.checked;

        setFieldErr("loginEmail", "");
        setFieldErr("loginPassword", "");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setFieldErr("loginEmail", "Enter a valid email address.");
        if (password.length < 4) return setFieldErr("loginPassword", "Enter your password.");

        const db = load();
        const pool = selectedRole === "admin" ? db.admins : selectedRole === "doctor" ? db.doctors : db.patients;
        const user = pool.find(u => u.email.toLowerCase() === email && u.password === password);

        if (!user) {
          setFieldErr("loginPassword", "Invalid email or password for selected role.");
          return showToast("Login failed", "Check credentials or click Auto-fill for demo access.", "error");
        }
        if (user.status && user.status === "INACTIVE") {
          return showToast("Account disabled", "Please contact the Hospital Admin Desk.", "error");
        }

        if (remember) localStorage.setItem(REMEMBER_KEY, email);
        else localStorage.removeItem(REMEMBER_KEY);

        setSession({ id: user.id, name: user.name, email: user.email, role: selectedRole, photo: user.photo || "" });
        showToast("Welcome back!", `Signed in as ${user.name}.`, "success");
        setTimeout(() => { window.location.href = ROLE_DASHBOARDS[selectedRole]; }, 450);
      });

      // Forgot password simulated flow
      document.getElementById("forgotForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const em = document.getElementById("forgotEmail").value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return showToast("Invalid email", "Enter your registered email.", "warning");
        closeModal("forgotModal");
        showToast("Reset link sent", `Simulated recovery link dispatched to ${em}.`, "success");
      });
    }

    // Registration Page Logic
    const regForm = document.getElementById("registerForm");
    if (regForm) {
      regForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("regName").value.trim();
        const email = document.getElementById("regEmail").value.trim().toLowerCase();
        const phone = document.getElementById("regPhone").value.trim();
        const dob = document.getElementById("regDob").value;
        const gender = document.getElementById("regGender").value;
        const bloodGroup = document.getElementById("regBlood").value;
        const password = document.getElementById("regPassword").value;
        const confirm = document.getElementById("regConfirm").value;

        let ok = true;
        ["regName", "regEmail", "regPhone", "regDob", "regPassword", "regConfirm"].forEach(id => setFieldErr(id, ""));
        if (name.length < 2) { setFieldErr("regName", "Enter full name (min 2 chars)."); ok = false; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldErr("regEmail", "Enter a valid email address."); ok = false; }
        if (!/^[0-9+\-\s]{7,15}$/.test(phone)) { setFieldErr("regPhone", "Enter a valid phone number."); ok = false; }
        if (dob && dob > todayOffset(0)) { setFieldErr("regDob", "Date of birth cannot be in the future."); ok = false; }
        if (password.length < 6) { setFieldErr("regPassword", "Password must be at least 6 characters."); ok = false; }
        if (password !== confirm) { setFieldErr("regConfirm", "Passwords do not match."); ok = false; }
        if (!ok) return;

        const db = load();
        if (db.patients.some(p => p.email.toLowerCase() === email)) {
          return setFieldErr("regEmail", "An account with this email already exists.");
        }

        const newPatient = {
          id: uid("PAT"),
          name, email, password, role: "patient",
          phone, dob, gender: gender || "Other", bloodGroup: bloodGroup || "O+",
          address: "", emergencyContact: "", medicalHistory: "",
          status: "ACTIVE", createdAt: todayOffset(0)
        };
        db.patients.unshift(newPatient);
        save(db);
        notify("admin", "ADM-1", "New Patient Registered", `${name} created a patient account (${newPatient.id}).`);
        setSession({ id: newPatient.id, name: newPatient.name, email: newPatient.email, role: "patient" });
        showToast("Account created!", `Welcome to MedCare, ${name}.`, "success");
        setTimeout(() => { window.location.href = ROLE_DASHBOARDS.patient; }, 550);
      });
    }
  });

  window.HMSAuth = { togglePassword, setRole, fillDemo, logout };
})();
