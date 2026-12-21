// room-utilization.js — Vue 3 Component for UC012 View Room Utilization (NO Google Charts)
import {
  getSesiSemesters,
  getSessionOptions,
  getSemesterOptions,
  analyzeRoomUtilization,
  computeRoomSummary
} from "./resource-utilization-service.js";

export default {
  name: "RoomUtilizationView",
  props: ["defaultSesi", "defaultSemester", "sessemList", "defaultFaculty"],
  emits: ["back-to-dashboard"],

  data() {
    return {
      localSessemList: [],
      selectedSesi: this.defaultSesi || "2026/2027",
      selectedSemester: String(this.defaultSemester || "1"),
      selectedFaculty: this.defaultFaculty || "FSKSM",
      selectedStatus: "ALL",
      searchQuery: "",
      sortBy: "rate-desc", // 'rate-desc' | 'rate-asc' | 'name-asc'

      roomUtilizations: [],
      dateRange: null,
      viewState: "loading", // 'loading' | 'ready' | 'empty' | 'error'
      loadingProgress: "",
      errorMessage: "",
      noDataReason: "",
      requestToken: 0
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

    filteredRooms() {
      const q = this.searchQuery.toLowerCase().trim();
      const filtered = this.roomUtilizations.filter((r) => {
        const matchStatus = this.selectedStatus === "ALL" || r.statusKey === this.selectedStatus;
        const matchQuery =
          !q ||
          r.kod_ruang.toLowerCase().includes(q) ||
          r.nama_ruang.toLowerCase().includes(q) ||
          r.nama_ruang_singkatan.toLowerCase().includes(q) ||
          r.jenis.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });

      if (this.sortBy === "rate-asc") {
        return filtered.sort((a, b) => a.utilizationRate - b.utilizationRate || a.kod_ruang.localeCompare(b.kod_ruang));
      }
      if (this.sortBy === "name-asc") {
        return filtered.sort((a, b) => a.displayShortName.localeCompare(b.displayShortName));
      }
      return filtered.sort((a, b) => b.utilizationRate - a.utilizationRate || b.bookedHours - a.bookedHours);
    },

    displaySummary() {
      return computeRoomSummary(this.filteredRooms);
    },

    isFilterEmpty() {
      return this.viewState === "ready" && this.roomUtilizations.length > 0 && this.filteredRooms.length === 0;
    }
  },

  mounted() {
    if (this.sessemList && this.sessemList.length) {
      this.loadRoomData(false);
    } else {
      getSesiSemesters()
        .then((list) => { this.localSessemList = list.slice(0, 15); })
        .catch(() => {})
        .finally(() => this.loadRoomData(false));
    }
  },

  methods: {
    onSessionChange() {
      if (!this.semesterOptions.includes(String(this.selectedSemester))) {
        this.selectedSemester = this.semesterOptions[0];
      }
      this.loadRoomData(false);
    },

    loadRoomData(forceRefresh) {
      const token = ++this.requestToken;
      this.viewState = "loading";
      this.loadingProgress = "";

      const onProgress = (done, total) => {
        if (token === this.requestToken && total > 0) {
          this.loadingProgress = ` (${done} / ${total} rooms)`;
        }
      };

      analyzeRoomUtilization(
        this.selectedSesi,
        this.selectedSemester,
        this.selectedFaculty,
        forceRefresh,
        onProgress,
        this.effectiveSessemList
      )
        .then((res) => {
          if (token !== this.requestToken) return;
          this.roomUtilizations = res.roomUtilizations;
          this.dateRange = res.dateRange || null;

          if (!res.roomUtilizations.length || res.totalSchedules === 0) {
            this.viewState = "empty";
            this.noDataReason = `No room schedule records for Session ${this.selectedSesi}, Semester ${this.selectedSemester}. Try changing the filters.`;
            return;
          }
          this.viewState = "ready";
        })
        .catch(() => {
          if (token !== this.requestToken) return;
          this.roomUtilizations = [];
          this.viewState = "error";
          this.errorMessage = "The connection failed or timed out. No figures are shown until data loads.";
        });
    },

    resetFilters() {
      const targetSesi = this.defaultSesi || this.effectiveSessemList[0].sesi;
      const targetSem = String(this.defaultSemester || this.effectiveSessemList[0].semester);
      const changed = this.selectedSesi !== targetSesi || String(this.selectedSemester) !== targetSem;

      this.searchQuery = "";
      this.selectedStatus = "ALL";
      this.sortBy = "rate-desc";
      this.selectedSesi = targetSesi;
      this.selectedSemester = targetSem;

      if (changed || this.viewState !== "ready") this.loadRoomData(false);
    }
  },

  template: `
<section class="ru-view">
  <h2 class="ru-page-title">Room Utilization</h2>

  <div v-if="viewState === 'ready'" class="ru-search-row">
    <input type="text" v-model="searchQuery" class="ru-input" placeholder="Search room code, name, or type..." aria-label="Search room">
  </div>

  <div class="ru-filter-grid">
    <label class="ru-select-wrap">
      <span class="ru-select-prefix">Session:</span>
      <select v-model="selectedSesi" v-on:change="onSessionChange" class="ru-select">
        <option v-for="s in sessionOptions" v-bind:key="s" v-bind:value="s">{{ s }}</option>
      </select>
    </label>

    <label class="ru-select-wrap">
      <span class="ru-select-prefix">Semester:</span>
      <select v-model="selectedSemester" v-on:change="loadRoomData(false)" class="ru-select">
        <option v-for="sem in semesterOptions" v-bind:key="sem" v-bind:value="sem">{{ sem }}</option>
      </select>
    </label>
  </div>

  <div class="ru-status-row">
    <label class="ru-select-wrap ru-select-full">
      <span class="ru-select-prefix">Status:</span>
      <select v-model="selectedStatus" class="ru-select">
        <option value="ALL">All</option>
        <option value="high">High demand (&gt;70%)</option>
        <option value="optimal">Optimal (30-70%)</option>
        <option value="under">Underutilized (&lt;30%)</option>
      </select>
    </label>
  </div>

  <!-- Loading State -->
  <div v-if="viewState === 'loading'" class="ru-loading-wrap">
    <div class="ru-loading-banner">Loading data from TTMS...{{ loadingProgress }}</div>
    <div class="ru-summary-grid">
      <div v-for="n in 4" v-bind:key="'sk-sum-' + n" class="ru-skeleton-card">
        <div class="ru-skel-line ru-skel-short"></div>
        <div class="ru-skel-line ru-skel-med"></div>
      </div>
    </div>
    <div v-for="n in 3" v-bind:key="'sk-room-' + n" class="ru-skeleton-card">
      <div class="ru-skel-line ru-skel-title"></div>
      <div class="ru-skel-line ru-skel-bar"></div>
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
      <button type="button" class="ru-btn-primary" v-on:click="loadRoomData(true)">Retry</button>
      <button type="button" class="ru-btn-secondary" v-on:click="$emit('back-to-dashboard')">Back to dashboard</button>
    </div>
  </div>

  <!-- No Data Available State -->
  <div v-else-if="viewState === 'empty' || isFilterEmpty" class="ru-state-card">
    <div class="ru-state-icon ru-icon-empty">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2"></rect>
        <line x1="3" y1="10" x2="21" y2="10"></line>
        <line x1="8" y1="15" x2="16" y2="15"></line>
      </svg>
    </div>
    <h3 class="ru-state-title">No Utilization Data Available</h3>
    <p class="ru-state-desc">
      {{ isFilterEmpty
        ? 'No rooms matched your filter for Session ' + selectedSesi + ', Semester ' + selectedSemester + '. Try changing the filters.'
        : noDataReason }}
    </p>
    <div class="ru-state-actions">
      <button type="button" class="ru-btn-primary" v-on:click="resetFilters">Reset filters</button>
    </div>
  </div>

  <!-- Normal View: Summary Metrics + Clean User-Friendly Room Table -->
  <div v-else>
    <div v-if="dateRange" class="ru-search-meta">
      Semester period: <strong>{{ dateRange.start }}</strong> – <strong>{{ dateRange.end }}</strong> (avg/week)
    </div>
    <div class="ru-summary-grid">
      <div class="ru-metric-card">
        <span class="ru-metric-label">Average</span>
        <strong class="ru-metric-value">{{ displaySummary.averageRate }}%</strong>
      </div>
      <div class="ru-metric-card">
        <span class="ru-metric-label">Highest</span>
        <strong class="ru-metric-value">
          {{ displaySummary.highest ? displaySummary.highest.displayShortName + ' · ' + displaySummary.highest.utilizationRate + '%' : '-' }}
        </strong>
      </div>
      <div class="ru-metric-card">
        <span class="ru-metric-label">Lowest</span>
        <strong class="ru-metric-value">
          {{ displaySummary.lowest ? displaySummary.lowest.displayShortName + ' · ' + displaySummary.lowest.utilizationRate + '%' : '-' }}
        </strong>
      </div>
      <div class="ru-metric-card">
        <span class="ru-metric-label">Overcrowded</span>
        <strong class="ru-metric-value">
          {{ displaySummary.overcrowdedCount }} {{ displaySummary.overcrowdedCount === 1 ? 'room' : 'rooms' }}
        </strong>
      </div>
    </div>

    <div class="ru-legend-row">
      <span class="ru-chip ru-chip-under">Under &lt;30%</span>
      <span class="ru-chip ru-chip-optimal">Optimal 30-70%</span>
      <span class="ru-chip ru-chip-high">High &gt;70%</span>
    </div>

    <div class="ru-table-toolbar">
      <span class="ru-sub-heading" style="margin-bottom:0;">Rooms ({{ filteredRooms.length }})</span>
      <select v-model="sortBy" class="ru-sort-select" aria-label="Sort rooms">
        <option value="rate-desc">Sort: Highest usage</option>
        <option value="rate-asc">Sort: Lowest usage</option>
        <option value="name-asc">Sort: Room name (A-Z)</option>
      </select>
    </div>

    <div class="table-wrapper">
      <table class="data-table ru-room-table">
        <thead>
          <tr>
            <th>Room</th>
            <th style="width: 136px;">Usage</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="room in filteredRooms" v-bind:key="room.kod_ruang">
            <td>
              <div class="ru-tbl-top">
                <strong class="ru-tbl-short">{{ room.displayShortName }}</strong>
                <span class="code-pill">{{ room.kod_ruang }}</span>
              </div>
              <div class="ru-tbl-name">{{ room.nama_ruang || '-' }}</div>
              <div class="ru-tbl-meta">Cap. {{ room.kapasiti || '-' }}<span v-if="room.jenis"> · {{ room.jenis }}</span></div>
            </td>
            <td class="ru-usage-cell">
              <div class="ru-usage-top">
                <span class="ru-usage-hrs">{{ room.bookedHours }}h / {{ room.availableHours }}h</span>
                <span class="ru-status-badge" v-bind:class="'ru-badge-' + room.statusKey">{{ room.utilizationRate }}%</span>
              </div>
              <div class="ru-bar-track ru-bar-mini">
                <div class="ru-bar-fill" v-bind:class="'ru-fill-' + room.statusKey" v-bind:style="{ width: room.utilizationRate + '%' }"></div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</section>
`
};
