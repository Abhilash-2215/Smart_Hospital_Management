/* ==========================================================================
   Smart Hospital Management System — Theme, UI Helpers & Navigation (theme.js)
   Handles: Dark/Light mode, Sidebar collapse/drawer, Live clock, Toasts,
            Modals, Back-to-top, FAB menu, Animated counters, Safe escaping
   ========================================================================== */

(function () {
  const THEME_KEY = "hms_theme";
  const SIDEBAR_KEY = "hms_sidebar_collapsed";

  // Apply saved theme immediately to prevent white flash
  const savedTheme = localStorage.getItem(THEME_KEY) || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);

  function updateThemeIcons(theme) {
    const isDark = theme === "dark";
    document.querySelectorAll("[data-theme-icon='sun']").forEach(el => {
      el.classList.toggle("hidden", !isDark);
    });
    document.querySelectorAll("[data-theme-icon='moon']").forEach(el => {
      el.classList.toggle("hidden", isDark);
    });
    const themeSwitch = document.getElementById("settingsThemeToggle");
    if (themeSwitch) themeSwitch.checked = isDark;
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    updateThemeIcons(theme);
    window.dispatchEvent(new CustomEvent("hms:theme-change", { detail: { theme } }));
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    setTheme(current === "dark" ? "light" : "dark");
  }

  function toggleSidebar() {
    if (window.innerWidth <= 900) {
      document.body.classList.toggle("sidebar-mobile-open");
      const backdrop = document.getElementById("sidebarBackdrop");
      if (backdrop) backdrop.classList.toggle("open", document.body.classList.contains("sidebar-mobile-open"));
    } else {
      const collapsed = document.body.classList.toggle("sidebar-collapsed");
      localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
    }
  }

  function closeMobileSidebar() {
    document.body.classList.remove("sidebar-mobile-open");
    const backdrop = document.getElementById("sidebarBackdrop");
    if (backdrop) backdrop.classList.remove("open");
  }

  // Toast notifications (success | error | info | warning)
  function showToast(title, message = "", type = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    const icons = { success: "✓", error: "!", warning: "▲", info: "i" };
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || "i"}</div>
      <div>
        <strong>${escapeHtml(title)}</strong>
        ${message ? `<p>${escapeHtml(message)}</p>` : ""}
      </div>
      <div class="toast-bar"></div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("leaving");
      setTimeout(() => toast.remove(), 260);
    }, 3600);
  }

  // Safe HTML escaping for API-returned strings
  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Smooth animated number counter
  function animateCounter(el, targetValue, duration = 700, suffix = "") {
    if (!el) return;
    const end = Number(targetValue) || 0;
    const start = Number(el.dataset.currentValue || 0);
    el.dataset.currentValue = end;
    el.classList.remove("skeleton");
    if (start === end) {
      el.textContent = `${end}${suffix}`;
      return;
    }
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (end - start) * eased);
      el.textContent = `${current}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // Modal helpers
  function openModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) {
      overlay.classList.add("open");
      document.body.style.overflow = "hidden";
    }
  }

  function closeModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) {
      overlay.classList.remove("open");
      if (!document.querySelector(".modal-overlay.open")) {
        document.body.style.overflow = "";
      }
    }
  }

  // Live date & time pill
  function startClock() {
    const clockEl = document.getElementById("liveClockText");
    if (!clockEl) return;
    const render = () => {
      const now = new Date();
      const dateStr = now.toLocaleDateString(undefined, { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
      const timeStr = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      clockEl.textContent = `${dateStr} • ${timeStr}`;
    };
    render();
    setInterval(render, 1000);
  }

  // Initialize shared chrome
  document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem(SIDEBAR_KEY) === "1" && window.innerWidth > 900) {
      document.body.classList.add("sidebar-collapsed");
    }

    updateThemeIcons(document.documentElement.getAttribute("data-theme") || "light");
    startClock();

    document.querySelectorAll("[data-action='toggle-theme']").forEach(btn => {
      btn.addEventListener("click", toggleTheme);
    });

    document.querySelectorAll("[data-action='toggle-sidebar']").forEach(btn => {
      btn.addEventListener("click", toggleSidebar);
    });

    const backdrop = document.getElementById("sidebarBackdrop");
    if (backdrop) backdrop.addEventListener("click", closeMobileSidebar);

    // Notification dropdown
    const bellBtn = document.getElementById("notificationBell");
    const notifDropdown = document.getElementById("notificationDropdown");
    if (bellBtn && notifDropdown) {
      bellBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        notifDropdown.classList.toggle("open");
        bellBtn.classList.remove("ringing");
      });
      document.addEventListener("click", (e) => {
        if (!notifDropdown.contains(e.target) && !bellBtn.contains(e.target)) {
          notifDropdown.classList.remove("open");
        }
      });
    }

    const markAllBtn = document.getElementById("markNotificationsRead");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", () => {
        const badge = document.getElementById("notificationCount");
        if (badge) badge.classList.add("hidden");
        showToast("Notifications cleared", "All alerts marked as read.", "info");
      });
    }

    // Floating quick-action menu
    const fabGroup = document.getElementById("fabGroup");
    const fabToggle = document.getElementById("fabToggle");
    if (fabGroup && fabToggle) {
      fabToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        fabGroup.classList.toggle("open");
      });
      document.addEventListener("click", (e) => {
        if (!fabGroup.contains(e.target)) fabGroup.classList.remove("open");
      });
    }

    // Back-to-top button
    const backTop = document.getElementById("backToTop");
    if (backTop) {
      window.addEventListener("scroll", () => {
        backTop.classList.toggle("visible", window.scrollY > 280);
      });
      backTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // Close modals on backdrop click or Escape
    document.querySelectorAll(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay.open").forEach(m => closeModal(m.id));
        if (notifDropdown) notifDropdown.classList.remove("open");
        if (fabGroup) fabGroup.classList.remove("open");
        closeMobileSidebar();
      }
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        const search = document.querySelector("#globalSearchInput, #patientSearchInput");
        if (search) {
          e.preventDefault();
          search.focus();
        }
      }
    });
  });

  // Expose globally
  window.HMSUI = {
    setTheme,
    toggleTheme,
    toggleSidebar,
    closeMobileSidebar,
    showToast,
    escapeHtml,
    animateCounter,
    openModal,
    closeModal
  };
})();
