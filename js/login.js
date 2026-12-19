(function initLocalAdmin(){
  if(!localStorage.getItem("local_admin_account")){
    localStorage.setItem("local_admin_account", JSON.stringify({
      username: "admin",
      password: "admin123",
      full_name: "Academic Office Admin",
      role: "Admin"
    }));
  }
})();

function getDashboardUrl(role){
  if(role === "Admin") return "admin/admin_dashboard.html";
  if(role === "Lecturer") return "lecturer/lecturer_dashboard.html";
  return "student/student_dashboard.html";
}

Vue.createApp({
  data(){
    return {
      username: "",
      password: "",
      showPassword: false,
      isLoading: false,
      errorUsername: false,
      errorPassword: false,
      toast: {visible:false, type: "error", message: ""},
      toastTimer: null
    };
  },

  mounted(){
    const existingSession = sessionStorage.getItem("session_id");
    const existingRole = sessionStorage.getItem("userRole");
    if(existingSession && existingRole){
      window.location.replace(getDashboardUrl(existingRole));
      return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    if(urlParams.get("logged_out") === "1"){
      this.showToast("success", "You have been logged out successfully.");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  },


  methods: {
    showToast(type, message, duration = 4000){
      if(this.toastTimer) clearTimeout(this.toastTimer);
      this.toast = {visible: true, type, message};
      if(duration>0){
        this.toastTimer = setTimeout(() => {
          this.toast.visible = false;
        }, duration);
      }
    },

    async handleLogin() {
      this.toast.visible = false;
      this.errorUsername = false;
      this.errorPassword = false;

      const userID = this.username.trim();
      const password = this.password.trim();

      if (!userID || !password) {
        if (!userID) this.errorUsername = true;
        if (!password) this.errorPassword = true;
        this.showToast("error", "Please fill in all fields");
        return;
      }

      const localAdminRaw = localStorage.getItem("local_admin_account");
      const localAdmin = localAdminRaw ? JSON.parse(localAdminRaw) : null;

      if (localAdmin && userID === localAdmin.username) {
        if (password === localAdmin.password) {
          this.completeLogin("LOCAL_ADMIN_SESSION", "Admin", localAdmin.username, {
            full_name: localAdmin.full_name,
            description: "Local System Administrator"
          });
        } else {
          this.password = "";
          this.errorPassword = true;
          this.showToast("error", "Invalid Admin Password");
        }
        return;
      }

      this.isLoading = true;
      try {
        const authData = await window.TTMSApi.authenticate(userID, password);
        if (!authData || !authData.session_id) {
          this.isLoading = false;
          this.password = "";
          this.errorUsername = true;
          this.errorPassword = true;
          this.showToast("error", "Invalid User ID or Password");
          return;
        }
        const role = this.detectStandardRole(userID, authData);
        this.completeLogin(authData.session_id, role, userID, authData);
      } catch (err) {
        this.isLoading = false;
        this.showToast("error", "Unable to reach TTMS server. Check CORS / connection.");
      }

  },

  detectStandardRole(userID, authData) {
      const desc = (authData.description || "").toLowerCase();
      return desc.includes("pelajar") ||
        desc.includes("student") ||
        /^[A-Z]\d{2}[A-Z]{2}\d+$/i.test(userID)
        ? "Student"
        : "Lecturer";
  },

  completeLogin(finalSessionId, role, userID, authData) {
      this.isLoading = false;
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

      this.showToast("success", `Login successful! Welcome back...`, 1200);
      setTimeout(() => {
        window.location.href = getDashboardUrl(role);
      }, 900);
    }
  }

  
}).mount("#loginApp");