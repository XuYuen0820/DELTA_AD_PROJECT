const TTMS_CGI_URL = "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi";

const TTMS_SLOT_START = {
  1: "7:00 AM",
  2: "8:00 AM",
  3: "9:00 AM",
  4: "10:00 AM",
  5: "11:00 AM",
  6: "12:00 PM",
  7: "1:00 PM",
  8: "2:00 PM",
  9: "3:00 PM",
  10: "4:00 PM",
  11: "5:00 PM",
  12: "6:00 PM"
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
    currentMonthName() {
      return this.currentDate.toLocaleString("default", { month: "long" });
    },
    currentYear() {
      return this.currentDate.getFullYear();
    },
    formattedSelectedDate() {
      return this.selectedDate.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    },

    calendarDays() {
      const year = this.currentDate.getFullYear();
      const month = this.currentDate.getMonth();

      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const days = [];

      for (let i = 0; i < firstDay; i++) {
        days.push({ date: null });
      }

      for (let i = 1; i <= daysInMonth; i++) {
        const date = new Date(year, month, i);
        const jsDay = date.getDay();
        const ttmsDay = jsDay === 0 ? 1 : jsDay + 1;

        let hasClasses = false;
        if (ttmsDay >= 1 && ttmsDay <= 5) {
          hasClasses = this.timetableEntries.some((slot) => slot.hari === ttmsDay);
        }

        days.push({ date: date, hasClasses });
      }

      return days;
    },

    classesForSelectedDate() {
      if (!this.selectedDate) return [];

      const jsDay = this.selectedDate.getDay();
      const ttmsDay = jsDay === 0 ? 1 : jsDay + 1;

      return this.timetableEntries
        .filter((slot) => slot.hari === ttmsDay)
        .sort((a, b) => a.startMasa - b.startMasa);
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
    prevMonth() {
      const d = new Date(this.currentDate);
      d.setMonth(d.getMonth() - 1);
      this.currentDate = d;
    },
    nextMonth() {
      const d = new Date(this.currentDate);
      d.setMonth(d.getMonth() + 1);
      this.currentDate = d;
    },

    goBack() {
      if (this.userRole === "Admin") {
        window.location.href = "admin/admin_dashboard.html";
      } else if (this.userRole === "Lecturer") {
        window.location.href = "lecturer/lecturer_dashboard.html";
      } else {
        window.location.href = "student/student_dashboard.html";
      }
    },

    setScope(scope) {
      this.timetableScope = scope;
      this.fetchLiveTimetable();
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

    mergeSlots(rawSlots, courseNameLookup = {}) {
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

        let lecturerName = slot.nama_pensyarah || "";
        if (lecturerName && !lecturerName.startsWith("Dr.")) {
          lecturerName = "Dr. " + lecturerName;
        }

        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.kod_subjek === slot.kod_subjek &&
          prev.seksyen === (slot.seksyen || "01") &&
          prev.hari === hariNum &&
          prev.endMasa + 1 === masaNum
        ) {
          prev.endMasa = masaNum;
        } else {
          merged.push({
            kod_subjek: slot.kod_subjek || "N/A",
            nama_subjek:
              slot.nama_subjek ||
              courseNameLookup[slot.kod_subjek] ||
              slot.kod_subjek ||
              "Course Session",
            lecturer: lecturerName,
            seksyen: slot.seksyen || "01",
            hari: hariNum,
            startMasa: masaNum,
            endMasa: masaNum,
            timeStart: TTMS_SLOT_START[masaNum] || "8:00 AM",
            kod_ruang: roomCode
          });
        }
      }
      return merged;
    },

    fetchLiveTimetable() {
      this.isLoadingData = true;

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
            this.timetableEntries = this.mergeSlots(rawSlots.slice(0, 150));
          },
          error: () => {
            this.isLoadingData = false;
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

          const requests = currentCourses.map((course) =>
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

          Promise.all(requests)
            .then((responses) => {
              this.isLoadingData = false;
              let combinedSlots = [];
              responses.forEach((r) => {
                const slots = this.parseJsonSafe(r);
                if (Array.isArray(slots)) combinedSlots = combinedSlots.concat(slots);
              });
              this.timetableEntries = this.mergeSlots(combinedSlots, nameMap);
            })
            .catch(() => {
              this.isLoadingData = false;
            });
        },
        error: () => {
          this.isLoadingData = false;
        }
      });
    }
  }
}).mount("#timetableApp");