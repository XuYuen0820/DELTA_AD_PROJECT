/*
const ClashDetectionView = {
  name: "ClashDetectionView",

  props: {
    sessionId: {
      type: String,
      default: ""
    },
    defaultSesi: {
      type: String,
      default: ""
    },
    defaultSemester: {
      type: [String, Number],
      default: 1
    },
    sessemList: {
      type: Array,
      default: () => []
    },
    defaultFaculty: {
      type: String,
      default: ""
    },
    timetableEntries: {
      type: Array,
      default: () => []
    }
  },

  template: `
    <div class="clash-detection-page">

      <!-- Page Heading -->
      <div class="section-block">
        <h2 class="section-heading">Clash Detection</h2>
        <p class="clash-page-description">
          Monitor timetable conflicts involving venues,
          students and lecturers.
        </p>
      </div>

      <!-- Tabs -->
      <div class="clash-tabs">

        <button
          type="button"
          class="clash-tab"
          :class="{ active: activeTab === 'venue' }"
          @click="activeTab = 'venue'"
        >
          🏫 Venue Clashes
        </button>

        <button
          type="button"
          class="clash-tab"
          :class="{ active: activeTab === 'student' }"
          @click="activeTab = 'student'"
        >
          🎓 Student Clashes
        </button>

        <button
          type="button"
          class="clash-tab"
          :class="{ active: activeTab === 'lecturer' }"
          @click="activeTab = 'lecturer'"
        >
          👨‍🏫 Lecturer Clashes
        </button>

      </div>

      <!-- VENUE CLASHES -->
      <div v-if="activeTab === 'venue'">

        <div class="section-block">
          <h3 class="section-heading">Venue Clash Detection</h3>
          <p class="clash-page-description">
            Identify timetable conflicts where multiple
            courses are assigned to the same venue
            at overlapping times.
          </p>
        </div>

        <div class="clash-summary-grid">

          <div class="clash-summary-card">
            <div class="clash-summary-icon">⚠️</div>
            <div class="clash-summary-number">
              {{ venueClashes.length }}
            </div>
            <div class="clash-summary-label">
              Total Venue Clashes
            </div>
          </div>

          <div class="clash-summary-card">
            <div class="clash-summary-icon">🏫</div>
            <div class="clash-summary-number">
              {{ affectedVenues }}
            </div>
            <div class="clash-summary-label">
              Affected Venues
            </div>
          </div>

        </div>

        <div class="section-block">
          <h3 class="section-heading">Detected Venue Conflicts</h3>

          <div v-if="venueClashes.length === 0"
               class="clash-empty-state">
            <p>No venue clashes detected.</p>
          </div>

          <div v-else class="clash-record-list">

            <div
              v-for="(clash, index) in venueClashes"
              :key="index"
              class="clash-record-card"
            >

              <div class="clash-record-header">
                <strong>🏫 {{ clash.venue }}</strong>
                <span class="clash-record-day">
                  {{ clash.dayName }}
                </span>
              </div>

              <div class="clash-overlap-info">
                <strong>Overlapping Period:</strong>
                {{ clash.overlapStart }} - {{ clash.overlapEnd }}
                <span>
                  ({{ clash.duration }} minutes)
                </span>
              </div>

              <div class="clash-class-details">

                <div class="clash-class-item">
                  <strong>Class 1</strong>
                  <p>{{ clash.classA.courseCode }} -
                    {{ clash.classA.courseName }}</p>
                  <p>Section: {{ clash.classA.section }}</p>
                  <p>Lecturer: {{ clash.classA.lecturer }}</p>
                  <p>Time: {{ clash.classA.startMasa }} -
                    {{ clash.classA.endMasa }}</p>
                </div>

                <div class="clash-class-item">
                  <strong>Class 2</strong>
                  <p>{{ clash.classB.courseCode }} -
                    {{ clash.classB.courseName }}</p>
                  <p>Section: {{ clash.classB.section }}</p>
                  <p>Lecturer: {{ clash.classB.lecturer }}</p>
                  <p>Time: {{ clash.classB.startMasa }} -
                    {{ clash.classB.endMasa }}</p>
                </div>

              </div>

            </div>

          </div>
        </div>

      </div>

      
        <!-- STUDENT CLASHES -->
        <div v-if="activeTab === 'student'">

        <div class="section-block">
            <h3 class="section-heading">Student Clash Detection</h3>
            <p class="clash-page-description">
            Identify students who are registered for
            two or more classes scheduled at overlapping times.
            </p>
        </div>

        <div class="clash-summary-grid">

            <div class="clash-summary-card">
            <div class="clash-summary-icon">⚠️</div>
            <div class="clash-summary-number">
                {{ studentClashes.length }}
            </div>
            <div class="clash-summary-label">
                Total Student Clashes
            </div>
            </div>

            <div class="clash-summary-card">
            <div class="clash-summary-icon">🎓</div>
            <div class="clash-summary-number">
                {{ affectedStudents }}
            </div>
            <div class="clash-summary-label">
                Affected Students
            </div>
            </div>

        </div>

        <div class="section-block">

            <h3 class="section-heading">Detected Student Conflicts</h3>

            <div v-if="studentLoading" class="clash-empty-state">
            <p>Retrieving student registration data from TTMS...</p>
            </div>

            <div v-else-if="!timetableEntries.length"
                class="clash-empty-state">
            <p>Waiting for timetable records.</p>
            </div>

            <div v-else>

            <div v-if="studentFetchErrors > 0"
                class="clash-empty-state">
                <p>
                Some student registration requests failed.
                The results may be incomplete.
                </p>
            </div>

            <div v-if="studentClashes.length === 0"
                class="clash-empty-state">

                <p v-if="studentFetchErrors > 0">
                Unable to confirm all student clashes because
                some registration data could not be retrieved.
                </p>

                <p v-else>
                No student clashes detected.
                </p>

            </div>

            <div v-else class="clash-record-list">

                <div
                v-for="(clash, index) in studentClashes"
                :key="index"
                class="clash-record-card"
                >

                <div class="clash-record-header">
                    <strong>🎓 {{ clash.studentName }}</strong>
                    <span class="clash-record-day">
                    {{ clash.dayName }}
                    </span>
                </div>

                <p class="clash-student-id">
                    Student ID: {{ clash.studentId }}
                </p>

                <div class="clash-overlap-info">
                    <strong>Overlapping Period:</strong>
                    {{ clash.overlapStart }} - {{ clash.overlapEnd }}
                    ({{ clash.duration }} minutes)
                </div>

                <div class="clash-class-details">

                    <div class="clash-class-item">
                    <strong>Class 1</strong>
                    <p>{{ clash.classA.courseCode }} -
                        {{ clash.classA.courseName }}</p>
                    <p>Section: {{ clash.classA.section }}</p>
                    <p>Venue: {{ clash.classA.venue }}</p>
                    <p>Time: {{ clash.classA.startMasa }} -
                        {{ clash.classA.endMasa }}</p>
                    </div>

                    <div class="clash-class-item">
                    <strong>Class 2</strong>
                    <p>{{ clash.classB.courseCode }} -
                        {{ clash.classB.courseName }}</p>
                    <p>Section: {{ clash.classB.section }}</p>
                    <p>Venue: {{ clash.classB.venue }}</p>
                    <p>Time: {{ clash.classB.startMasa }} -
                        {{ clash.classB.endMasa }}</p>
                    </div>

                </div>

                </div>

            </div>

            </div>

        </div>

        </div>


      <!-- LECTURER CLASHES -->
      <div v-if="activeTab === 'lecturer'">

        <div class="section-block">
          <h3 class="section-heading">Lecturer Clash Detection</h3>
          <p class="clash-page-description">
            Identify lecturers assigned to teach
            multiple classes at overlapping times.
          </p>
        </div>

        <div class="clash-summary-grid">
          <div class="clash-summary-card">
            <div class="clash-summary-icon">⚠️</div>
            <div class="clash-summary-number">—</div>
            <div class="clash-summary-label">
              Total Lecturer Clashes
            </div>
          </div>

          <div class="clash-summary-card">
            <div class="clash-summary-icon">👨‍🏫</div>
            <div class="clash-summary-number">—</div>
            <div class="clash-summary-label">
              Affected Lecturers
            </div>
          </div>
        </div>

        <div class="section-block">
          <h3 class="section-heading">Detected Lecturer Conflicts</h3>
          <div class="clash-empty-state">
            <p>Lecturer timetable data is not connected yet.</p>
          </div>
        </div>

      </div>

    </div>
  `,

    data() {
        return {
            activeTab: "venue",

            // Student clash detection
            studentClashes: [],
            studentLoading: false,
            studentFetchErrors: 0,
            studentFetchVersion: 0
        };
    },

  computed: {

    // Identify timetable entries that clash in the same venue
    venueClashes() {
      const entries = this.timetableEntries || [];
      const clashes = [];

      const toMinutes = (time) => {
        if (!time) return null;

        const parts = String(time).trim().split(":");

        if (parts.length < 2) return null;

        const hours = Number(parts[0]);
        const minutes = Number(parts[1]);

        if (
          !Number.isFinite(hours) ||
          !Number.isFinite(minutes)
        ) {
          return null;
        }

        return hours * 60 + minutes;
      };

      const formatTime = (minutes) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        return (
          String(hours).padStart(2, "0") +
          ":" +
          String(mins).padStart(2, "0")
        );
      };

      for (let i = 0; i < entries.length; i++) {

        for (let j = i + 1; j < entries.length; j++) {

          const a = entries[i];
          const b = entries[j];

          const venueA = String(a.kod_ruang || "").trim();
          const venueB = String(b.kod_ruang || "").trim();

          const courseA = String(a.kod_subjek || "")
            .trim().toUpperCase();

          const courseB = String(b.kod_subjek || "")
            .trim().toUpperCase();

          const dayA = String(a.hari ?? "").trim();
          const dayB = String(b.hari ?? "").trim();

          // Ignore missing venues and TBA venues
          if (
            !venueA ||
            venueA.toUpperCase() === "TBA" ||
            venueA !== venueB
          ) {
            continue;
          }

          // Different days cannot clash
          if (dayA !== dayB) {
            continue;
          }

          // Different courses are required for a venue clash
          // Different sections of the same course are ignored
          if (!courseA || courseA === courseB) {
            continue;
          }

          const startA = toMinutes(a.startMasa);
          const endA = toMinutes(a.endMasa);
          const startB = toMinutes(b.startMasa);
          const endB = toMinutes(b.endMasa);

          if (
            startA === null ||
            endA === null ||
            startB === null ||
            endB === null
          ) {
            continue;
          }

          // Calculate the overlapping period
          const overlapStart = Math.max(startA, startB);
          const overlapEnd = Math.min(endA, endB);

          // Adjacent classes are not considered clashes
          if (overlapStart >= overlapEnd) {
            continue;
          }

          const duration = overlapEnd - overlapStart;

          clashes.push({
            venue: venueA,
            dayName: a.dayName || b.dayName || `Day ${dayA}`,

            overlapStart: formatTime(overlapStart),
            overlapEnd: formatTime(overlapEnd),
            duration: duration,

            classA: {
              courseCode: a.kod_subjek || "N/A",
              courseName: a.nama_subjek || "N/A",
              section: a.seksyen || "N/A",
              lecturer: a.nama_pensyarah || "N/A",
              startMasa: a.startMasa,
              endMasa: a.endMasa
            },

            classB: {
              courseCode: b.kod_subjek || "N/A",
              courseName: b.nama_subjek || "N/A",
              section: b.seksyen || "N/A",
              lecturer: b.nama_pensyarah || "N/A",
              startMasa: b.startMasa,
              endMasa: b.endMasa
            }
          });

        }
      }

      return clashes;
    },

    // Count unique affected venues
    affectedVenues() {
      return new Set(
        this.venueClashes.map(clash => clash.venue)
      ).size;
    },

    affectedStudents() {
        return new Set(
            this.studentClashes.map(clash => clash.studentId)
        ).size;
    }

  },


    mounted() {
    this.fetchStudentClashes();
    },

    watch: {
    timetableEntries: {
        handler() {
        this.fetchStudentClashes();
        },
        deep: true
    },

    sessionId() {
        this.fetchStudentClashes();
    },

    defaultSesi() {
        this.fetchStudentClashes();
    },

    defaultSemester() {
        this.fetchStudentClashes();
    }
    },

    methods: {

    // Convert HH:MM into minutes
    timeToMinutes(time) {
        if (!time) return null;

        const parts = String(time).trim().split(":");

        if (parts.length < 2) return null;

        const hours = Number(parts[0]);
        const minutes = Number(parts[1]);

        if (
        !Number.isFinite(hours) ||
        !Number.isFinite(minutes)
        ) {
        return null;
        }

        return hours * 60 + minutes;
    },

    // Convert minutes back into HH:MM
    formatClashTime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        return (
        String(hours).padStart(2, "0") +
        ":" +
        String(mins).padStart(2, "0")
        );
    },

    // Retrieve students and detect their timetable clashes
    async fetchStudentClashes() {

        const requestVersion = ++this.studentFetchVersion;

        this.studentClashes = [];
        this.studentFetchErrors = 0;

        if (
        !Array.isArray(this.timetableEntries) ||
        this.timetableEntries.length === 0
        ) {
        this.studentLoading = false;
        return;
        }

        if (!this.sessionId) {
        console.error("TTMS session ID is unavailable.");
        this.studentLoading = false;
        this.studentFetchErrors = 1;
        return;
        }

        this.studentLoading = true;

        // Step 1: Get unique course and section combinations
        const sectionMap = new Map();

        this.timetableEntries.forEach(entry => {

        const courseCode = String(entry.kod_subjek || "")
            .trim()
            .toUpperCase();

        const section = String(entry.seksyen ?? "").trim();

        if (!courseCode || !section) return;

        const key = `${courseCode}::${section}`;

        if (!sectionMap.has(key)) {
            sectionMap.set(key, {
            courseCode,
            section,
            entries: []
            });
        }

        sectionMap.get(key).entries.push(entry);

        });

        // Step 2: Group students by matric number
        const studentsMap = new Map();

        // Step 3: Query TTMS for course sections in batches
        const sectionList = Array.from(sectionMap.entries());
        const batchSize = 10;

        for (let i = 0; i < sectionList.length; i += batchSize) {

            if (requestVersion !== this.studentFetchVersion) {
                return;
            }

            const batch = sectionList.slice(i, i + batchSize);

            const batchResults = await Promise.all(
                batch.map(async ([key, sectionData]) => {

                    // Create a unique cache key for this course section
                    const cacheKey = [
                        "studentClashCache",
                        this.defaultSesi,
                        this.defaultSemester,
                        sectionData.courseCode,
                        sectionData.section
                    ].join("_");

                    // Check whether valid cached data exists
                    try {

                        const cachedData = sessionStorage.getItem(cacheKey);

                        if (cachedData) {

                            const cached = JSON.parse(cachedData);

                            const cacheAge = Date.now() - cached.timestamp;

                            // Reuse cache if it is less than 10 minutes old
                            if (
                                cacheAge < 10 * 60 * 1000 &&
                                Array.isArray(cached.students)
                            ) {

                                console.log(
                                    "Using cached students:",
                                    sectionData.courseCode,
                                    sectionData.section
                                );

                                return {
                                    key,
                                    students: cached.students
                                };

                            }

                            // Remove expired or invalid cache
                            sessionStorage.removeItem(cacheKey);

                        }

                    } catch (error) {
                        console.warn("Unable to read student cache:", error);
                    }

                    console.log(
                        "Requesting students from TTMS:",
                        sectionData.courseCode,
                        "Section:",
                        sectionData.section
                    );

                    try {

                        const students = await new Promise((resolve, reject) => {

                            $.ajax({
                                type: "GET",
                                url: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi",

                                data: $.param({
                                    entity: "subjek_pelajar",
                                    session_id: this.sessionId,
                                    sesi: this.defaultSesi,
                                    semester: this.defaultSemester,
                                    kod_subjek: sectionData.courseCode,
                                    seksyen: sectionData.section
                                }),

                                timeout: 20000,

                                success: (res) => {

                                    try {

                                        const parsed = typeof res === "string"
                                            ? (res.trim() ? JSON.parse(res) : [])
                                            : res;

                                        if (!Array.isArray(parsed)) {
                                            reject(new Error("Unexpected TTMS response."));
                                            return;
                                        }

                                        console.log(
                                            "Students retrieved:",
                                            sectionData.courseCode,
                                            sectionData.section,
                                            parsed.length
                                        );

                                        // Save successful response to sessionStorage
                                        try {

                                            sessionStorage.setItem(
                                                cacheKey,
                                                JSON.stringify({
                                                    timestamp: Date.now(),
                                                    students: parsed
                                                })
                                            );

                                        } catch (error) {
                                            console.warn("Unable to save student cache:", error);
                                        }

                                    resolve(parsed);

                                    } catch (error) {
                                        reject(error);
                                    }

                                },

                                error: (xhr, status, error) => {
                                    reject(new Error(error || status));
                                }

                            });

                        });

                        return { key, students };

                    } catch (error) {

                        console.error(
                            "Failed to retrieve students for:",
                            sectionData.courseCode,
                            sectionData.section,
                            error
                        );

                        return { key, students: null };

                    }

                })
            );

            if (requestVersion !== this.studentFetchVersion) {
                return;
            }

            // Process the results from this batch
            batchResults.forEach(result => {

                if (result.students === null) {
                    this.studentFetchErrors++;
                    return;
                }

                result.students.forEach(student => {

                    const studentId = String(
                        student.no_matrik || ""
                    ).trim();

                    if (!studentId) return;

                    if (!studentsMap.has(studentId)) {

                        studentsMap.set(studentId, {
                            studentId,
                            studentName: student.nama || "Unknown Student",
                            enrolledSections: new Set()
                        });

                    }

                    const studentData = studentsMap.get(studentId);

                    if (
                        studentData.studentName === "Unknown Student" &&
                        student.nama
                    ) {
                        studentData.studentName = student.nama;
                    }

                    studentData.enrolledSections.add(result.key);

                });

            });

        }

        // Step 4: Compare each student's registered classes
        const detectedClashes = [];

        studentsMap.forEach(student => {

        const studentEntries = [];
        const seenEntries = new Set();

        student.enrolledSections.forEach(sectionKey => {

            const sectionData = sectionMap.get(sectionKey);

            if (!sectionData) return;

            sectionData.entries.forEach(entry => {

            const entryKey = [
                entry.kod_subjek,
                entry.seksyen,
                entry.hari,
                entry.startMasa,
                entry.endMasa
            ].join("|");

            if (!seenEntries.has(entryKey)) {
                seenEntries.add(entryKey);
                studentEntries.push(entry);
            }

            });

        });

        // Compare the student's timetable entries
        for (let i = 0; i < studentEntries.length; i++) {

            for (let j = i + 1; j < studentEntries.length; j++) {

            const a = studentEntries[i];
            const b = studentEntries[j];

            const courseA = String(a.kod_subjek || "")
                .trim().toUpperCase();

            const courseB = String(b.kod_subjek || "")
                .trim().toUpperCase();

            // Ignore the same course
            if (!courseA || courseA === courseB) {
                continue;
            }

            // Both classes must be on the same day
            if (String(a.hari) !== String(b.hari)) {
                continue;
            }

            const startA = this.timeToMinutes(a.startMasa);
            const endA = this.timeToMinutes(a.endMasa);

            const startB = this.timeToMinutes(b.startMasa);
            const endB = this.timeToMinutes(b.endMasa);

            if (
                startA === null ||
                endA === null ||
                startB === null ||
                endB === null
            ) {
                continue;
            }

            const overlapStart = Math.max(startA, startB);
            const overlapEnd = Math.min(endA, endB);

            // Adjacent classes are not clashes
            if (overlapStart >= overlapEnd) {
                continue;
            }

            detectedClashes.push({

                studentId: student.studentId,
                studentName: student.studentName,

                dayName:
                a.dayName ||
                b.dayName ||
                `Day ${a.hari}`,

                overlapStart: this.formatClashTime(overlapStart),
                overlapEnd: this.formatClashTime(overlapEnd),

                duration: overlapEnd - overlapStart,

                classA: {
                courseCode: a.kod_subjek,
                courseName: a.nama_subjek || "N/A",
                section: a.seksyen || "N/A",
                venue: a.kod_ruang || "N/A",
                startMasa: a.startMasa,
                endMasa: a.endMasa
                },

                classB: {
                courseCode: b.kod_subjek,
                courseName: b.nama_subjek || "N/A",
                section: b.seksyen || "N/A",
                venue: b.kod_ruang || "N/A",
                startMasa: b.startMasa,
                endMasa: b.endMasa
                }

            });

            }

        }

        });

        if (requestVersion !== this.studentFetchVersion) {
        return;
        }

        // Step 5: Save results
        this.studentClashes = detectedClashes;
        this.studentLoading = false;

        console.log(
        "Student clash detection completed:",
        detectedClashes.length,
        "clashes found."
        );

    }

    }

};

export { ClashDetectionView };
*/