// resource-utilization-service.js
// Shared TTMS fetch() & calculation helpers for Room Utilization (UC012) and Time-Slot Utilization (UC013)

const TTMS_URL = "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi";
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 min sessionStorage cache (like lecturer's storage caching)
const POOL_SIZE = 10;                // Keep browser HTTP connections saturated without batch stalls
const datasetCache = {};
const venuesCache = {};
const inFlightLoads = {};

export const DAY_NAMES = {
  1: "Sunday",
  2: "Monday",
  3: "Tuesday",
  4: "Wednesday",
  5: "Thursday",
  6: "Friday",
  7: "Saturday"
};

export const TIME_SLOTS = [];
for (let i = 0; i < 16; i++) {
  const h24 = i + 7;
  const hh = String(h24).padStart(2, "0");
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  const hh12 = String(h12).padStart(2, "0");
  TIME_SLOTS.push({
    masa: i + 1,
    start: hh + ":00",
    end: hh + ":50",
    range: hh + ":00 - " + hh + ":50",
    short12: h12 + ":00" + ampm,
    range12: hh12 + ":00 " + ampm + " - " + hh12 + ":50 " + ampm
  });
}

// Pastel color palette for Room Weekly Timetable (different color per subject)
export const SUBJECT_COLORS = [
  { bg: "#d8b4fe", text: "#3b0764" },
  { bg: "#fef08a", text: "#713f12" },
  { bg: "#fca5a5", text: "#7f1d1d" },
  { bg: "#fed7aa", text: "#7c2d12" },
  { bg: "#a5f3fc", text: "#164e63" },
  { bg: "#93c5fd", text: "#1e3a8a" },
  { bg: "#d9f99d", text: "#365314" },
  { bg: "#f9a8d4", text: "#831843" },
  { bg: "#c7d2fe", text: "#312e81" },
  { bg: "#99f6e4", text: "#134e4a" },
  { bg: "#fde68a", text: "#78350f" },
  { bg: "#e9d5ff", text: "#581c87" }
];

// Simple fetch() helper with 15s timeout (lecturer's fetch() style)
function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  return fetch(url, { signal: controller.signal })
    .then((res) => {
      if (!res.ok) throw new Error("TTMS HTTP " + res.status);
      return res.text();
    })
    .then((text) => (text.trim() ? JSON.parse(text) : []))
    .finally(() => clearTimeout(timer));
}

// Dropdown helpers shared by both pages (semesters sorted 1, 2, 3)
export function getSessionOptions(list, selectedSesi) {
  const result = [];
  for (const item of list) {
    if (item.sesi && !result.includes(item.sesi)) result.push(item.sesi);
  }
  if (selectedSesi && !result.includes(selectedSesi)) result.unshift(selectedSesi);
  return result;
}

export function getSemesterOptions(list, selectedSesi) {
  const result = [];
  for (const item of list) {
    const sem = String(item.semester);
    if (item.sesi === selectedSesi && !result.includes(sem)) result.push(sem);
  }
  result.sort((a, b) => Number(a) - Number(b));
  return result.length ? result : ["1", "2", "3"];
}

