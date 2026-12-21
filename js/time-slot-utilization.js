// time-slot-utilization.js — Vue 3 Component for UC013 View Time-Slot Utilization (uses Google Charts)
import {
  DAY_NAMES,
  TIME_SLOTS,
  SUBJECT_COLORS,
  getSesiSemesters,
  getSessionOptions,
  getSemesterOptions,
  analyzeTimeSlotUtilization,
  computeDaySummary
} from "./resource-utilization-service.js";

const WEEKDAY_TABS = [
  { hari: 2, shortLabel: "Mon" },
  { hari: 3, shortLabel: "Tue" },
  { hari: 4, shortLabel: "Wed" },
  { hari: 5, shortLabel: "Thu" },
  { hari: 6, shortLabel: "Fri" }
];

const FULL_WEEK_TABS = [
  ...WEEKDAY_TABS,
  { hari: 7, shortLabel: "Sat" },
  { hari: 1, shortLabel: "Sun" }
];

const TIMETABLE_DAYS = [
  { hari: 1, shortLabel: "SUN" },
  { hari: 2, shortLabel: "MON" },
  { hari: 3, shortLabel: "TUE" },
  { hari: 4, shortLabel: "WED" },
  { hari: 5, shortLabel: "THU" },
  { hari: 6, shortLabel: "FRI" },
  { hari: 7, shortLabel: "SAT" }
];

// Google Charts loader (safe even if teammates also use Google Charts)
let chartsReady = null;
function loadGoogleCharts() {
  if (window.google && window.google.visualization && window.google.visualization.BarChart) {
    return Promise.resolve(window.google.visualization);
  }
  if (!chartsReady) {
    chartsReady = new Promise((resolve, reject) => {
      if (!window.google || !window.google.charts) return reject(new Error("Google Charts unavailable"));
      window.google.charts.load("current", { packages: ["corechart"] });
      window.google.charts.setOnLoadCallback(() =>
        window.google.visualization && window.google.visualization.BarChart
          ? resolve(window.google.visualization)
          : reject(new Error("Google BarChart failed"))
      );
    });
  }
  return chartsReady;
}

