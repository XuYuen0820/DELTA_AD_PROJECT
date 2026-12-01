const TTMS_CGI_URL = "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi";

// TTMS Slot mapping
const TTMS_SLOT_START = {
  1:"7:00 AM",2:"8:00 AM",3:"9:00 AM",4:"10:00 AM",5:"11:00 AM",6:"12:00 PM",
  7:"1:00 PM",8:"2:00 PM",9:"3:00 PM",10:"4:00 PM",11:"5:00 PM",12:"6:00 PM"
};
const TTMS_SLOT_END = {
  1:"7:50 AM",2:"8:50 AM",3:"9:50 AM",4:"10:50 AM",5:"11:50 AM",6:"12:50 PM",
  7:"1:50 PM",8:"2:50 PM",9:"3:50 PM",10:"4:50 PM",11:"5:50 PM",12:"6:50 PM"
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
      
      weekdays: [
        { id: 1, label: "Sun" },
        { id: 2, label: "Mon" },
        { id: 3, label: "Tue" },
        { id: 4, label: "Wed" },
        { id: 5, label: "Thu" }
      ],
      selectedDay: 2, // Defaults to Monday
      timetableEntries: []
    };
  },

  computed: {
    filteredClasses() {
      return this.timetableEntries
        .filter(slot => slot.hari === this.selectedDay)
        .sort((a, b) => a.startMasa - b.startMasa);
    }
  },

  mounted() {
    // 1. Get Session Data
    const rawSession = sessionStorage.getItem("ttms_session");
    if (rawSession) {
      const session = JSON.parse(rawSession);
      this.userName = session.full_name || session.userId || "User";
      this.userId = session.userId || "";
      this.userRole = session.userRole || "Student";
    }

    // Auto-select today's day
    const today = new Date().getDay() + 1; 
    if (today >= 1 && today <= 5) {
      this.selectedDay = today;
    }

    // 2. Fetch Live Data
    this.fetchLiveTimetable();
  },

  methods: {
    goBack() {
      if (this.userRole === "Lecturer") {
        window.location.href = "lecturer/lecturer_dashboard.html";
      } else {
        window.location.href = "student/student_dashboard.html";
      }
    },

    parseJsonSafe(res) {
      if (typeof res === "string") {
        try { return JSON.parse(res); } catch (e) { return []; }
      }
      return res || [];
    },

    // This merges consecutive 1-hour slots into a single class block
    mergeSlots(rawSlots, courseNameLookup = {}) {
      if (!Array.isArray(rawSlots) || rawSlots.length === 0) return [];

      // Sort by day, then course, then time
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

        const roomCode = slot.ruang && slot.ruang.kod_ruang ? slot.ruang.kod_ruang : slot.kod_ruang || "TBA";
        const lecturerName = slot.nama_pensyarah || "";

        const prev = merged[merged.length - 1];
        
        // If the previous class is the same subject, same room, same day, and back-to-back time
        if (
          prev && 
          prev.kod_subjek === slot.kod_subjek && 
          prev.seksyen === (slot.seksyen || "01") &&
          prev.hari === hariNum && 
          prev.endMasa + 1 === masaNum
        ) {
          // Extend the previous class
          prev.endMasa = masaNum;
          prev.timeEnd = TTMS_SLOT_END[masaNum] || "9:50 AM";
        } else {
          // Create a new class block
          merged.push({
            kod_subjek: slot.kod_subjek || "N/A",
            nama_subjek: slot.nama_subjek || courseNameLookup[slot.kod_subjek] || slot.kod_subjek || "Course Session",
            lecturer: lecturerName,
            seksyen: slot.seksyen || "01",
            hari: hariNum,
            startMasa: masaNum,
            endMasa: masaNum,
            timeStart: TTMS_SLOT_START[masaNum] || "8:00 AM",
            timeEnd: TTMS_SLOT_END[masaNum] || "8:50 AM",
            kod_ruang: roomCode
          });
        }
      }
      return merged;
    },

    fetchLiveTimetable() {
      this.isLoadingData = true;
      
      // Step 1: Get the student/lecturer's enrolled courses
      const enrollmentParams = this.userRole === "Lecturer"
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

          // Find the most recent semester they are enrolled in
          const latestSesi = enrolled[0].sesi || this.sesi;
          const latestSem = enrolled[0].semester || this.semester;
          
          // Filter courses for the current semester
          const currentCourses = enrolled.filter(
            (c) => c.sesi === latestSesi && String(c.semester) === String(latestSem)
          );

          // Create a map of Course Code -> Course Name for easy lookup
          const nameMap = {};
          currentCourses.forEach((c) => { nameMap[c.kod_subjek] = c.nama_subjek; });

          // Step 2: Fetch the actual timetable for each course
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

          // Step 3: Combine all the responses
          Promise.all(requests)
            .then((responses) => {
              this.isLoadingData = false;
              let combinedSlots = [];
              
              responses.forEach((r) => {
                const slots = this.parseJsonSafe(r);
                if (Array.isArray(slots)) combinedSlots = combinedSlots.concat(slots);
              });

              // Merge and format the slots
              this.timetableEntries = this.mergeSlots(combinedSlots, nameMap);
            })
            .catch(() => {
              this.isLoadingData = false;
            });
        },
        error: () => {
          this.isLoadingData = false;
          alert("Error connecting to TTMS server. Make sure you are using Chrome with --disable-web-security.");
        }
      });
    }
  }
}).mount("#timetableApp");