// Read/write sessionStorage cache safely (survives page refresh; bypassed on Retry)
function readCache(storageKey) {
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      sessionStorage.removeItem(storageKey);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(storageKey, data) {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

// VenueDA: get session list & room list via shared js/api.js (window.TTMSApi)
export function getSesiSemesters(forceRefresh = false) {
  if (typeof window !== "undefined" && window.TTMSApi) {
    return window.TTMSApi.getSesiSemester(forceRefresh).then((res) =>
      Array.isArray(res && res.data) ? res.data : []
    );
  }
  return fetchJson(TTMS_URL + "?entity=sesisemester").then((data) =>
    Array.isArray(data) ? data : []
  );
}

export function getVenues(kod_fakulti = "FSKSM", forceRefresh = false) {
  const key = kod_fakulti || "FSKSM";
  if (!forceRefresh && venuesCache[key]) return Promise.resolve(venuesCache[key]);

  const request =
    typeof window !== "undefined" && window.TTMSApi
      ? window.TTMSApi.getVenues(key, forceRefresh).then((res) => (res ? res.data : []))
      : (() => {
          const stored = !forceRefresh ? readCache("ru_venues_" + key) : null;
          if (stored) return Promise.resolve(stored);
          let url = TTMS_URL + "?entity=ruang";
          if (key !== "ALL") url += "&kod_fakulti=" + encodeURIComponent(key);
          return fetchJson(url);
        })();

  return request.then((data) => {
    if (!Array.isArray(data)) return [];
    const seen = new Set();
    const rooms = [];
    for (const r of data) {
      if (r && r.kod_ruang && !seen.has(r.kod_ruang)) {
        seen.add(r.kod_ruang);
        rooms.push(r);
      }
    }
    venuesCache[key] = rooms;
    if (typeof window === "undefined" || !window.TTMSApi) writeCache("ru_venues_" + key, rooms);
    return rooms;
  });
}

// RoomScheduleDA: get room schedule (jadual_ruang) via shared js/api.js (window.TTMSApi)
export function getRoomSchedules(sesi, semester, kod_ruang, forceRefresh = false) {
  const request =
    typeof window !== "undefined" && window.TTMSApi
      ? window.TTMSApi.getRoomSchedule(sesi, semester, kod_ruang, forceRefresh).then((res) => (res ? res.data : []))
      : fetchJson(
          TTMS_URL +
            "?entity=jadual_ruang" +
            "&sesi=" + encodeURIComponent(sesi) +
            "&semester=" + encodeURIComponent(semester) +
            "&kod_ruang=" + encodeURIComponent(kod_ruang)
        );

  return request.then((data) => {
    if (!Array.isArray(data)) return [];
    const list = [];

    for (const s of data) {
      const hari = Number(s.hari) || 0;
      const masa = Number(s.masa) || 0;
      if (hari < 1 || hari > 7 || masa < 1 || masa > 16) continue;

      const subjObj = s.subjek && typeof s.subjek === "object" ? s.subjek : null;
      const kodSubjek = String(
        (subjObj && subjObj.kod_subjek) ||
        (typeof s.subjek === "string" ? s.subjek : "") ||
        s.kod_subjek ||
        ""
      ).trim();
      const seksyen = String(
        (subjObj && subjObj.seksyen !== undefined ? subjObj.seksyen : s.seksyen) ?? ""
      ).trim();
      const rawBil = subjObj && subjObj.bil_pelajar !== undefined ? subjObj.bil_pelajar : s.bil_pelajar;
      const bilPelajar = rawBil !== undefined && rawBil !== null && rawBil !== "" ? Number(rawBil) : null;
      const kodPerkara = String(s.kod_perkara || "").trim();
      const catatan = String(s.catatan || "").trim();

      let codeLabel = kodPerkara || catatan || "Booked";
      if (kodSubjek) codeLabel = seksyen ? kodSubjek + "-" + seksyen : kodSubjek;

      list.push({
        kod_ruang: String(s.kod_ruang || kod_ruang).trim(),
        hari,
        masa,
        tarikh_mula: String(s.tarikh_mula || "").trim(),
        tarikh_tamat: String(s.tarikh_tamat || "").trim(),
        kod_subjek: kodSubjek,
        seksyen,
        bil_pelajar: bilPelajar,
        kod_perkara: kodPerkara,
        catatan,
        codeLabel
      });
    }
    return list;
  });
}

// Fetch rooms + all room schedules with a sliding worker pool + sessionStorage cache
async function loadFacultySchedules(sesi, semester, kod_fakulti = "FSKSM", forceRefresh = false, onProgress = null) {
  const key = sesi + "|" + semester + "|" + kod_fakulti;
  const storageKey = "ru_data_v2_" + key;

  if (!forceRefresh && datasetCache[key]) return datasetCache[key];

  if (!forceRefresh) {
    const stored = readCache(storageKey);
    if (stored) {
      datasetCache[key] = stored;
      return stored;
    }
  }

  // Share the same in-flight promise if user switches between Room & Time-Slot mid-load
  if (!forceRefresh && inFlightLoads[key]) return inFlightLoads[key];

  const loadPromise = (async () => {
    const rooms = await getVenues(kod_fakulti, forceRefresh);
    const schedulesByRoom = {};
    const allSchedules = [];
    let failed = 0;
    let done = 0;
    let nextIdx = 0;

    if (onProgress) onProgress(0, rooms.length);

    // Sliding worker pool: as soon as 1 room finishes, immediately start the next room
    async function worker() {
      while (nextIdx < rooms.length) {
        const room = rooms[nextIdx++];
        try {
          const list = await getRoomSchedules(sesi, semester, room.kod_ruang, forceRefresh);
          schedulesByRoom[room.kod_ruang] = list;
          for (const item of list) allSchedules.push(item);
        } catch {
          failed++;
          schedulesByRoom[room.kod_ruang] = [];
        }
        done++;
        if (onProgress) onProgress(done, rooms.length);
      }
    }

    const workers = [];
    const count = Math.min(POOL_SIZE, rooms.length);
    for (let i = 0; i < count; i++) workers.push(worker());
    await Promise.all(workers);

    if (rooms.length > 0 && (failed === rooms.length || failed > Math.ceil(rooms.length * 0.5))) {
      throw new Error("Unable to retrieve room schedules from TTMS.");
    }

    const dataset = { rooms, schedulesByRoom, allSchedules };
    datasetCache[key] = dataset;
    writeCache(storageKey, dataset);
    return dataset;
  })();

  inFlightLoads[key] = loadPromise;
  try {
    return await loadPromise;
  } finally {
    delete inFlightLoads[key];
  }
}

// Date helpers for session-semester bounded Room Utilization
function parseIsoDate(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function getSemesterDateRange(sessemList, sesi, semester) {
  if (!Array.isArray(sessemList)) return null;
  const match = sessemList.find(
    (item) => item && item.sesi === sesi && String(item.semester) === String(semester)
  );
  if (!match) return null;
  const start = parseIsoDate(String(match.tarikh_mula || "").trim());
  const end = parseIsoDate(String(match.tarikh_tamat || "").trim());
  if (!start || !end || start > end) return null;

  let totalDays = 0;
  let weekdayDays = 0;
  for (let t = start.getTime(); t <= end.getTime(); t += 86400000) {
    totalDays++;
    const dow = new Date(t).getUTCDay();
    if (dow >= 1 && dow <= 5) weekdayDays++;
  }

  return {
    start,
    end,
    startStr: String(match.tarikh_mula).trim(),
    endStr: String(match.tarikh_tamat).trim(),
    totalDays,
    weekdayDays
  };
}

// AnalyticsController: Room Utilization (UC012)
// Counts unique daily slots (YYYY-MM-DD + masa) bounded by sesisemester tarikh_mula..tarikh_tamat
export async function analyzeRoomUtilization(
  sesi,
  semester,
  kod_fakulti = "FSKSM",
  forceRefresh = false,
  onProgress = null,
  sessemList = null
) {
  const { rooms, schedulesByRoom, allSchedules } = await loadFacultySchedules(
    sesi,
    semester,
    kod_fakulti,
    forceRefresh,
    onProgress
  );

  let semRange = getSemesterDateRange(sessemList, sesi, semester);
  if (!semRange) {
    const fetchedList = await getSesiSemesters(false).catch(() => []);
    semRange = getSemesterDateRange(fetchedList, sesi, semester);
  }

  const activeDays = new Set();
  const bookedSlotsByRoom = {};
  let totalInRangeSlots = 0;

  if (semRange) {
    const semStartMs = semRange.start.getTime();
    const semEndMs = semRange.end.getTime();

    for (const room of rooms) {
      const list = schedulesByRoom[room.kod_ruang] || [];
      const uniqueDailySlots = new Set();

      for (const s of list) {
        const rs = parseIsoDate(s.tarikh_mula);
        const re = parseIsoDate(s.tarikh_tamat);
        const startMs = Math.max((rs || re || semRange.start).getTime(), semStartMs);
        const endMs = Math.min((re || rs || semRange.end).getTime(), semEndMs);
        if (startMs > endMs) continue;

        const targetDow = s.hari - 1; // TTMS 1=Sun..7=Sat -> JS 0=Sun..6=Sat
        const startDow = new Date(startMs).getUTCDay();
        const offset = (targetDow - startDow + 7) % 7;

        for (let t = startMs + offset * 86400000; t <= endMs; t += 7 * 86400000) {
          const dateKey = new Date(t).toISOString().slice(0, 10);
          uniqueDailySlots.add(dateKey + "-" + s.masa);
          activeDays.add(s.hari);
        }
      }

      bookedSlotsByRoom[room.kod_ruang] = uniqueDailySlots.size;
      totalInRangeSlots += uniqueDailySlots.size;
    }
  } else {
    for (const s of allSchedules) activeDays.add(s.hari);
    for (const room of rooms) {
      const list = schedulesByRoom[room.kod_ruang] || [];
      const uniqueSlots = new Set(list.map((s) => s.hari + "-" + s.masa));
      bookedSlotsByRoom[room.kod_ruang] = uniqueSlots.size;
      totalInRangeSlots += uniqueSlots.size;
    }
  }

  // 16 slots/day across semester days (all days if weekend bookings exist, else weekdays only)
  const hasWeekend = activeDays.has(1) || activeDays.has(7);
  const weeklyAvailableHours = semRange
    ? (hasWeekend ? 112 : 80)
    : activeDays.size > 5 ? 112 : 80;
  const semesterAvailableHours = semRange
    ? (hasWeekend ? semRange.totalDays : semRange.weekdayDays) * 16
    : weeklyAvailableHours;
  const totalWeeks = semRange ? semRange.totalDays / 7 : 1;

  const roomUtilizations = rooms.map((room) => {
    const semesterBookedHours = bookedSlotsByRoom[room.kod_ruang] || 0;
    const rate = semesterAvailableHours > 0
      ? Math.min(100, Math.round((semesterBookedHours / semesterAvailableHours) * 100))
      : 0;
    const bookedHours = semRange
      ? Number((semesterBookedHours / totalWeeks).toFixed(1))
      : semesterBookedHours;
    const shortName = String(room.nama_ruang_singkatan || room.nama_singkatan || "").trim();

    return {
      kod_ruang: room.kod_ruang,
      nama_ruang: room.nama_ruang || "",
      nama_ruang_singkatan: shortName,
      displayShortName: shortName || room.kod_ruang,
      jenis: room.jenis || "",
      kapasiti: Number(room.kapasiti) || 0,
      bookedHours,
      availableHours: weeklyAvailableHours,
      semesterBookedHours,
      semesterAvailableHours,
      utilizationRate: rate,
      statusKey: rate > 70 ? "high" : rate >= 30 ? "optimal" : "under",
      statusLabel: rate > 70 ? "High demand" : rate >= 30 ? "Optimal" : "Underutilized"
    };
  });

  roomUtilizations.sort((a, b) => b.utilizationRate - a.utilizationRate || b.semesterBookedHours - a.semesterBookedHours);

  return {
    roomUtilizations,
    summaryMetrics: computeRoomSummary(roomUtilizations),
    totalSchedules: totalInRangeSlots,
    availableHours: weeklyAvailableHours,
    dateRange: semRange ? { start: semRange.startStr, end: semRange.endStr, totalDays: semRange.totalDays } : null
  };
}

export function computeRoomSummary(list) {
  if (!list || !list.length) {
    return { averageRate: 0, highest: null, lowest: null, overcrowdedCount: 0 };
  }
  let sum = 0;
  let highest = list[0];
  let lowest = list[0];
  let overcrowdedCount = 0;

  for (const r of list) {
    sum += r.utilizationRate;
    if (r.utilizationRate > highest.utilizationRate) highest = r;
    if (r.utilizationRate < lowest.utilizationRate) lowest = r;
    if (r.utilizationRate > 70) overcrowdedCount++;
  }

  return {
    averageRate: Math.round(sum / list.length),
    highest,
    lowest,
    overcrowdedCount
  };
}

// AnalyticsController: Time-Slot Utilization (UC013)
export async function analyzeTimeSlotUtilization(sesi, semester, kod_fakulti = "FSKSM", forceRefresh = false, onProgress = null) {
  const { rooms, schedulesByRoom, allSchedules } = await loadFacultySchedules(
    sesi,
    semester,
    kod_fakulti,
    forceRefresh,
    onProgress
  );
  const totalRooms = rooms.length;

  // Group unique occupied rooms by day (1-7) and time slot (1-16)
  const grouped = {};
  for (let h = 1; h <= 7; h++) {
    grouped[h] = {};
    for (const slot of TIME_SLOTS) grouped[h][slot.masa] = new Set();
  }
  for (const s of allSchedules) {
    if (grouped[s.hari] && grouped[s.hari][s.masa]) {
      grouped[s.hari][s.masa].add(s.kod_ruang);
    }
  }

  const timeSlotByDay = {};
  for (let h = 1; h <= 7; h++) {
    timeSlotByDay[h] = TIME_SLOTS.map((slot) => {
      const activeClasses = grouped[h][slot.masa].size;
      const rate = totalRooms > 0 ? Math.min(100, Math.round((activeClasses / totalRooms) * 100)) : 0;
      return {
        hari: h,
        masa: slot.masa,
        startTime: slot.start,
        endTime: slot.end,
        timeRange: slot.range,
        activeClasses,
        totalRooms,
        occupancyRate: rate,
        statusKey: rate >= 80 ? "peak" : rate >= 30 ? "normal" : "offpeak",
        statusLabel: rate >= 80 ? "Peak" : rate >= 30 ? "Normal" : "Off-peak"
      };
    });
  }

  return { timeSlotByDay, totalRooms, totalSchedules: allSchedules.length, rooms, schedulesByRoom };
}

export function computeDaySummary(daySlots) {
  if (!daySlots || !daySlots.length) {
    return {
      peakRangeLabel: "-",
      peakRate: 0,
      peakActiveRooms: 0,
      totalRooms: 0,
      offPeakRangeLabel: "-",
      offPeakRate: 0,
      offPeakActiveRooms: 0
    };
  }

  const totalRooms = daySlots[0].totalRooms || 0;
  let maxIdx = 0;
  let minSlot = daySlots[0];

  for (let i = 0; i < daySlots.length; i++) {
    if (daySlots[i].occupancyRate > daySlots[maxIdx].occupancyRate) maxIdx = i;
    if (daySlots[i].occupancyRate < minSlot.occupancyRate) minSlot = daySlots[i];
  }

  const peak = daySlots[maxIdx];
  const threshold = peak.occupancyRate >= 80 ? 80 : peak.occupancyRate;
  let startIdx = maxIdx;
  let endIdx = maxIdx;
  while (startIdx > 0 && peak.occupancyRate > 0 && daySlots[startIdx - 1].occupancyRate >= threshold) startIdx--;
  while (endIdx < daySlots.length - 1 && peak.occupancyRate > 0 && daySlots[endIdx + 1].occupancyRate >= threshold) endIdx++;

  const peakEndHour = String(daySlots[endIdx].masa + 7).padStart(2, "0") + ":00";
  const peakRangeLabel = daySlots[startIdx].startTime + "–" + peakEndHour;

  let trailingLow = daySlots.length;
  for (let i = daySlots.length - 1; i >= 0; i--) {
    if (daySlots[i].occupancyRate < 30) trailingLow = i;
    else break;
  }

  const hasTrailing = trailingLow > 0 && trailingLow < daySlots.length;
  const offSlot = hasTrailing ? daySlots[trailingLow] : minSlot;

  return {
    peakRangeLabel,
    peakRate: peak.occupancyRate,
    peakActiveRooms: peak.activeClasses,
    totalRooms,
    offPeakRangeLabel: hasTrailing ? "After " + offSlot.startTime : offSlot.startTime + "–" + offSlot.endTime,
    offPeakRate: offSlot.occupancyRate,
    offPeakActiveRooms: offSlot.activeClasses
  };
}
