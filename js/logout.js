(function () {
  function verifyActiveSession() {
    const sessionId = sessionStorage.getItem("session_id");
    const userRole = sessionStorage.getItem("userRole");

    
    if (!sessionId || !userRole) {
      window.location.replace("../index.html");
      return;
    }

   
    const currentPath = window.location.pathname.toLowerCase();

    if (currentPath.includes("/admin/") && userRole !== "Admin") {
      window.location.replace(
        userRole === "Lecturer"
          ? "../lecturer/lecturer_dashboard.html"
          : "../student/student_dashboard.html"
      );
    } else if (currentPath.includes("/lecturer/") && userRole !== "Lecturer") {
      window.location.replace(
        userRole === "Admin"
          ? "../admin/admin_dashboard.html"
          : "../student/student_dashboard.html"
      );
    } else if (currentPath.includes("/student/") && userRole !== "Student") {
      window.location.replace(
        userRole === "Admin"
          ? "../admin/admin_dashboard.html"
          : "../lecturer/lecturer_dashboard.html"
      );
    }
  }

  
  verifyActiveSession();
  window.addEventListener("pageshow", verifyActiveSession);

  function injectLogoutModal() {
    if (document.getElementById("logoutConfirmOverlay")) return;

    const modalHTML = `
      <div id="logoutConfirmOverlay" style="
        display: none; position: fixed; inset: 0; background: rgba(4, 11, 26, 0.65);
        z-index: 9999; align-items: center; justify-content: center; padding: 1.25rem;
        font-family: 'Segoe UI', Arial, sans-serif;">
        <div style="
          position: relative; background: #ffffff; border-radius: 22px; width: 100%;
          max-width: 330px; padding: 2.6rem 1.4rem 1.4rem; text-align: center;
          box-shadow: 0 20px 45px rgba(0,0,0,0.35);">
          <div style="
            position: absolute; top: -30px; left: 50%; transform: translateX(-50%);
            width: 60px; height: 60px; border-radius: 50%; background: #212c6a;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 6px 16px rgba(33,44,106,0.4);">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </div>
          <h2 style="font-size: 1.3rem; font-weight: 800; color: #0f172a; margin-bottom: 0.65rem;">
            Confirm Logout?
          </h2>
          <p style="font-size: 0.92rem; color: #334155; line-height: 1.45; margin-bottom: 1.4rem;">
            Are you sure you want to log out? Your active session data will be cleared.
          </p>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;">
            <button id="btnCancelLogout" type="button" style="
              padding: 0.7rem; border: none; border-radius: 999px; background: #e5e7eb;
              color: #0f172a; font-weight: 700; font-size: 0.95rem; cursor: pointer;">
              Cancel
            </button>
            <button id="btnConfirmLogout" type="button" style="
              padding: 0.7rem; border: none; border-radius: 999px; background: #212c6a;
              color: #ffffff; font-weight: 700; font-size: 0.95rem; cursor: pointer;">
              Confirm
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    document.getElementById("btnCancelLogout").addEventListener("click", function () {
      document.getElementById("logoutConfirmOverlay").style.display = "none";
    });

    document.getElementById("btnConfirmLogout").addEventListener("click", confirmLogout);
  }

  window.initiateLogout = function () {
    injectLogoutModal();
    document.getElementById("logoutConfirmOverlay").style.display = "flex";
  };

  window.confirmLogout = function () {
    sessionStorage.clear();
    window.location.replace("../index.html?logged_out=1");
  };
})();