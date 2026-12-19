const TTMS_CGI_URL = "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi";

const TTMS_DAYS = {
  1: "Sunday",
  2: "Monday",
  3: "Tuesday",
  4: "Wednesday",
  5: "Thursday",
  6: "Friday",
  7: "Saturday"
};

const TTMS_SLOT_START = {
  1: "07:00",
  2: "08:00",
  3: "09:00",
  4: "10:00",
  5: "11:00",
  6: "12:00",
  7: "13:00",
  8: "14:00",
  9: "15:00",
  10: "16:00",
  11: "17:00",
  12: "18:00",
  13: "19:00",
  14: "20:00",
  15: "21:00",
  16: "22:00"
};

const TTMS_SLOT_END = {
  1: "07:50",
  2: "08:50",
  3: "09:50",
  4: "10:50",
  5: "11:50",
  6: "12:50",
  7: "13:50",
  8: "14:50",
  9: "15:50",
  10: "16:50",
  11: "17:50",
  12: "18:50",
  13: "19:50",
  14: "20:50",
  15: "21:50",
  16: "22:50"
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

      monthNames: MONTH_NAMES,
      currentYear: new Date().getFullYear(),
      currentMonth: new Date().getMonth(),
      selectedDate: new Date(),

      menuItems: [
        { label: "My Dashboard", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Timetable", roles: ["Student", "Lecturer", "Admin"] },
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
      const dayOrder = [1, 2, 3, 4, 5, 6, 7];

      dayOrder.forEach((dayNum) => {
        const slots = this.filteredTimetable
          .filter((item) => Number(item.hari) === dayNum)
          .sort((a, b) => a.startMasa - b.startMasa);

        if (slots.length > 0) {
          groups.push({
            hari: dayNum,
            dayName: TTMS_DAYS[dayNum] || "Day " + dayNum,
            slots: slots
          });
        }
      });

      return groups;
    },

    currentMonthName() {
      return MONTH_NAMES[this.currentMonth];
    },

    calendarDays() {
      const year = this.currentYear;
      const month = this.currentMonth;
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const cells = [];

      for (let i = 0; i < firstDay; i++) {
        cells.push({ date: null, hasClasses: false });
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(year, month, d);
        const ttmsHari = dateObj.getDay() + 1;
        const hasClasses = this.timetableEntries.some(
          (slot) => Number(slot.hari) === ttmsHari
        );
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
      return this.registeredCourses.reduce(
        (sum, course) => sum + (Number(course.kredit) || 0),
        0
      );
    },

    nextUpcomingClass() {
      const todayTtmsHari = new Date().getDay() + 1;
      const todayClass = this.timetableEntries.find(
        (item) => Number(item.hari) === todayTtmsHari
      );

      if (todayClass) {
        return todayClass;
      }

      return (
        this.timetableEntries[0] || {
          kod_subjek: "SECV 3104",
          nama_subjek: "Application Development",
          dayName: "Monday",
          timeLabel: "10:00 - 11:50",
          kod_ruang: "N28-BK1"
        }
      );
    },

    roomUtilizationPct() {
      if (!this.venuesList.length) return 0;
      const totalWeeklyCapacity = this.venuesList.length * 50;
      const usedSlots = this.timetableEntries.reduce(
        (sum, s) => sum + ((s.endMasa - s.startMasa + 1) || 1),
        0
      );
      return Math.min(100, Math.round((usedSlots / totalWeeklyCapacity) * 100));
    },

    detectedClashes() {
      const clashes = [];

      for (let i = 0; i < this.timetableEntries.length; i++) {
        for (let j = i + 1; j < this.timetableEntries.length; j++) {
          const a = this.timetableEntries[i];
          const b = this.timetableEntries[j];

          const roomA = String(a.kod_ruang || "").trim().toUpperCase();
          const roomB = String(b.kod_ruang || "").trim().toUpperCase();

          const courseA = String(a.kod_subjek || "").trim().toUpperCase();
          const courseB = String(b.kod_subjek || "").trim().toUpperCase();

          // Ignore missing venue information
          if (!roomA || roomA === "TBA") continue;

          // Ignore classes in different venues or on different days
          if (roomA !== roomB || Number(a.hari) !== Number(b.hari)) continue;

          // Ignore different sections of the same course (mass lecture)
          if (courseA === courseB) continue;

          // Check whether their time slots overlap
          if (
            a.startMasa <= b.endMasa &&
            b.startMasa <= a.endMasa
          ) {
            clashes.push(
              `${roomA} (${courseA} vs ${courseB})`
            );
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
    if (this.userRole === "Admin") {
      this.selectedDayFilter = "2";
    }
    this.loadInitialData();
  },

  methods: {
    openDrawer() {
      this.drawerOpen = true;
    },
    closeDrawer() {
      this.drawerOpen = false;
    },
    navigateModule(pageName) {
      this.activePage = pageName;
      this.searchQuery = "";
      this.selectedDayFilter = this.userRole === "Admin" ? "2" : "ALL";
      this.currentPage = 1;
      this.drawerOpen = false;
    },
    goBack() {
      if (this.activePage !== "My Dashboard") {
        this.navigateModule("My Dashboard");
      } else {
        this.triggerLogout();
      }
    },
    triggerLogout() {
      this.drawerOpen = false;
      if (typeof window.initiateLogout === "function") {
        window.initiateLogout();
      }
    },

    isSameDate(d1, d2) {
      if (!d1 || !d2) return false;
      return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
      );
    },

    parseJsonSafe(res) {
      if (typeof res === "string") {
        try {
          return JSON.parse(res);
        } catch (e) {
          return [];
        }
      }
      return res || [];
    },

    normalizeAndMergeSlots(rawSlots, courseNameLookup = {}) {
      if (!Array.isArray(rawSlots) || rawSlots.length === 0) return [];

      const sorted = [...rawSlots].sort((a, b) => {
        if (Number(a.hari) !== Number(b.hari)) return Number(a.hari) - Number(b.hari);
        if ((a.kod_subjek || "") !== (b.kod_subjek || "")) {
          return (a.kod_subjek || "").localeCompare(b.kod_subjek || "");
        }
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

        const roomCode =
          slot.ruang && typeof slot.ruang === "object"
            ? slot.ruang.kod_ruang || slot.ruang.nama_ruang || "TBA"
            : slot.ruang || slot.kod_ruang || "TBA";

        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.kod_subjek === (slot.kod_subjek || "N/A") &&
          String(prev.seksyen) === String(slot.seksyen || "01") &&
          prev.hari === hariNum &&
          prev.kod_ruang === roomCode &&
          prev.endMasa + 1 === masaNum
        ) {
          prev.endMasa = masaNum;
          prev.timeLabel =
            (TTMS_SLOT_START[prev.startMasa] || "08:00") +
            " - " +
            (TTMS_SLOT_END[masaNum] || "09:50");
        } else {
          merged.push({
            kod_subjek: slot.kod_subjek || "N/A",
            nama_subjek:
              slot.nama_subjek ||
              courseNameLookup[slot.kod_subjek] ||
              slot.kod_subjek ||
              "Course Session",
            nama_pensyarah: slot.nama_pensyarah || "",
            seksyen: slot.seksyen || "01",
            hari: hariNum,
            dayName: TTMS_DAYS[hariNum] || "Monday",
            startMasa: masaNum,
            endMasa: masaNum,
            timeLabel:
              (TTMS_SLOT_START[masaNum] || "08:00") +
              " - " +
              (TTMS_SLOT_END[masaNum] || "08:50"),
            kod_ruang: roomCode
          });
        }
      }

      return merged.sort((a, b) => a.hari - b.hari || a.startMasa - b.startMasa);
    },

    loadInitialData() {
      this.isLoadingData = true;

      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param({ entity: "sesisemester" }),
        success: (res) => {
          const list = this.parseJsonSafe(res);
          if (Array.isArray(list) && list.length > 0) {
            this.sessemList = list.slice(0, 15);
            this.sesi = list[0].sesi || this.sesi;
            this.semester = list[0].semester || this.semester;
            this.selectedSessem = this.sesi + "-" + this.semester;
          }
          this.fetchCourses();
          this.fetchVenues();
          this.fetchTimetable();
        },
        error: () => {
          this.dataSourceNote = "Sample Cache (Check CORS for Live CGI)";
          this.loadFallbackDatasets();
          this.isLoadingData = false;
        }
      });
    },

    fetchCourses() {
      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param({ entity: "subjek", sesi: this.sesi, semester: this.semester }),
        success: (res) => {
          const parsed = this.parseJsonSafe(res);
          this.coursesList = Array.isArray(parsed) ? parsed : [];
          this.fetchRegisteredCourses();
        },
        error: () => {
          this.coursesList = [];
        }
      });
    },

    onSessemChange() {
      const parts = this.selectedSessem.split("-");
      this.sesi = parts[0];
      this.semester = parts[1];
      this.searchQuery = "";
      this.currentPage = 1;
      this.coursesList = [];
      this.fetchCourses();
      if (this.userRole === "Admin") {
        this.fetchTimetable();
      }
    },

    fetchVenues() {
      const params = { entity: "ruang" };
      if (this.selectedFaculty && this.selectedFaculty !== "ALL") {
        params.kod_fakulti = this.selectedFaculty;
      }

      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param(params),
        success: (res) => {
          const parsed = this.parseJsonSafe(res);
          this.venuesList = Array.isArray(parsed) ? parsed : [];
        },
        error: () => {
          this.venuesList = [];
        }
      });
    },

    onFacultyChange() {
      this.searchQuery = "";
      this.fetchVenues();
    },

    fetchTimetable() {
      if (this.userRole === "Admin") {
        this.isLoadingData = true;
        $.ajax({
          type: "GET",
          url: TTMS_CGI_URL,
          data: $.param({
            entity: "jadual_subjek",
            sesi: this.sesi,
            semester: this.semester
          }),
          success: (res) => {
            this.isLoadingData = false;
            const rawSlots = this.parseJsonSafe(res);
            const courseLookup = {};
            this.coursesList.forEach((c) => {
              courseLookup[c.kod_subjek] = c.nama_subjek;
            });

            const merged = this.normalizeAndMergeSlots(rawSlots, courseLookup);
            if (merged.length > 0) {
              this.timetableEntries = merged;
            } else {
              this.loadFallbackDatasets();
            }
          },
          error: () => {
            this.isLoadingData = false;
            this.loadFallbackDatasets();
          }
        });
        return;
      }

      const enrollmentParams =
        this.userRole === "Lecturer"
          ? { entity: "pensyarah_subjek", no_pekerja: this.userId }
          : { entity: "pelajar_subjek", no_matrik: this.userId };

      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param(enrollmentParams),
        success: (res) => {
          const enrolled = this.parseJsonSafe(res);
          if (!Array.isArray(enrolled) || enrolled.length === 0) {
            this.isLoadingData = false;
            this.loadFallbackDatasets();
            return;
          }

          const latestSesi = enrolled[0].sesi || this.sesi;
          const latestSem = enrolled[0].semester || this.semester;
          const currentCourses = enrolled.filter(
            (c) => c.sesi === latestSesi && String(c.semester) === String(latestSem)
          );

          const nameMap = {};
          currentCourses.forEach((c) => {
            nameMap[c.kod_subjek] = c.nama_subjek;
          });

          const scheduleRequests = currentCourses.map((course) =>
            $.ajax({
              type: "GET",
              url: TTMS_CGI_URL,
              data: $.param({
                entity: "jadual_subjek",
                sesi: latestSesi,
                semester: latestSem,
                kod_subjek: course.kod_subjek,
                seksyen: course.seksyen
              })
            })
          );

          Promise.all(scheduleRequests)
            .then((responses) => {
              this.isLoadingData = false;
              let combinedSlots = [];
              responses.forEach((r) => {
                const slots = this.parseJsonSafe(r);
                if (Array.isArray(slots)) {
                  combinedSlots = combinedSlots.concat(slots);
                }
              });

              const merged = this.normalizeAndMergeSlots(combinedSlots, nameMap);
              if (merged.length > 0) {
                this.timetableEntries = merged;
              } else {
                this.loadFallbackDatasets();
              }
            })
            .catch(() => {
              this.isLoadingData = false;
              this.loadFallbackDatasets();
            });
        },
        error: () => {
          this.isLoadingData = false;
          this.loadFallbackDatasets();
        }
      });
    },

    loadFallbackDatasets() {
      if (this.sessemList.length === 0) {
        this.sessemList = [
          { sesi: "2026/2027", semester: 1, tarikh_mula: "2026-10-11", tarikh_tamat: "2027-01-23", status_aktif: 1 },
          { sesi: "2025/2026", semester: 3, tarikh_mula: "2026-07-26", tarikh_tamat: "2026-09-19", status_aktif: 0 },
          { sesi: "2025/2026", semester: 2, tarikh_mula: "2026-03-15", tarikh_tamat: "2026-06-27", status_aktif: 0 }
        ];
      }

      if (this.coursesList.length === 0) {
        this.coursesList = [
          { kod_subjek: "SECV 3104", nama_subjek: "Application Development", kod_fakulti: "FSKSM", kredit: 4 },
          { kod_subjek: "SECV 3213", nama_subjek: "Fundamental of Image Processing", kod_fakulti: "FSKSM", kredit: 3 },
          { kod_subjek: "SECJ 3553", nama_subjek: "Artificial Intelligence", kod_fakulti: "FSKSM", kredit: 3 },
          { kod_subjek: "SECV 3032", nama_subjek: "Final Year Project I", kod_fakulti: "FSKSM", kredit: 2 }
        ];
      }

      if (this.venuesList.length === 0) {
        this.venuesList = [
          { kod_ruang: "N28-105-01", nama_ruang: "Bilik Kuliah 1", nama_singkatan: "BK1", kod_fakulti: "FSKSM", jenis: "Bilik Kuliah", kapasiti: 168 },
          { kod_ruang: "N28-106-01", nama_ruang: "Bilik Kuliah 5", nama_singkatan: "BK5", kod_fakulti: "FSKSM", jenis: "Bilik Kuliah", kapasiti: 120 },
          { kod_ruang: "N28-202-01", nama_ruang: "Virtual Environment Teaching Lab", nama_singkatan: "VETL", kod_fakulti: "FSKSM", jenis: "Makmal", kapasiti: 26 },
          { kod_ruang: "N28-223-02", nama_ruang: "Computer Graphic & Multimedia Teaching Lab", nama_singkatan: "CGMTL", kod_fakulti: "FSKSM", jenis: "Makmal", kapasiti: 44 }
        ];
      }

      if (this.timetableEntries.length === 0) {
        this.timetableEntries = [
          {
            kod_subjek: "SECV 3104",
            nama_subjek: "Application Development",
            seksyen: "01",
            hari: 2,
            dayName: "Monday",
            startMasa: 4,
            endMasa: 5,
            timeLabel: "10:00 - 11:50",
            kod_ruang: "N28-BK1"
          },
          {
            kod_subjek: "SECV 3213",
            nama_subjek: "Fundamental of Image Processing",
            seksyen: "02",
            hari: 3,
            dayName: "Tuesday",
            startMasa: 2,
            endMasa: 3,
            timeLabel: "08:00 - 09:50",
            kod_ruang: "N28-MK2"
          },
          {
            kod_subjek: "SECJ 3553",
            nama_subjek: "Artificial Intelligence",
            seksyen: "01",
            hari: 4,
            dayName: "Wednesday",
            startMasa: 8,
            endMasa: 9,
            timeLabel: "14:00 - 15:50",
            kod_ruang: "N28-BK2"
          },
          {
            kod_subjek: "SECV 3104",
            nama_subjek: "Application Development",
            seksyen: "02",
            hari: 6,
            dayName: "Friday",
            startMasa: 2,
            endMasa: 3,
            timeLabel: "08:00 - 09:50",
            kod_ruang: "CGMTL"
          }
        ];
      }
    },

    fetchRegisteredCourses() {
      if (this.userRole !== "Student" || !this.userId) {
        this.registeredCourses = [];
        return;
      }

      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param({
          entity: "pelajar_subjek",
          no_matrik: this.userId
        }),
        success: (res) => {
          const enrolled = this.parseJsonSafe(res);
          if (!Array.isArray(enrolled) || enrolled.length === 0) {
            return;
          }

          const latestSesi = enrolled[0].sesi;
          const latestSemester = enrolled[0].semester;

          const currentCourses = enrolled.filter(
            (course) =>
              String(course.sesi).trim() === String(latestSesi).trim() &&
              String(course.semester).trim() === String(latestSemester).trim()
          );

          this.registeredCourses = currentCourses.map((course) => {
            const courseInfo = this.coursesList.find(
              (item) =>
                String(item.kod_subjek).trim().toUpperCase() ===
                String(course.kod_subjek).trim().toUpperCase()
            );

            return {
              ...course,
              nama_subjek:
                course.nama_subjek ||
                courseInfo?.nama_subjek ||
                course.kod_subjek,
              kredit:
                Number(
                  course.kredit ??
                    courseInfo?.kredit ??
                    String(course.kod_subjek).slice(-1)
                ) || 0
            };
          });
        },
        error: (xhr, status, error) => {
          console.error("Failed to retrieve registered courses:", error);
        }
      });
    }
  }
});

window.dashboardApp = dashboardApp;
if (!window.DEFER_DASHBOARD_MOUNT) {
  dashboardApp.mount("#dashboardApp");
}