export default {
  name: "TimeSlotUtilizationView",
  props: ["defaultSesi", "defaultSemester", "sessemList", "defaultFaculty"],
  emits: ["back-to-dashboard"],

  data() {
    return {
      localSessemList: [],
      selectedSesi: this.defaultSesi || "2026/2027",
      selectedSemester: String(this.defaultSemester || "1"),
      selectedFaculty: this.defaultFaculty || "FSKSM",
      selectedHari: 2,

      timeSlotByDay: {},
      timeSlotData: [],
      roomsList: [],
      schedulesByRoom: {},
      totalSchedules: 0,
      summaryMetrics: {},

      allTimeSlots: TIME_SLOTS,
      timetableDays: TIMETABLE_DAYS,
      selectedSlotMasa: null,
      roomStatusFilter: "ALL",
      selectedRoom: null,
      selectedCellInfo: null,
      weekOffset: 0,

      viewState: "loading", // 'loading' | 'ready' | 'empty' | 'error'
      loadingProgress: "",
      errorMessage: "",
      noDataReason: "",
      chartWarning: "",
      requestToken: 0,
      _resizeHandler: null
    };
  },

  computed: {
    effectiveSessemList() {
      if (this.sessemList && this.sessemList.length) return this.sessemList;
      if (this.localSessemList.length) return this.localSessemList;
      return [{ sesi: this.selectedSesi, semester: this.selectedSemester }];
    },

    sessionOptions() {
      return getSessionOptions(this.effectiveSessemList, this.selectedSesi);
    },

    semesterOptions() {
      return getSemesterOptions(this.effectiveSessemList, this.selectedSesi);
    },

    hasWeekendSchedules() {
      const sat = this.timeSlotByDay[7] || [];
      const sun = this.timeSlotByDay[1] || [];
      return sat.some((s) => s.activeClasses > 0) || sun.some((s) => s.activeClasses > 0);
    },

    visibleDayTabs() {
      return this.hasWeekendSchedules ? FULL_WEEK_TABS : WEEKDAY_TABS;
    },

    selectedDayName() {
      return DAY_NAMES[this.selectedHari] || "Monday";
    },

    selectedSlotLabel() {
      const slot = TIME_SLOTS.find((s) => s.masa === this.selectedSlotMasa);
      return slot ? slot.range12 : "";
    },

    // Rooms list for the tapped time slot in Detailed Breakdown
    slotRooms() {
      if (!this.selectedSlotMasa) return [];
      const result = [];
      for (const room of this.roomsList) {
        const list = this.schedulesByRoom[room.kod_ruang] || [];
        const busy = list.some((s) => s.hari === this.selectedHari && s.masa === this.selectedSlotMasa);
        const isAvailable = !busy;
        if (this.roomStatusFilter === "AVAILABLE" && !isAvailable) continue;
        if (this.roomStatusFilter === "OCCUPIED" && isAvailable) continue;

        result.push({
          ...room,
          shortName: String(room.nama_ruang_singkatan || room.nama_singkatan || "").trim(),
          isAvailable
        });
      }
      return result;
    },

    slotCounts() {
      if (!this.selectedSlotMasa) return { total: 0, available: 0, occupied: 0 };
      let available = 0;
      let occupied = 0;
      for (const room of this.roomsList) {
        const list = this.schedulesByRoom[room.kod_ruang] || [];
        const busy = list.some((s) => s.hari === this.selectedHari && s.masa === this.selectedSlotMasa);
        if (busy) occupied++;
        else available++;
      }
      return { total: this.roomsList.length, available, occupied };
    },

    // Color map & grid for Room Weekly Timetable
    selectedRoomColorMap() {
      const map = {};
      if (!this.selectedRoom) return map;
      const scheds = this.schedulesByRoom[this.selectedRoom.kod_ruang] || [];
      let idx = 0;
      for (const s of scheds) {
        if (!map[s.codeLabel]) {
          map[s.codeLabel] = SUBJECT_COLORS[idx % SUBJECT_COLORS.length];
          idx++;
        }
      }
      return map;
    },

    selectedRoomGrid() {
      const grid = {};
      if (!this.selectedRoom) return grid;
      const scheds = this.schedulesByRoom[this.selectedRoom.kod_ruang] || [];
      const dates = this.weekIsoDates;
      for (const s of scheds) {
        const cellDate = dates[s.hari];
        if (cellDate) {
          if (s.tarikh_mula && cellDate < s.tarikh_mula) continue;
          if (s.tarikh_tamat && cellDate > s.tarikh_tamat) continue;
        }
        const key = s.hari + "-" + s.masa;
        if (!grid[key]) grid[key] = s;
      }
      return grid;
    },

    weekIsoDates() {
      const now = new Date();
      const sunday = new Date(now);
      sunday.setDate(now.getDate() - now.getDay() + this.weekOffset * 7);
      const map = {};
      for (let i = 0; i < 7; i++) {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        map[i + 1] =
          d.getFullYear() + "-" +
          String(d.getMonth() + 1).padStart(2, "0") + "-" +
          String(d.getDate()).padStart(2, "0");
      }
      return map;
    },

    weekDates() {
      const map = {};
      for (let h = 1; h <= 7; h++) {
        const [y, m, d] = this.weekIsoDates[h].split("-");
        map[h] = d + "/" + m + "/" + y.slice(-2);
      }
      return map;
    }
  },

  mounted() {
    this._resizeHandler = () => {
      if (this.viewState === "ready" && !this.selectedRoom) this.renderChart();
    };
    window.addEventListener("resize", this._resizeHandler);

    if (this.sessemList && this.sessemList.length) {
      this.loadTimeSlotData(false);
    } else {
      getSesiSemesters()
        .then((list) => { this.localSessemList = list.slice(0, 15); })
        .catch(() => {})
        .finally(() => this.loadTimeSlotData(false));
    }
  },

  beforeUnmount() {
    if (this._resizeHandler) window.removeEventListener("resize", this._resizeHandler);
  },

  methods: {
    onSessionChange() {
      if (!this.semesterOptions.includes(String(this.selectedSemester))) {
        this.selectedSemester = this.semesterOptions[0];
      }
      this.loadTimeSlotData(false);
    },

    selectDay(hari) {
      this.selectedHari = hari;
      if (this.viewState !== "loading" && this.viewState !== "error") {
        this.applySelectedDay();
      }
    },

    loadTimeSlotData(forceRefresh) {
      const token = ++this.requestToken;
      this.viewState = "loading";
      this.loadingProgress = "";
      this.selectedRoom = null;
      this.selectedCellInfo = null;
      this.selectedSlotMasa = null;

      const onProgress = (done, total) => {
        if (token === this.requestToken && total > 0) {
          this.loadingProgress = ` (${done} / ${total} rooms)`;
        }
      };

      analyzeTimeSlotUtilization(this.selectedSesi, this.selectedSemester, this.selectedFaculty, forceRefresh, onProgress)
        .then((res) => {
          if (token !== this.requestToken) return;
          this.timeSlotByDay = res.timeSlotByDay;
          this.roomsList = res.rooms || [];
          this.schedulesByRoom = res.schedulesByRoom || {};
          this.totalSchedules = res.totalSchedules;

          if (!res.totalRooms || res.totalSchedules === 0) {
            this.viewState = "empty";
            this.noDataReason = `No scheduled classes were found for Session ${this.selectedSesi}, Semester ${this.selectedSemester}. Try changing the filters.`;
            return;
          }
          if (!this.visibleDayTabs.some((t) => t.hari === this.selectedHari)) {
            this.selectedHari = 2;
          }
          this.applySelectedDay();
        })
        .catch(() => {
          if (token !== this.requestToken) return;
          this.viewState = "error";
          this.errorMessage = "The connection failed or timed out. Scheduled data could not be loaded.";
        });
    },

    applySelectedDay() {
      const daySlots = this.timeSlotByDay[this.selectedHari] || [];
      if (!daySlots.some((s) => s.activeClasses > 0)) {
        this.timeSlotData = [];
        this.viewState = "empty";
        this.noDataReason = `No scheduled classes were found for ${this.selectedDayName} (Session ${this.selectedSesi}, Semester ${this.selectedSemester}). Try changing the filters.`;
        return;
      }

      this.timeSlotData = daySlots;
      this.summaryMetrics = computeDaySummary(daySlots);
      this.viewState = "ready";
      this.$nextTick(() => this.renderChart());
    },

    renderChart() {
      if (this.selectedRoom) return;
      const el = this.$refs.timeSlotChart;
      if (!el || !this.timeSlotData.length) return;
      this.chartWarning = "";

      loadGoogleCharts()
        .then((vis) => {
          const table = new vis.DataTable();
          table.addColumn("string", "Time Slot");
          table.addColumn("number", "Occupancy (%)");
          table.addColumn({ type: "string", role: "style" });
          table.addColumn({ type: "string", role: "annotation" });
          table.addColumn({ type: "string", role: "tooltip" });

          for (const slot of this.timeSlotData) {
            const color = slot.occupancyRate >= 80 ? "#b94711" : slot.occupancyRate >= 30 ? "#158055" : "#4f75d8";
            table.addRow([
              slot.startTime,
              slot.occupancyRate,
              "color: " + color + "; stroke-width: 0;",
              slot.occupancyRate + "%",
              `${slot.timeRange}: ${slot.activeClasses} / ${slot.totalRooms} rooms (${slot.occupancyRate}%)`
            ]);
          }

          new vis.BarChart(el).draw(table, {
            height: Math.max(280, this.timeSlotData.length * 24 + 18),
            backgroundColor: "transparent",
            legend: { position: "none" },
            chartArea: { left: 48, top: 6, right: 44, bottom: 6, width: "70%", height: "96%" },
            bar: { groupWidth: "66%" },
            hAxis: { minValue: 0, maxValue: 100, textPosition: "none", gridlines: { color: "transparent" }, baselineColor: "#e2e8f0" },
            vAxis: { textStyle: { color: "#64748b", fontSize: 11 } },
            annotations: { alwaysOutside: true, stem: { color: "transparent", length: 5 }, textStyle: { color: "#0f172a", fontSize: 11, bold: true } }
          });
        })
        .catch(() => {
          this.chartWarning = "Google Charts could not load. Breakdown table is still available below.";
        });
    },

    inspectSlotRooms(hari, masa) {
      this.selectedHari = hari;
      this.selectedSlotMasa = masa;
      this.roomStatusFilter = "ALL";
      this.$nextTick(() => {
        if (this.$refs.slotRoomsAnchor) {
          this.$refs.slotRoomsAnchor.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    },

    openRoomTimetable(room) {
      this.selectedRoom = room;
      this.selectedCellInfo = null;
      this.weekOffset = 0;
      this.$nextTick(() => {
        const container = this.$el && this.$el.closest ? this.$el.closest(".dashboard-content") : null;
        if (container) container.scrollTop = 0;
      });
    },

    closeRoomTimetable() {
      this.selectedRoom = null;
      this.selectedCellInfo = null;
      this.$nextTick(() => {
        this.renderChart();
        const container = this.$el && this.$el.closest ? this.$el.closest(".dashboard-content") : null;
        if (container) container.scrollTop = 0;
      });
    },

    getCellStyle(entry) {
      if (!entry) return {};
      const c = this.selectedRoomColorMap[entry.codeLabel] || SUBJECT_COLORS[0];
      return { backgroundColor: c.bg, color: c.text };
    },

    inspectCell(entry, slot) {
      if (!entry) return;
      this.selectedCellInfo = { ...entry, dayName: DAY_NAMES[entry.hari] || "", timeRange: slot.range12 };
    },

    resetFilters() {
      const targetSesi = this.defaultSesi || this.effectiveSessemList[0].sesi;
      const targetSem = String(this.defaultSemester || this.effectiveSessemList[0].semester);
      const changed = this.selectedSesi !== targetSesi || String(this.selectedSemester) !== targetSem;

      this.selectedSesi = targetSesi;
      this.selectedSemester = targetSem;
      this.selectedHari = 2;
      this.selectedSlotMasa = null;

      if (changed || !this.totalSchedules) this.loadTimeSlotData(false);
      else this.applySelectedDay();
    }
  },

  template: `
<section class="ru-view">
  <h2 class="ru-page-title">Time-Slot Utilization</h2>

  <div class="ru-filter-grid">
    <label class="ru-select-wrap">
      <span class="ru-select-prefix">Session:</span>
      <select v-model="selectedSesi" v-on:change="onSessionChange" class="ru-select">
        <option v-for="s in sessionOptions" v-bind:key="s" v-bind:value="s">{{ s }}</option>
      </select>
    </label>

    <label class="ru-select-wrap">
      <span class="ru-select-prefix">Semester:</span>
      <select v-model="selectedSemester" v-on:change="loadTimeSlotData(false)" class="ru-select">
        <option v-for="sem in semesterOptions" v-bind:key="sem" v-bind:value="sem">{{ sem }}</option>
      </select>
    </label>
  </div>

  <div class="ru-day-tabs" v-bind:class="{ 'ru-day-tabs-7': visibleDayTabs.length === 7 }">
    <button
      type="button"
      v-for="tab in visibleDayTabs"
      v-bind:key="tab.hari"
      class="ru-day-btn"
      v-bind:class="{ active: selectedHari === tab.hari }"
      v-on:click="selectDay(tab.hari)"
    >
      {{ tab.shortLabel }}
    </button>
  </div>

  <!-- Loading State -->
  <div v-if="viewState === 'loading'" class="ru-loading-wrap">
    <div class="ru-loading-banner">Loading data from TTMS...{{ loadingProgress }}</div>
    <div class="ru-skeleton-card ru-skeleton-chart-card">
      <div class="ru-skel-line ru-skel-med"></div>
      <div v-for="n in 10" v-bind:key="'sk-slot-' + n" class="ru-skel-line ru-skel-bar"></div>
    </div>
    <div class="ru-skeleton-card">
      <div class="ru-skel-line ru-skel-short"></div>
      <div class="ru-skel-line ru-skel-title"></div>
    </div>
  </div>

  <!-- Error State -->
  <div v-else-if="viewState === 'error'" class="ru-state-card">
    <div class="ru-state-icon ru-icon-warn">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
        <line x1="12" y1="9" x2="12" y2="13"></line>
        <line x1="12" y1="17" x2="12.01" y2="17"></line>
      </svg>
    </div>
    <h3 class="ru-state-title">Unable to load data from TTMS</h3>
    <p class="ru-state-desc">{{ errorMessage }}</p>
    <div class="ru-state-actions">
      <button type="button" class="ru-btn-primary" v-on:click="loadTimeSlotData(true)">Retry</button>
      <button type="button" class="ru-btn-secondary" v-on:click="$emit('back-to-dashboard')">Back to dashboard</button>
    </div>
  </div>

  <!-- No Data Available State -->
  <div v-else-if="viewState === 'empty'" class="ru-state-card">
    <div class="ru-state-icon ru-icon-empty">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2"></rect>
        <line x1="3" y1="10" x2="21" y2="10"></line>
        <line x1="8" y1="15" x2="16" y2="15"></line>
      </svg>
    </div>
    <h3 class="ru-state-title">No Utilization Data Available</h3>
    <p class="ru-state-desc">{{ noDataReason }}</p>
    <div class="ru-state-actions">
      <button type="button" class="ru-btn-primary" v-on:click="resetFilters">Reset filters</button>
    </div>
  </div>

  <!-- Normal View -->
  <div v-else>
    <!-- Room Weekly Timetable Sub-View -->
    <div v-if="selectedRoom" class="ru-tt-view">
      <button type="button" class="ru-tt-back-btn" v-on:click="closeRoomTimetable">
        &larr; Back to Time-Slot Utilization
      </button>

      <div class="ru-tt-header-card">
        <div class="ru-tt-room-title">
          <strong>{{ selectedRoom.shortName || selectedRoom.kod_ruang }}</strong>
          <span v-if="selectedRoom.shortName"> ({{ selectedRoom.kod_ruang }})</span>
        </div>
        <div class="ru-tt-room-meta">
          Capacity: {{ selectedRoom.kapasiti || '-' }}
          <span v-if="selectedRoom.nama_ruang"> · {{ selectedRoom.nama_ruang }}</span>
        </div>
        <div class="ru-tt-week-bar">
          <button type="button" class="ru-tt-week-btn" v-on:click="weekOffset -= 1">&lsaquo; Prev</button>
          <span class="ru-tt-week-range">{{ weekDates[1] }} – {{ weekDates[7] }}</span>
          <button type="button" class="ru-tt-week-btn" v-on:click="weekOffset += 1">Next &rsaquo;</button>
        </div>
      </div>

      <div v-if="selectedCellInfo" class="ru-tt-detail-bar">
        <div>
          <strong>{{ selectedCellInfo.codeLabel }}</strong>
          <span v-if="selectedCellInfo.bil_pelajar !== null"> · {{ selectedCellInfo.bil_pelajar }} students</span>
          <div class="ru-tt-detail-sub">
            {{ selectedCellInfo.dayName }} · {{ selectedCellInfo.timeRange }}
            <span v-if="selectedCellInfo.catatan"> · {{ selectedCellInfo.catatan }}</span>
          </div>
        </div>
        <button type="button" class="ru-tt-detail-close" v-on:click="selectedCellInfo = null">&times;</button>
      </div>

      <div class="ru-tt-grid-wrap">
        <table class="ru-tt-grid">
          <thead>
            <tr>
              <th class="ru-tt-time-head"></th>
              <th v-for="d in timetableDays" v-bind:key="'th-' + d.hari">
                <div class="ru-tt-day-code">{{ d.shortLabel }}</div>
                <div class="ru-tt-day-date">{{ weekDates[d.hari] }}</div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="slot in allTimeSlots" v-bind:key="'row-' + slot.masa">
              <td class="ru-tt-time-cell">{{ slot.short12 }}</td>
              <td
                v-for="d in timetableDays"
                v-bind:key="'cell-' + d.hari + '-' + slot.masa"
                class="ru-tt-cell"
                v-bind:class="{ 'ru-tt-occupied': !!selectedRoomGrid[d.hari + '-' + slot.masa] }"
                v-bind:style="getCellStyle(selectedRoomGrid[d.hari + '-' + slot.masa])"
                v-on:click="inspectCell(selectedRoomGrid[d.hari + '-' + slot.masa], slot)"
              >
                <template v-if="selectedRoomGrid[d.hari + '-' + slot.masa]">
                  <div class="ru-tt-subj-code">{{ selectedRoomGrid[d.hari + '-' + slot.masa].codeLabel }}</div>
                  <div v-if="selectedRoomGrid[d.hari + '-' + slot.masa].bil_pelajar !== null" class="ru-tt-subj-pax">
                    [{{ selectedRoomGrid[d.hari + '-' + slot.masa].bil_pelajar }}]
                  </div>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="!Object.keys(selectedRoomGrid).length" class="ru-tt-empty-note">
        No scheduled classes in this room for {{ selectedSesi }} Sem {{ selectedSemester }}.
      </div>
    </div>

    <!-- Main Time-Slot View -->
    <div v-else>
      <div class="ru-chart-card">
        <h3 class="ru-chart-heading">{{ selectedDayName }} occupancy</h3>
        <div v-if="chartWarning" class="ru-chart-warning">{{ chartWarning }}</div>
        <div ref="timeSlotChart" class="ru-google-chart"></div>
        <div class="ru-legend-row ru-legend-tight">
          <span class="ru-chip ru-chip-under">Off-peak &lt;30%</span>
          <span class="ru-chip ru-chip-optimal">Normal 30-79%</span>
          <span class="ru-chip ru-chip-high">Peak 80%+</span>
        </div>
      </div>

      <!-- Combined 1-Card Peak (left) & Off-Peak (right) Summary -->
      <div class="ru-period-card">
        <div class="ru-period-col">
          <span class="ru-metric-label">Peak period</span>
          <strong class="ru-insight-value">{{ summaryMetrics.peakRangeLabel }} · {{ summaryMetrics.peakRate }}%</strong>
          <span class="ru-insight-note">{{ summaryMetrics.peakActiveRooms }} / {{ summaryMetrics.totalRooms }} rooms</span>
        </div>
        <div class="ru-period-divider"></div>
        <div class="ru-period-col">
          <span class="ru-metric-label">Off-peak period</span>
          <strong class="ru-insight-value ru-insight-blue">{{ summaryMetrics.offPeakRangeLabel }} · {{ summaryMetrics.offPeakRate }}%</strong>
          <span class="ru-insight-note">{{ summaryMetrics.offPeakActiveRooms }} / {{ summaryMetrics.totalRooms }} rooms</span>
        </div>
      </div>

      <!-- Detailed Breakdown Table -->
      <div class="ru-breakdown-section">
        <div class="ru-search-box-head">
          <h3 class="ru-sub-heading" style="margin-bottom:0;">Detailed Breakdown ({{ selectedDayName }})</h3>
          <span class="ru-tap-hint">Tap slot to view rooms</span>
        </div>
        <div class="table-wrapper">
          <table class="data-table ru-table">
            <thead>
              <tr><th>Time Slot</th><th>Rooms</th><th>Occupancy</th><th>Status</th></tr>
            </thead>
            <tbody>
              <tr
                v-for="slot in timeSlotData"
                v-bind:key="'ts-' + slot.hari + '-' + slot.masa"
                class="ru-clickable-row"
                v-bind:class="{ 'ru-row-selected': selectedSlotMasa === slot.masa }"
                v-on:click="inspectSlotRooms(slot.hari, slot.masa)"
              >
                <td style="white-space: nowrap;"><strong>{{ slot.timeRange }}</strong></td>
                <td>{{ slot.activeClasses }} / {{ slot.totalRooms }}</td>
                <td><strong>{{ slot.occupancyRate }}%</strong></td>
                <td><span class="ru-status-badge" v-bind:class="'ru-ts-' + slot.statusKey">{{ slot.statusLabel }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Rooms Table for Tapped Time Slot -->
      <div v-if="selectedSlotMasa" ref="slotRoomsAnchor" class="ru-search-box">
        <div class="ru-search-box-head">
          <div class="ru-search-meta" style="margin-bottom:0;">
            <strong>{{ selectedDayName.toUpperCase() }}</strong> ({{ selectedSlotLabel }})
          </div>
          <button type="button" class="ru-link-clear" v-on:click="selectedSlotMasa = null">Close</button>
        </div>

        <div class="ru-status-pills">
          <button type="button" class="ru-filter-pill" v-bind:class="{ active: roomStatusFilter === 'ALL' }" v-on:click="roomStatusFilter = 'ALL'">
            All ({{ slotCounts.total }})
          </button>
          <button type="button" class="ru-filter-pill" v-bind:class="{ active: roomStatusFilter === 'AVAILABLE' }" v-on:click="roomStatusFilter = 'AVAILABLE'">
            Available ({{ slotCounts.available }})
          </button>
          <button type="button" class="ru-filter-pill" v-bind:class="{ active: roomStatusFilter === 'OCCUPIED' }" v-on:click="roomStatusFilter = 'OCCUPIED'">
            Occupied ({{ slotCounts.occupied }})
          </button>
        </div>

        <div class="table-wrapper">
          <table class="data-table ru-table">
            <thead>
              <tr><th>No.</th><th>Room</th><th>Cap.</th><th>Status</th><th>Timetable</th></tr>
            </thead>
            <tbody>
              <tr v-for="(room, idx) in slotRooms" v-bind:key="'sr-' + room.kod_ruang" v-bind:class="room.isAvailable ? 'ru-row-avail' : ''">
                <td>{{ idx + 1 }}.</td>
                <td>
                  <span class="code-pill">{{ room.kod_ruang }}</span>
                  <div class="ru-sr-name">{{ room.shortName || room.nama_ruang }}</div>
                  <div v-if="room.jenis" class="ru-sr-type">{{ room.jenis }}</div>
                </td>
                <td>{{ room.kapasiti || '-' }}</td>
                <td>
                  <span v-if="room.isAvailable" class="ru-status-badge ru-badge-optimal">Available</span>
                  <span v-else class="ru-status-badge ru-badge-high">Occupied</span>
                </td>
                <td style="text-align:center;">
                  <button type="button" class="ru-tt-open-btn" v-on:click="openRoomTimetable(room)" title="View Room Timetable">📅</button>
                </td>
              </tr>
              <tr v-if="!slotRooms.length">
                <td colspan="5" class="empty-state">No rooms match this filter.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</section>
`
};
