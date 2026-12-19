const TTMS_DAYS = {
  1: "Sunday", 2: "Monday", 3: "Tuesday", 4: "Wednesday",
  5: "Thursday", 6: "Friday", 7: "Saturday"
};

const TTMS_SLOT_START = {
  1: "07:00", 2: "08:00", 3: "09:00", 4: "10:00", 5: "11:00", 6: "12:00",
  7: "13:00", 8: "14:00", 9: "15:00", 10: "16:00", 11: "17:00", 12: "18:00",
  13: "19:00", 14: "20:00", 15: "21:00", 16: "22:00"
};

const TTMS_SLOT_END = {
  1: "07:50", 2: "08:50", 3: "09:50", 4: "10:50", 5: "11:50", 6: "12:50",
  7: "13:50", 8: "14:50", 9: "15:50", 10: "16:50", 11: "17:50", 12: "18:50",
  13: "19:50", 14: "20:50", 15: "21:50", 16: "22:50"
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const dashboardApp = Vue.createApp({
  data() {
    return {
      drawerOpen: false,
      showRegisteredCourses: false,
      userName: "User",
      userId: "",
      userRole: "Student",
      sessionId: "",
      activePage: "My Dashboard",
      dayNamesMap: TTMS_DAYS,
      currentPage: 1,
      pageSize: 15,

      sesi: "2026/2027",
      semester: 1,
      sessemList: [],
      selectedSessem: "",

      isLoadingData: false,
      dataSourceNote: "Live TTMS JSON",

      coursesList: [],
      registeredCourses: [],
      venuesList: [],
      selectedFaculty: "FSKSM",
      searchQuery: "",
      selectedDayFilter: "ALL",
      timetableScope: "personal",
      timetableViewMode: "list",
      timetableEntries: [],
      facultyTimetable: [],

      chartInstances: {},

      monthNames: MONTH_NAMES,
      currentYear: new Date().getFullYear(),
      currentMonth: new Date().getMonth(),
      selectedDate: new Date(),

      menuItems: [
        { label: "My Dashboard", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Timetable", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Timetable Analysis", roles: ["Admin"] },
        { label: "Resource Utilization", roles: ["Admin"] },
        { label: "Clash Detection", roles: ["Admin"] },
        { label: "Sesi & Semester", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Courses", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Venues", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Room Utilization", roles: ["Admin"] },
        { label: "Time-Slot Utilization", roles: ["Admin"] },
        { label: "Venue Clash Detection", roles: ["Admin"] }
      ]
    };
  },

  computed: {
    authorizedMenuItems() {
      return this.menuItems.filter((item) => item.roles.includes(this.userRole));
    },

    filteredCourses() {
      const q = this.searchQuery.toLowerCase().trim();
      if (!q) return this.coursesList;
      return this.coursesList.filter(
        (c) =>
          (c.kod_subjek || "").toLowerCase().includes(q) ||
          (c.nama_subjek || "").toLowerCase().includes(q)
      );
    },

    filteredVenues() {
      const q = this.searchQuery.toLowerCase().trim();
      if (!q) return this.venuesList;
      return this.venuesList.filter(
        (v) =>
          (v.kod_ruang || "").toLowerCase().includes(q) ||
          (v.nama_ruang || "").toLowerCase().includes(q) ||
          (v.jenis || "").toLowerCase().includes(q)
      );
    },

    filteredTimetable() {
      const q = this.searchQuery.toLowerCase().trim();
      return this.timetableEntries.filter((row) => {
        const matchesDay =
          this.selectedDayFilter === "ALL" || String(row.hari) === this.selectedDayFilter;
        const matchesQuery =
          !q ||
          (row.kod_subjek || "").toLowerCase().includes(q) ||
          (row.nama_subjek || "").toLowerCase().includes(q) ||
          (row.kod_ruang || "").toLowerCase().includes(q) ||
          (row.nama_pensyarah || "").toLowerCase().includes(q);
        return matchesDay && matchesQuery;
      });
    },

    groupedTimetable() {
      const groups = [];
      [1, 2, 3, 4, 5, 6, 7].forEach((dayNum) => {
        const slots = this.filteredTimetable
          .filter((item) => Number(item.hari) === dayNum)
          .sort((a, b) => a.startMasa - b.startMasa);
        if (slots.length > 0) {
          groups.push({ hari: dayNum, dayName: TTMS_DAYS[dayNum] || "Day " + dayNum, slots });
        }
      });
      return groups;
    },

    calendarDays() {
      const year = this.currentYear;
      const month = this.currentMonth;
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const cells = [];

      for (let i = 0; i < firstDay; i++) cells.push({ date: null, hasClasses: false });
      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(year, month, d);
        const ttmsHari = dateObj.getDay() + 1;
        const hasClasses = this.timetableEntries.some((slot) => Number(slot.hari) === ttmsHari);
        cells.push({ date: dateObj, hasClasses });
      }
      return cells;
    },

    formattedSelectedDate() {
      if (!this.selectedDate) return "";
      const dayName = TTMS_DAYS[this.selectedDate.getDay() + 1] || "";
      return `${dayName}, ${this.selectedDate.getDate()} ${MONTH_NAMES[this.selectedDate.getMonth()]} ${this.selectedDate.getFullYear()}`;
    },

    classesForSelectedDate() {
      if (!this.selectedDate) return [];
      const ttmsHari = this.selectedDate.getDay() + 1;
      const q = this.searchQuery.toLowerCase().trim();
      return this.timetableEntries
        .filter((slot) => {
          const matchesDay = Number(slot.hari) === ttmsHari;
          const matchesQ =
            !q ||
            (slot.kod_subjek || "").toLowerCase().includes(q) ||
            (slot.nama_subjek || "").toLowerCase().includes(q) ||
            (slot.kod_ruang || "").toLowerCase().includes(q);
          return matchesDay && matchesQ;
        })
        .sort((a, b) => a.startMasa - b.startMasa);
    },

    totalCredits() {
      return this.registeredCourses.reduce((sum, c) => sum + (Number(c.kredit) || 0), 0);
    },

    nextUpcomingClass() {
      const todayTtmsHari = new Date().getDay() + 1;
      return (
        this.timetableEntries.find((item) => Number(item.hari) === todayTtmsHari) ||
        this.timetableEntries[0] ||
        null
      );
    },

    // --- MODULE 2: TIMETABLE ANALYSIS (ADMIN ONLY) ---
    courseWorkloadStats() {
      const map = {};
      const q = this.searchQuery.toLowerCase().trim();
      this.facultyTimetable.forEach((slot) => {
        const code = slot.kod_subjek;
        if (!code || code === "N/A" || code === "UNKNOWN") return;
        if (q && !code.toLowerCase().includes(q) && !(slot.nama_subjek || "").toLowerCase().includes(q)) return;

        if (!map[code]) {
          map[code] = {
            kod_subjek: code,
            nama_subjek: slot.nama_subjek || code,
            totalSlots: 0,
            sections: new Set(),
            venues: new Set()
          };
        }
        map[code].totalSlots += slot.endMasa - slot.startMasa + 1 || 1;
        if (slot.seksyen && slot.seksyen !== "-") {
          map[code].sections.add(slot.seksyen);
        }
        map[code].venues.add(slot.kod_ruang);
      });
      return Object.values(map)
        .map((c) => ({
          ...c,
          sectionCount: c.sections.size || 1,
          venueCount: c.venues.size
        }))
        .sort((a, b) => b.totalSlots - a.totalSlots);
    },

    timetableQualityScore() {
      if (!this.facultyTimetable.length) {
        return { score: 100, label: "Optimal", peakPct: 0, lateCount: 0, issues: [] };
      }
      let score = 100;
      const issues = [];

      const clashCount = this.detectedClashes.length;
      if (clashCount > 0) {
        const penalty = Math.min(40, clashCount * 10);
        score -= penalty;
        issues.push(`${clashCount} venue clash(es) detected (-${penalty})`);
      }

      const peakCount = this.facultyTimetable.filter((s) => s.startMasa >= 4 && s.startMasa <= 6).length;
      const peakPct = Math.round((peakCount / this.facultyTimetable.length) * 100);
      if (peakPct > 40) {
        score -= 15;
        issues.push(`High peak-hour density: ${peakPct}% between 10:00–13:00 (-15)`);
      }

      const lateCount = this.facultyTimetable.filter((s) => s.endMasa >= 12).length;
      if (lateCount > 0) {
        score -= Math.min(15, lateCount * 2);
        issues.push(`${lateCount} evening session(s) after 18:00`);
      }

      score = Math.max(0, score);
      return {
        score,
        label: score >= 85 ? "Excellent" : score >= 70 ? "Good" : "Needs Attention",
        peakPct,
        lateCount,
        issues
      };
    },

    
    timeSlotUtilization() {
      const hours = {};
      for (let m = 2; m <= 12; m++) hours[m] = { masa: m, label: TTMS_SLOT_START[m], count: 0 };
      this.facultyTimetable.forEach((slot) => {
        for (let m = slot.startMasa; m <= slot.endMasa; m++) {
          if (hours[m]) hours[m].count++;
        }
      });
      return Object.values(hours);
    },

    roomUtilizationStats() {
      const roomMap = {};
      const normalizeCode = (code) => String(code || "").trim().toUpperCase();
      const shortNameToCode = {};

      this.venuesList.forEach((v) => {
        const key = normalizeCode(v.kod_ruang);
        if (!key) return;
        roomMap[key] = {
          kod_ruang: v.kod_ruang,
          nama_ruang: v.nama_ruang,
          kapasiti: v.kapasiti || "-",
          usedSlots: 0,
          pct: 0
        };
        if (v.nama_singkatan) {
          shortNameToCode[normalizeCode(v.nama_singkatan)] = key;
        }
      });

      this.facultyTimetable.forEach((slot) => {
        let key = normalizeCode(slot.kod_ruang);
        if (!key || key === "TBA") return;
        if (!roomMap[key] && shortNameToCode[key]) {
          key = shortNameToCode[key];
        }
        if (!roomMap[key]) {
          roomMap[key] = {
            kod_ruang: slot.kod_ruang,
            nama_ruang: slot.kod_ruang,
            kapasiti: "-",
            usedSlots: 0,
            pct: 0
          };
        }
        roomMap[key].usedSlots += slot.endMasa - slot.startMasa + 1 || 1;
      });

      return Object.values(roomMap)
        .filter((r) => r.usedSlots > 0)
        .map((r) => ({ ...r, pct: Math.min(100, Math.round((r.usedSlots / 50) * 100)) }))
        .sort((a, b) => b.usedSlots - a.usedSlots);
    },

    roomUtilizationPct() {
      if (!this.venuesList.length) return 0;
      const totalCapacity = this.venuesList.length * 50;
      const usedSlots = this.facultyTimetable.reduce((sum, s) => sum + (s.endMasa - s.startMasa + 1 || 1), 0);
      return Math.min(100, Math.round((usedSlots / totalCapacity) * 100));
    },

    // --- MODULE 4: CLASH DETECTION (ADMIN ONLY) ---
    detectedClashes() {
      const clashes = [];
      const list = this.facultyTimetable;
      const isValidCourse = (code) => code && code !== "N/A" && code !== "UNKNOWN";
      const formatCourse = (c) =>
        c.seksyen && c.seksyen !== "-"
          ? `${c.kod_subjek} (Sec ${c.seksyen})`
          : c.kod_subjek;

      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.kod_ruang || a.kod_ruang === "TBA" || !isValidCourse(a.kod_subjek)) continue;

        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (!b.kod_ruang || b.kod_ruang === "TBA" || !isValidCourse(b.kod_subjek)) continue;

          if (
            a.kod_ruang === b.kod_ruang &&
            Number(a.hari) === Number(b.hari) &&
            a.kod_subjek !== b.kod_subjek &&
            a.startMasa <= b.endMasa &&
            b.startMasa <= a.endMasa
          ) {
            clashes.push({
              venue: a.kod_ruang,
              dayName: TTMS_DAYS[a.hari] || `Day ${a.hari}`,
              timeOverlap: `${TTMS_SLOT_START[Math.max(a.startMasa, b.startMasa)]} - ${TTMS_SLOT_END[Math.min(a.endMasa, b.endMasa)]}`,
              courseA: formatCourse(a),
              courseB: formatCourse(b)
            });
          }
        }
      }

      return clashes;
    }
  },

  mounted() {
    const rawSession = sessionStorage.getItem("ttms_session");
    if (rawSession) {
      const session = JSON.parse(rawSession);
      this.userName = session.full_name || session.userId || "User";
      this.userId = session.userId || "";
      this.userRole = session.userRole || sessionStorage.getItem("userRole") || "Student";
      this.sessionId = session.session_id || "";
    }

    this.timetableScope = this.userRole === "Admin" ? "faculty" : "personal";
    this.selectedDayFilter = "ALL";
    this.loadInitialData();
  },

  methods: {
    openDrawer() { this.drawerOpen = true; },
    closeDrawer() { this.drawerOpen = false; },
    navigateModule(pageName) {
      const allowed = this.authorizedMenuItems.some((item) => item.label === pageName);
      if (!allowed) {
        this.activePage = "My Dashboard";
        this.drawerOpen = false;
        return;
      }
      this.activePage = pageName;
      this.searchQuery = "";
      this.selectedDayFilter = "ALL";
      this.currentPage = 1;
      this.drawerOpen = false;
      this.renderActiveModuleCharts();
    },
    goBack() {
      if (this.activePage !== "My Dashboard") this.navigateModule("My Dashboard");
      else this.triggerLogout();
    },
    triggerLogout() {
      this.drawerOpen = false;
      if (typeof window.initiateLogout === "function") window.initiateLogout();
    },
    isSameDate(d1, d2) {
      return d1 && d2 &&
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();
    },

    normalizeAndMergeSlots(rawSlots, courseNameLookup = {}) {
      if (!Array.isArray(rawSlots) || rawSlots.length === 0) return [];

      const getSubjectCode = (slot) =>
        slot.kod_subjek ||
        (typeof slot.subjek === "object" ? slot.subjek?.kod_subjek : slot.subjek) ||
        "";

      const getRoomCode = (slot) => {
        const rawRoom =
          slot.ruang && typeof slot.ruang === "object"
            ? slot.ruang.kod_ruang || slot.ruang.nama_singkatan || slot.ruang.nama_ruang || ""
            : slot.ruang || slot.kod_ruang || "";
        return String(rawRoom).trim() || "TBA";
      };

      const sorted = [...rawSlots].sort((a, b) => {
        if (Number(a.hari) !== Number(b.hari)) return Number(a.hari) - Number(b.hari);
        const codeA = getSubjectCode(a);
        const codeB = getSubjectCode(b);
        if (codeA !== codeB) return codeA.localeCompare(codeB);
        if (String(a.seksyen || "") !== String(b.seksyen || "")) {
          return String(a.seksyen || "").localeCompare(String(b.seksyen || ""));
        }
        return Number(a.masa) - Number(b.masa);
      });

      const merged = [];
      for (const slot of sorted) {
        const hariNum = Number(slot.hari);
        const masaNum = Number(slot.masa);
        if (!hariNum || !masaNum) continue;

        const subjectCode = String(getSubjectCode(slot)).trim();
        if (!subjectCode || subjectCode === "N/A" || subjectCode === "UNKNOWN") {
          continue;
        }

        const roomCode = getRoomCode(slot);
        const seksyenVal = slot.seksyen ? String(slot.seksyen).trim() : "-";
        const prev = merged[merged.length - 1];

        if (
          prev &&
          prev.kod_subjek === subjectCode &&
          prev.kod_ruang === roomCode &&
          prev.seksyen === seksyenVal &&
          prev.hari === hariNum &&
          prev.kod_ruang === roomCode &&
          prev.endMasa + 1 === masaNum
        ) {
          prev.endMasa = masaNum;
          prev.timeLabel = `${TTMS_SLOT_START[prev.startMasa] || "08:00"} - ${TTMS_SLOT_END[masaNum] || "09:50"}`;
        } else {
          merged.push({
            kod_subjek: subjectCode,
            nama_subjek:
              slot.nama_subjek ||
              (typeof slot.subjek === "object" ? slot.subjek?.nama_subjek : "") ||
              courseNameLookup[subjectCode] ||
              subjectCode ||
              "Course Session",
            nama_pensyarah: slot.nama_pensyarah || "",
            seksyen: seksyenVal,
            hari: hariNum,
            dayName: TTMS_DAYS[hariNum] || "Monday",
            startMasa: masaNum,
            endMasa: masaNum,
            timeLabel: `${TTMS_SLOT_START[masaNum] || "08:00"} - ${TTMS_SLOT_END[masaNum] || "08:50"}`,
            kod_ruang: roomCode
          });
        }
      }
      return merged.sort((a, b) => a.hari - b.hari || a.startMasa - b.startMasa);
    },

    async loadInitialData() {
      this.isLoadingData = true;
      try {
        const { data: list, source } = await window.TTMSApi.getSesiSemester();
        this.dataSourceNote = source;
        if (Array.isArray(list) && list.length > 0) {
          this.sessemList = list.slice(0, 15);
          this.sesi = list[0].sesi || this.sesi;
          this.semester = list[0].semester || this.semester;
          this.selectedSessem = `${this.sesi}-${this.semester}`;
        }

        const bundle = await window.TTMSApi.preloadAllData(
          this.sesi,
          this.semester,
          this.userRole,
          this.userId,
          this.selectedFaculty
        );
        this.coursesList = Array.isArray(bundle.coursesList) ? bundle.coursesList : [];
        this.venuesList = Array.isArray(bundle.venuesList) ? bundle.venuesList : [];

        const courseLookup = {};
        this.coursesList.forEach((c) => { courseLookup[c.kod_subjek] = c.nama_subjek; });

        if (this.userRole === "Admin") {
          const cacheKey = `admin_fac_tt_${this.sesi}_${this.semester}_${this.selectedFaculty}`;
          const saved = localStorage.getItem(cacheKey);
          if (saved) {
            this.facultyTimetable = JSON.parse(saved);
            this.timetableEntries = this.facultyTimetable;
            this.renderActiveModuleCharts();
          }

          let roomSlots = [];
          if (typeof window.TTMSApi.getAllRoomSchedules === "function") {
            roomSlots = await window.TTMSApi.getAllRoomSchedules(
              this.sesi,
              this.semester,
              this.venuesList
            );
          }

          const rawSchedule = roomSlots.length > 0 ? roomSlots : bundle.facultyTimetable;
          this.facultyTimetable = this.normalizeAndMergeSlots(rawSchedule, courseLookup);
          this.timetableEntries = this.facultyTimetable;
          localStorage.setItem(cacheKey, JSON.stringify(this.facultyTimetable));
        } else {
          
          await this.buildPersonalTimetable(bundle.enrolledList, courseLookup);
        }

        if (this.timetableEntries.length === 0) this.loadFallbackDatasets();
        this.renderActiveModuleCharts();
      } catch (err) {
        console.error("loadInitialData error:", err);
        this.dataSourceNote = "Sample Cache (Check CORS)";
        this.loadFallbackDatasets();
      } finally {
        this.isLoadingData = false;
      }
    },

    async buildPersonalTimetable(enrolled, courseLookup) {
      if (!Array.isArray(enrolled) || enrolled.length === 0) return;

      const hasSessem = enrolled.some((c) => c.sesi && c.semester);
      const latestSesi = (hasSessem && enrolled[0].sesi) || this.sesi;
      const latestSem = (hasSessem && enrolled[0].semester) || this.semester;

      const currentCourses = hasSessem
        ? enrolled.filter(
            (c) =>
              String(c.sesi).trim() === String(latestSesi).trim() &&
              String(c.semester).trim() === String(latestSem).trim()
          )
        : enrolled;

      this.registeredCourses = currentCourses.map((c) => ({
        ...c,
        kod_subjek: c.kod_subjek || c.domain || "N/A",
        nama_subjek: c.nama_subjek || courseLookup[c.kod_subjek] || c.kod_subjek || "Course",
        kredit: Number(c.kredit ?? (c.kod_subjek ? String(c.kod_subjek).slice(-1) : 0)) || 0
      }));

      
      const schedulable = currentCourses.filter((c) => c.kod_subjek);
      if (schedulable.length === 0) {
        this.timetableEntries = [];
        return;
      }

      const responses = await Promise.all(
        schedulable.map((c) =>
          window.TTMSApi.getSubjectSchedule(latestSesi, latestSem, c.kod_subjek, c.seksyen)
        )
      );
      let combined = [];
      responses.forEach((r) => {
        if (Array.isArray(r.data)) combined = combined.concat(r.data);
      });
      this.timetableEntries = this.normalizeAndMergeSlots(combined, courseLookup);
    },

    async onSessemChange() {
      const [s, sem] = this.selectedSessem.split("-");
      this.sesi = s;
      this.semester = sem;
      this.searchQuery = "";
      this.isLoadingData = true;
      try {
        const { data: courses } = await window.TTMSApi.getCourses(this.sesi, this.semester);
        this.coursesList = Array.isArray(courses) ? courses : [];

        if (this.userRole === "Admin") {
          const { data: facSlots } = await window.TTMSApi.getFacultyTimetable(this.sesi, this.semester);
          const lookup = {};
          this.coursesList.forEach((c) => { lookup[c.kod_subjek] = c.nama_subjek; });

          let roomSlots = [];
          if (typeof window.TTMSApi.getAllRoomSchedules === "function") {
            roomSlots = await window.TTMSApi.getAllRoomSchedules(
              this.sesi,
              this.semester,
              this.venuesList
            );
          }

          const rawSchedule = roomSlots.length > 0 ? roomSlots : facSlots;
          this.facultyTimetable = this.normalizeAndMergeSlots(rawSchedule, lookup);
          this.timetableEntries = this.facultyTimetable;
          localStorage.setItem(
            `admin_fac_tt_${this.sesi}_${this.semester}_${this.selectedFaculty}`,
            JSON.stringify(this.facultyTimetable)
          );
          this.renderActiveModuleCharts();
        }
      } finally {
        this.isLoadingData = false;
      }
    },

    async onFacultyChange() {
      this.searchQuery = "";
      this.isLoadingData = true;
      try {
        const { data } = await window.TTMSApi.getVenues(this.selectedFaculty);
        this.venuesList = Array.isArray(data) ? data : [];

        if (this.userRole === "Admin" && typeof window.TTMSApi.getAllRoomSchedules === "function") {
          const courseLookup = {};
          this.coursesList.forEach((c) => { courseLookup[c.kod_subjek] = c.nama_subjek; });
          const roomSlots = await window.TTMSApi.getAllRoomSchedules(
            this.sesi,
            this.semester,
            this.venuesList
          );
          if (roomSlots.length > 0) {
            this.facultyTimetable = this.normalizeAndMergeSlots(roomSlots, courseLookup);
            this.timetableEntries = this.facultyTimetable;
            localStorage.setItem(
              `admin_fac_tt_${this.sesi}_${this.semester}_${this.selectedFaculty}`,
              JSON.stringify(this.facultyTimetable)
            );
          }
          this.renderActiveModuleCharts();
        }
      } finally {
        this.isLoadingData = false;
      }
    },

    renderChart(canvasId, type, labels, datasetLabel, dataValues, color = "#2563eb") {
      this.$nextTick(() => {
        const ctx = document.getElementById(canvasId);
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartInstances[canvasId]) this.chartInstances[canvasId].destroy();

        this.chartInstances[canvasId] = new Chart(ctx, {
          type,
          data: {
            labels,
            datasets: [
              {
                label: datasetLabel,
                data: dataValues,
                backgroundColor: color,
                borderColor: color,
                borderRadius: 6,
                fill: type === "line" ? false : true
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
          }
        });
      });
    },

    renderActiveModuleCharts() {
      if (this.userRole !== "Admin") return;
      if (this.activePage === "Timetable Analysis") {
        const top = this.courseWorkloadStats.slice(0, 8);
        this.renderChart(
          "workloadChart",
          "bar",
          top.map((c) => c.kod_subjek),
          "Weekly Hours",
          top.map((c) => c.totalSlots),
          "#1d4ed8"
        );
      } else if (this.activePage === "Resource Utilization") {
        this.renderChart(
          "timeslotChart",
          "line",
          this.timeSlotUtilization.map((t) => t.label),
          "Active Classes",
          this.timeSlotUtilization.map((t) => t.count),
          "#0284c7"
        );
        const topRooms = this.roomUtilizationStats.slice(0, 8);
        this.renderChart(
          "roomUtilChart",
          "bar",
          topRooms.map((r) => r.kod_ruang),
          "Utilization %",
          topRooms.map((r) => r.pct),
          "#16a34a"
        );
      }
    },

    loadFallbackDatasets() {
      if (this.sessemList.length === 0) {
        this.sessemList = [{ sesi: "2026/2027", semester: 1, tarikh_mula: "2026-10-11", tarikh_tamat: "2027-01-23", status_aktif: 1 }];
      }
      if (this.coursesList.length === 0) {
        this.coursesList = [
          { kod_subjek: "SECV 3104", nama_subjek: "Application Development", kod_fakulti: "FSKSM", kredit: 4 },
          { kod_subjek: "SECV 3213", nama_subjek: "Fundamental of Image Processing", kod_fakulti: "FSKSM", kredit: 3 },
          { kod_subjek: "SECJ 3553", nama_subjek: "Artificial Intelligence", kod_fakulti: "FSKSM", kredit: 3 }
        ];
      }
      if (this.venuesList.length === 0) {
        this.venuesList = [
          { kod_ruang: "N28-BK1", nama_ruang: "Bilik Kuliah 1", kod_fakulti: "FSKSM", kapasiti: 168 },
          { kod_ruang: "N28-BK2", nama_ruang: "Bilik Kuliah 2", kod_fakulti: "FSKSM", kapasiti: 120 },
          { kod_ruang: "CGMTL", nama_ruang: "Computer Graphic & Multimedia Lab", kod_fakulti: "FSKSM", kapasiti: 44 }
        ];
      }
      if (this.facultyTimetable.length === 0 && this.userRole === "Admin") {
        this.facultyTimetable = [
          { kod_subjek: "SECV 3104", nama_subjek: "Application Development", seksyen: "01", hari: 2, dayName: "Monday", startMasa: 4, endMasa: 5, timeLabel: "10:00 - 11:50", kod_ruang: "N28-BK1" },
          { kod_subjek: "SECV 3213", nama_subjek: "Fundamental of Image Processing", seksyen: "02", hari: 3, dayName: "Tuesday", startMasa: 2, endMasa: 3, timeLabel: "08:00 - 09:50", kod_ruang: "N28-BK2" },
          { kod_subjek: "SECJ 3553", nama_subjek: "Artificial Intelligence", seksyen: "01", hari: 4, dayName: "Wednesday", startMasa: 8, endMasa: 9, timeLabel: "14:00 - 15:50", kod_ruang: "N28-BK2" }
        ];
      }
      if (this.timetableEntries.length === 0 && this.userRole === "Admin") {
        this.timetableEntries = this.facultyTimetable;
      }
    }
  }
});

window.dashboardApp = dashboardApp;
if (!window.DEFER_DASHBOARD_MOUNT) {
  dashboardApp.mount("#dashboardApp");
}