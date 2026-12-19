const TTMS_SLOT_START = {
  1: "7:00 AM", 2: "8:00 AM", 3: "9:00 AM", 4: "10:00 AM", 5: "11:00 AM", 6: "12:00 PM",
  7: "1:00 PM", 8: "2:00 PM", 9: "3:00 PM", 10: "4:00 PM", 11: "5:00 PM", 12: "6:00 PM"
};

Vue.createApp({
  data() {
    return {
      userName: "User",
      userId: "",
      userRole: "Student",
      sesi: "2026/2027",
      semester: 1,
      isLoadingData: true,
      timetableScope: "personal",
      timetableEntries: [],
      currentDate: new Date(),
      selectedDate: new Date()
    };
  },

  computed: {
    currentMonthName() { return this.currentDate.toLocaleString("default", { month: "long" }); },
    currentYear() { return this.currentDate.getFullYear(); },
    formattedSelectedDate() {
      return this.selectedDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
    },
    calendarDays() {
      const year = this.currentDate.getFullYear();
      const month = this.currentDate.getMonth();
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const days = [];
      for (let i = 0; i < firstDay; i++) days.push({ date: null });
      for (let i = 1; i <= daysInMonth; i++) {
        const date = new Date(year, month, i);
        const ttmsDay = date.getDay() === 0 ? 1 : date.getDay() + 1;
        const hasClasses = this.timetableEntries.some((slot) => slot.hari === ttmsDay);
        days.push({ date, hasClasses });
      }
      return days;
    },
    classesForSelectedDate() {
      if (!this.selectedDate) return [];
      const ttmsDay = this.selectedDate.getDay() === 0 ? 1 : this.selectedDate.getDay() + 1;
      return this.timetableEntries.filter((slot) => slot.hari === ttmsDay).sort((a, b) => a.startMasa - b.startMasa);
    }
  },

  mounted() {
    const rawSession = sessionStorage.getItem("ttms_session");
    if (rawSession) {
      const session = JSON.parse(rawSession);
      this.userName = session.full_name || session.userId || "User";
      this.userId = session.userId || "";
      this.userRole = session.userRole || "Student";
    }
    this.fetchLiveTimetable();
  },

  methods: {
    prevMonth() { const d = new Date(this.currentDate); d.setMonth(d.getMonth() - 1); this.currentDate = d; },
    nextMonth() { const d = new Date(this.currentDate); d.setMonth(d.getMonth() + 1); this.currentDate = d; },
    goBack() {
      window.location.href = this.userRole === "Admin"
        ? "admin/admin_dashboard.html"
        : this.userRole === "Lecturer"
          ? "lecturer/lecturer_dashboard.html"
          : "student/student_dashboard.html";
    },
    setScope(scope) {
      if (scope === "faculty" && this.userRole !== "Admin") {
        this.timetableScope = "personal";
        return;
      }
      this.timetableScope = scope;
      this.fetchLiveTimetable();
    },

    mergeSlots(rawSlots, courseNameLookup = {}) {
      if (!Array.isArray(rawSlots) || rawSlots.length === 0) return [];
      const sorted = [...rawSlots].sort((a, b) => Number(a.hari) - Number(b.hari) || (a.kod_subjek || "").localeCompare(b.kod_subjek || "") || Number(a.masa) - Number(b.masa));
      const merged = [];
      for (const slot of sorted) {
        const hariNum = Number(slot.hari), masaNum = Number(slot.masa);
        if (!hariNum || !masaNum) continue;
        const roomCode = slot.ruang && slot.ruang.kod_ruang ? slot.ruang.kod_ruang : slot.kod_ruang || "TBA";
        let lecturerName = slot.nama_pensyarah || "";
        if (lecturerName && !lecturerName.startsWith("Dr.")) lecturerName = "Dr. " + lecturerName;

        const prev = merged[merged.length - 1];
        if (prev && prev.kod_subjek === slot.kod_subjek && prev.seksyen === (slot.seksyen || "01") && prev.hari === hariNum && prev.endMasa + 1 === masaNum) {
          prev.endMasa = masaNum;
        } else {
          merged.push({
            kod_subjek: slot.kod_subjek || "N/A",
            nama_subjek: slot.nama_subjek || courseNameLookup[slot.kod_subjek] || slot.kod_subjek || "Course Session",
            lecturer: lecturerName, seksyen: slot.seksyen || "01", hari: hariNum,
            startMasa: masaNum, endMasa: masaNum, timeStart: TTMS_SLOT_START[masaNum] || "8:00 AM", kod_ruang: roomCode
          });
        }
      }
      return merged;
    },

    async fetchLiveTimetable() {
      this.isLoadingData = true;
      try {
        if (this.userRole === "Admin") {
          const { data: rawSlots } = await window.TTMSApi.getFacultyTimetable(this.sesi, this.semester);
          this.timetableEntries = this.mergeSlots(rawSlots);
          return;
        }

        const { data: enrolled } = await window.TTMSApi.getEnrolledSubjects(this.userRole, this.userId);
        if (!Array.isArray(enrolled) || enrolled.length === 0) {
          this.timetableEntries = [];
          return;
        }

        const hasSessem = enrolled.some((c) => c.sesi && c.semester);
        const latestSesi = (hasSessem && enrolled[0].sesi) || this.sesi;
        const latestSem = (hasSessem && enrolled[0].semester) || this.semester;
        const currentCourses = hasSessem
          ? enrolled.filter((c) => String(c.sesi).trim() === String(latestSesi).trim() && String(c.semester).trim() === String(latestSem).trim())
          : enrolled;

        const nameMap = {};
        currentCourses.forEach((c) => {
          if (c.kod_subjek) nameMap[c.kod_subjek] = c.nama_subjek;
        });

        const schedulable = currentCourses.filter((c) => c.kod_subjek);
        if (schedulable.length === 0) {
          this.timetableEntries = [];
          return;
        }

        const responses = await Promise.all(
          schedulable.map((c) => window.TTMSApi.getSubjectSchedule(latestSesi, latestSem, c.kod_subjek, c.seksyen))
        );
        let combined = [];
        responses.forEach((r) => { if (Array.isArray(r.data)) combined = combined.concat(r.data); });
        this.timetableEntries = this.mergeSlots(combined, nameMap);
      } finally {
        this.isLoadingData = false;
      }
    }
  }
}).mount("#timetableApp");