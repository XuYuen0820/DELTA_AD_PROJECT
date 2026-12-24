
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
  1: "07:00", 2: "08:00", 3: "09:00", 4: "10:00",
  5: "11:00", 6: "12:00", 7: "13:00", 8: "14:00",
  9: "15:00", 10: "16:00", 11: "17:00", 12: "18:00",
  13: "19:00", 14: "20:00", 15: "21:00", 16: "22:00"
};

const TTMS_SLOT_END = {
  1: "07:50", 2: "08:50", 3: "09:50", 4: "10:50",
  5: "11:50", 6: "12:50", 7: "13:50", 8: "14:50",
  9: "15:50", 10: "16:50", 11: "17:50", 12: "18:50",
  13: "19:50", 14: "20:50", 15: "21:50", 16: "22:50"
};


// NORMALIZE AND MERGE REGULAR CLASS SLOTS
export function normalizeAndMergeSlots(rawSlots, courseNameLookup = {}) {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) return [];

  const getSubjectCode = (slot) => {
    if (slot.subjek && typeof slot.subjek === "object") {
      return slot.subjek.kod_subjek || slot.kod_subjek || "";
    }

    return slot.kod_subjek || "";
  };

  const getSection = (slot) => {
    if (slot.seksyen) return String(slot.seksyen).trim();

    if (slot.subjek && typeof slot.subjek === "object") {
      return String(slot.subjek.seksyen || "-").trim();
    }

    return "-";
  };

  const getRoomCode = (slot) => {
    const room =
      slot.kod_ruang ||
      (typeof slot.ruang === "object"
        ? slot.ruang?.kod_ruang ||
          slot.ruang?.nama_singkatan ||
          slot.ruang?.nama_ruang
        : slot.ruang);

    return String(room || "TBA").trim();
  };

  // Keep regular academic classes only.
  const classSlots = rawSlots.filter((slot) => {
    const code = String(getSubjectCode(slot)).trim();

    return (
      code !== "" &&
      code !== "N/A" &&
      code !== "UNKNOWN" &&
      code !== "null" &&
      code !== "undefined"
    );
  });

  const sorted = [...classSlots].sort((a, b) => {
    return (
      Number(a.hari) - Number(b.hari) ||
      getRoomCode(a).localeCompare(getRoomCode(b)) ||
      getSubjectCode(a).localeCompare(getSubjectCode(b)) ||
      getSection(a).localeCompare(getSection(b)) ||
      String(a.tarikh_mula || "").localeCompare(String(b.tarikh_mula || "")) ||
      Number(a.masa) - Number(b.masa)
    );
  });

  const merged = [];

  for (const slot of sorted) {
    const hariNum = Number(slot.hari);
    const masaNum = Number(slot.masa);

    if (!hariNum || !masaNum) continue;

    const subjectCode = String(getSubjectCode(slot)).trim();
    const section = getSection(slot);
    const roomCode = getRoomCode(slot);

    const startDate = slot.tarikh_mula || "";
    const endDate = slot.tarikh_tamat || "";

    const prev = merged[merged.length - 1];

    const canMerge =
      prev &&
      prev.kod_subjek === subjectCode &&
      prev.seksyen === section &&
      prev.kod_ruang === roomCode &&
      prev.hari === hariNum &&
      prev.tarikh_mula === startDate &&
      prev.tarikh_tamat === endDate &&
      prev.endMasa + 1 === masaNum;

    if (canMerge) {
      prev.endMasa = masaNum;
      prev.timeLabel =
        `${TTMS_SLOT_START[prev.startMasa]} - ${TTMS_SLOT_END[masaNum]}`;
    } else {
      merged.push({
        kod_subjek: subjectCode,
        nama_subjek:
          slot.nama_subjek ||
          slot.subjek?.nama_subjek ||
          courseNameLookup[subjectCode] ||
          subjectCode,
        seksyen: section,
        hari: hariNum,
        dayName: TTMS_DAYS[hariNum] || `Day ${hariNum}`,
        startMasa: masaNum,
        endMasa: masaNum,
        timeLabel:
          `${TTMS_SLOT_START[masaNum] || "?"} - ${TTMS_SLOT_END[masaNum] || "?"}`,
        kod_ruang: roomCode,
        tarikh_mula: startDate,
        tarikh_tamat: endDate
      });
    }
  }

  return merged;
}


// CHECK WHETHER TWO CLASS DATE RANGES OVERLAP
function dateRangesOverlap(a, b) {
  const aStart = a.tarikh_mula || "0000-01-01";
  const aEnd = a.tarikh_tamat || "9999-12-31";

  const bStart = b.tarikh_mula || "0000-01-01";
  const bEnd = b.tarikh_tamat || "9999-12-31";

  return aStart <= bEnd && bStart <= aEnd;
}


// DETECT REGULAR CLASS VENUE CLASHES

export function detectRegularClassClashes(timetable) {
  const clashGroups = new Map();
  const list = Array.isArray(timetable) ? timetable : [];

  for (let i = 0; i < list.length; i++) {
    const a = list[i];

    if (!a.kod_ruang || a.kod_ruang.toUpperCase() === "TBA") {
      continue;
    }

    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];

      if (!b.kod_ruang || b.kod_ruang.toUpperCase() === "TBA") {
        continue;
      }

      const sameVenue =
        a.kod_ruang.trim().toUpperCase() ===
        b.kod_ruang.trim().toUpperCase();

      const sameDay = Number(a.hari) === Number(b.hari);

      const differentClassGroups =
        a.kod_subjek !== b.kod_subjek ||
        a.seksyen !== b.seksyen;

      const overlappingTime =
        a.startMasa <= b.endMasa &&
        b.startMasa <= a.endMasa;

      const overlappingDates = dateRangesOverlap(a, b);

      if (
        sameVenue &&
        sameDay &&
        differentClassGroups &&
        overlappingTime &&
        overlappingDates
      ) {
        const overlapStart = Math.max(a.startMasa, b.startMasa);
        const overlapEnd = Math.min(a.endMasa, b.endMasa);

        const venue = a.kod_ruang.trim();
        const dayName = TTMS_DAYS[a.hari] || `Day ${a.hari}`;

        const timeOverlap =
          `${TTMS_SLOT_START[overlapStart]} - ${TTMS_SLOT_END[overlapEnd]}`;

        const key = `${venue}|${a.hari}|${overlapStart}|${overlapEnd}`;

        if (!clashGroups.has(key)) {
          clashGroups.set(key, {
            venue,
            dayName,
            timeOverlap,
            classes: []
          });
        }

        const group = clashGroups.get(key);

        const addClass = (course) => {
          const className =
            course.seksyen && course.seksyen !== "-"
              ? `${course.kod_subjek} (Sec ${course.seksyen})`
              : course.kod_subjek;

          if (!group.classes.includes(className)) {
            group.classes.push(className);
          }
        };

        addClass(a);
        addClass(b);
      }
    }
  }

  return Array.from(clashGroups.values());
}

