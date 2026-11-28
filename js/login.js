const TTMS_CGI_URL = "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi";
const ADMIN_AUTH_URL = "http://web.fc.utm.my/ttms/auth-admin.php";

let toastTimer = null;

function getDashboardUrl(role) {
  if (role === "Admin") return "admin/admin_dashboard.html";
  if (role === "Lecturer") return "lecturer/lecturer_dashboard.html";
  return "student/student_dashboard.html";
}

$(document).ready(function () {
  
  const existingSession = sessionStorage.getItem("session_id");
  const existingRole = sessionStorage.getItem("userRole");
  if (existingSession && existingRole) {
    window.location.replace(getDashboardUrl(existingRole));
    return;
  }

  
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("logged_out") === "1") {
    showToast("success", "You have been logged out successfully.");
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  
  $("#username").on("input", function () {
    $("#pill-username").removeClass("input-error");
    $("#badge-username").addClass("hidden");
  });

  $("#password").on("input", function () {
    $("#pill-password").removeClass("input-error");
    $("#badge-password").addClass("hidden");
  });

  
  $("#toggle-pw-btn").on("click", function () {
    const pwField = $("#password");
    const isHidden = pwField.attr("type") === "password";
    pwField.attr("type", isHidden ? "text" : "password");
    $(this).text(isHidden ? "Hide" : "Show");
  });

 
  $("#login-form").on("submit", function (e) {
    e.preventDefault();
    handleLogin();
  });
});

function handleLogin() {
  hideToast();
  clearAllErrors();

  const userID = $("#username").val().trim();
  const password = $("#password").val().trim();

  if (!userID || !password) {
    if (!userID) {
      $("#pill-username").addClass("input-error");
      $("#badge-username").removeClass("hidden");
    }
    if (!password) {
      $("#pill-password").addClass("input-error");
      $("#badge-password").removeClass("hidden");
    }
    showToast("error", "Please fill in all fields");
    return;
  }

  setLoading(true);

  // Step 1: Standard TTMS Authentication
  $.ajax({
    type: "GET",
    url: TTMS_CGI_URL,
    data: $.param({
      entity: "authentication",
      login: userID,
      password: password
    }),
    success: function (response) {
      const parsed = parseJsonSafe(response);
      const authData = Array.isArray(parsed) ? parsed[0] : parsed;

      if (!authData || !authData.session_id) {
        setLoading(false);
        $("#password").val("");
        $("#pill-username, #pill-password").addClass("input-error");
        $("#badge-username, #badge-password").removeClass("hidden");
        showToast("error", "Invalid User ID or Password");
        return;
      }

      const baseSessionId = authData.session_id;
      const standardRole = detectStandardRole(userID, authData);

      // Students ("Pelajar FSKSM" / Matric ID) go straight to Student dashboard
      if (standardRole === "Student") {
        completeLogin(baseSessionId, "Student", userID, authData);
        return;
      }

      // Step 2: Check Admin Elevation ONLY for Staff / Lecturer accounts
      $.ajax({
        type: "GET",
        url: ADMIN_AUTH_URL,
        data: $.param({ session_id: baseSessionId }),
        success: function (adminResponse) {
          const adminParsed = parseJsonSafe(adminResponse);
          const adminData = Array.isArray(adminParsed) ? adminParsed[0] : adminParsed;

          if (adminData && adminData.session_id) {
            completeLogin(adminData.session_id, "Admin", userID, authData);
          } else {
            completeLogin(baseSessionId, "Lecturer", userID, authData);
          }
        },
        error: function () {
          completeLogin(baseSessionId, "Lecturer", userID, authData);
        }
      });
    },
    error: function () {
      setLoading(false);
      showToast("error", "Unable to reach TTMS server. Please check your connection.");
    }
  });
}

function detectStandardRole(userID, authData) {
  const desc = (authData.description || "").toLowerCase();
  const isStudent =
    desc.includes("pelajar") ||
    desc.includes("student") ||
    /^[A-Z]\d{2}[A-Z]{2}\d+$/i.test(userID);

  return isStudent ? "Student" : "Lecturer";
}

function completeLogin(finalSessionId, role, userID, authData) {
  setLoading(false);

  const sessionPayload = {
    session_id: finalSessionId,
    userId: userID,
    full_name: authData.full_name || userID,
    description: authData.description || "",
    userRole: role
  };

  sessionStorage.setItem("session_id", finalSessionId);
  sessionStorage.setItem("userRole", role);
  sessionStorage.setItem("ttms_session", JSON.stringify(sessionPayload));

  showToast("success", "Login successful! Welcome, " + role + ".", 1200);

  setTimeout(function () {
    window.location.href = getDashboardUrl(role);
  }, 1000);
}

function parseJsonSafe(res) {
  if (typeof res === "string") {
    try {
      return JSON.parse(res);
    } catch (e) {
      return null;
    }
  }
  return res;
}

function setLoading(loading) {
  const btn = $("#btn-login");
  btn.prop("disabled", loading);
  btn.text(loading ? "Signing in..." : "Login");
}

function clearAllErrors() {
  $("#pill-username, #pill-password").removeClass("input-error");
  $("#badge-username, #badge-password").addClass("hidden");
}

function showToast(type, message, duration = 4000) {
  if (toastTimer) clearTimeout(toastTimer);
  const toast = $("#bottom-toast");
  toast
    .removeClass("hidden toast-error toast-success")
    .addClass(type === "success" ? "toast-success" : "toast-error")
    .text(message);

  if (duration > 0) {
    toastTimer = setTimeout(hideToast, duration);
  }
}

function hideToast() {
  $("#bottom-toast").addClass("hidden");
}