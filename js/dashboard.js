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
  12: "18:00"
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
  12: "18:50"
};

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

   
      sesi: "2026/2027",
      semester: 1,
      sessemList: [], 
      selectedSessem: "",

      
      isLoadingData: false,
      dataSourceNote: "Live TTMS JSON",

      
      coursesList: [],
      registeredCourses: [],
      venuesList: [],
      searchQuery: "",
      selectedDayFilter: "ALL",    
      timetableScope: "personal", 
      timetableEntries: [],

      menuItems: [
        { label: "My Dashboard", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Timetable", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Basic Timetable", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Courses", roles: ["Student", "Lecturer", "Admin"] },
        { label: "Venues", roles: ["Student", "Lecturer", "Admin"] }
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
          (v.nama_ruang || "").toLowerCase().includes(q)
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
          (row.kod_ruang || "").toLowerCase().includes(q);
        return matchesDay && matchesQuery;
      });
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

    if (this.userRole === "Admin") {
      this.timetableScope = "faculty";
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
      if (pageName === "Basic Timetable") {
        this.drawerOpen = false;
        window.location.href = "../timetable.html";
        return;
      }

      else if (pageName === "BasicTimetable") {
        this.drawerOpen = false;
        window.location.href = "../timetable.html";
        return;
      }

      this.activePage = pageName;
      this.searchQuery = "";
      this.selectedDayFilter = "ALL";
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
        return Number(a.masa) - Number(b.masa);
      });

      const merged = [];
      for (const slot of sorted) {
        const hariNum = Number(slot.hari);
        const masaNum = Number(slot.masa);
        if (!hariNum || !masaNum) continue;

        const roomCode =
          slot.ruang && slot.ruang.kod_ruang
            ? slot.ruang.kod_ruang
            : slot.kod_ruang || "TBA";

        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.kod_subjek === slot.kod_subjek &&
          prev.seksyen === (slot.seksyen || "01") &&
          prev.hari === hariNum &&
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
      return merged;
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
            this.sessemList = list.slice(0, 10);        
            this.sesi = list[0].sesi || this.sesi;
            this.semester = list[0].semester || this.semester;
            this.selectedSessem = this.sesi + "-" + this.semester;
          }
          this.fetchCoursesAndVenues();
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
          this.coursesList = Array.isArray(parsed) ? parsed : [];   // 没有数据就是空，不要用假数据
          this.fetchRegisteredCourses();  // Fetch registered courses after fetching the general course list
        },
        error: () => {
          this.coursesList = [];
        }
      });
    },

    onSessemChange() {
      const parts = this.selectedSessem.split("-");   // ["2026/2027", "1"]
      this.sesi = parts[0];
      this.semester = parts[1];
      this.searchQuery = "";
      this.coursesList = [];
      this.fetchCourses();
    },

    fetchCoursesAndVenues() {
      
      this.fetchCourses();

      
      $.ajax({
        type: "GET",
        url: TTMS_CGI_URL,
        data: $.param({
          entity: "ruang",
          kod_fakulti: "FSKSM"
        }),
        success: (res) => {
          const parsed = this.parseJsonSafe(res);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.venuesList = parsed.slice(0, 40);
          }
        }
      });
    },

    
    fetchTimetable() {
      if (this.timetableScope === "faculty" || this.userRole === "Admin") {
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
            const merged = this.normalizeAndMergeSlots(rawSlots.slice(0, 120));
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

    switchTimetableScope(scope) {
      this.timetableScope = scope;
      this.isLoadingData = true;
      this.fetchTimetable();
    },

    loadFallbackDatasets() {
      if (this.coursesList.length === 0) {
        this.coursesList = [
          { kod_subjek: "SECV 3104", nama_subjek: "Application Development", kredit: 4 },
          { kod_subjek: "SECV 3213", nama_subjek: "Fundamental of Image Processing", kredit: 3 },
          { kod_subjek: "SECJ 3553", nama_subjek: "Artificial Intelligence", kredit: 3 },
          { kod_subjek: "SECV 3032", nama_subjek: "Final Year Project I", kredit: 2 }
        ];
      }

      if (this.venuesList.length === 0) {
        this.venuesList = [
          { kod_ruang: "N28-BK1", nama_ruang: "Bilik Kuliah 1", kapasiti: 80 },
          { kod_ruang: "N28-BK2", nama_ruang: "Bilik Kuliah 2", kapasiti: 80 },
          { kod_ruang: "N28-MK1", nama_ruang: "Makmal Komputer 1", kapasiti: 40 },
          { kod_ruang: "N28-MK2", nama_ruang: "Makmal Komputer 2", kapasiti: 40 }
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
            timeLabel: "10:00 - 11:50",
            kod_ruang: "N28-BK1"
          },
          {
            kod_subjek: "SECV 3213",
            nama_subjek: "Fundamental of Image Processing",
            seksyen: "02",
            hari: 3,
            dayName: "Tuesday",
            timeLabel: "08:00 - 09:50",
            kod_ruang: "N28-MK2"
          },
          {
            kod_subjek: "SECJ 3553",
            nama_subjek: "Artificial Intelligence",
            seksyen: "01",
            hari: 4,
            dayName: "Wednesday",
            timeLabel: "14:00 - 15:50",
            kod_ruang: "N28-BK2"
          },
          {
            kod_subjek: "SECV 3032",
            nama_subjek: "Final Year Project I",
            seksyen: "01",
            hari: 5,
            dayName: "Thursday",
            timeLabel: "09:00 - 10:50",
            kod_ruang: "N28-MK1"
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

                  if (!Array.isArray(enrolled)) {
                      console.error("Invalid registered courses response:", enrolled);
                      return;
                  }

                  // Use the latest session and semester available in enrolment data
                  const latestSesi = enrolled[0].sesi;
                  const latestSemester = enrolled[0].semester;

                  const currentCourses = enrolled.filter(course =>
                      String(course.sesi).trim() === String(latestSesi).trim() &&
                      String(course.semester).trim() === String(latestSemester).trim()
                  );

                  this.registeredCourses = currentCourses.map(course => {
                      const courseInfo = this.coursesList.find(item =>
                          String(item.kod_subjek).trim().toUpperCase() ===
                          String(course.kod_subjek).trim().toUpperCase()
                      );

                      return {
                          ...course,
                          nama_subjek:
                              course.nama_subjek ||
                              courseInfo?.nama_subjek ||
                              course.kod_subjek,

                          kredit: Number(
                              course.kredit ??
                              courseInfo?.kredit ??
                              String(course.kod_subjek).slice(-1)
                          ) || 0
                      };
                  });

                  console.log("Registered courses:", this.registeredCourses);
                  console.log("Total credits:", this.totalCredits);
              },

              error: (xhr, status, error) => {
                  console.error("Failed to retrieve registered courses:", error);
              }
          }
        );
      }
    }
  }
);

dashboardApp.mount("#dashboardApp");