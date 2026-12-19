window.TTMSApi = { 
    BASE_URL: "http://web.fc.utm.my/ttms/web_man_webservice_json.cgi",
    CACHE_PREFIX: "ttms_cache_",

    
    buildUrl(params){
        const query = new URLSearchParams(params).toString();
        return `${this.BASE_URL}?${query}`;
    },
    async fetchCached(cacheKey, params, forceRefresh=false){
        const fullKey = this.CACHE_PREFIX + cacheKey;

        if(!forceRefresh){
            const cached = sessionStorage.getItem(fullKey);
            if(cached){
                try{
                    return {data: JSON.parse(cached), source: "Browser Cache"};
                } catch(e){
                    sessionStorage.removeItem(fullKey);
                }
            }
        }

        const url = this.buildUrl(params);
        const response = await fetch(url);
        if(!response.ok){
            throw new Error(`HTTP ${response.status}`);
        }

        const text = await response.text();
        let parsed = [];
        try{
            parsed = JSON.parse(text);
        } catch(e){
            parsed = [];
        }
       
        try{
            sessionStorage.setItem(fullKey, JSON.stringify(parsed));
        } catch(e){
            console.warn("Storage quota exceeded, skipping cache for:", cacheKey);
        }

        return {data:parsed, source: "Live TTMS JSON"};
    },

    
    clearCache(){
        Object.keys(sessionStorage).forEach((key)=> {
            if(key.startsWith(this.CACHE_PREFIX)){
                sessionStorage.removeItem(key);
            }
        });
    },

    async authenticate(login, password){
        const url = this.buildUrl({entity: "authentication", login, password });
        const response = await fetch(url);
        const text = await response.text();
        const parsed = JSON.parse(text);
        return Array.isArray(parsed)? parsed[0]: parsed;
    }, 

    async getSesiSemester(force = false){
        return this.fetchCached("sesisemester", {entity: "sesisemester" }, force);
    },

    async getCourses(sesi, semester, force = false){
        return this.fetchCached(`subjek_${sesi}_${semester}`, {entity: "subjek", sesi, semester}, force);
    },

    async getVenues(kodFakulti = "FSKSM", force = false){
        const params = {entity: "ruang"};
        if(kodFakulti && kodFakulti !== "ALL"){
            params.kod_fakulti = kodFakulti;
        }
        return this.fetchCached(`ruang_${kodFakulti}`, params, force);
    },

    async getFacultyTimetable(sesi, semester, force = false){
        return this.fetchCached(`jadual_faculty_${sesi}_${semester}`, {entity: "jadual_subjek", sesi, semester}, force);
    },

    async getEnrolledSubjects(userRole, userId, force= false){
        const isLecturer = userRole === "Lecturer";
        const params = isLecturer
        ? {entity: "pensyarah_subjek", no_pekerja: userId} : {entity: "pelajar_subjek", no_matrik: userId};
        return this.fetchCached(`enrolled_${userRole}_${userId}`, params, force);
    },

    async getSubjectSchedule(sesi, semester, kodSubjek, seksyen, force = false){
        return this.fetchCached(`jadual_${sesi}_${semester}_${kodSubjek}_${seksyen}`, {entity: "jadual_subjek", sesi, semester, kod_subjek: kodSubjek, seksyen}, force);
    },

    async getRoomSchedule(sesi, semester, kodRuang, force = false) {
    return this.fetchCached(
      `jadual_ruang_${sesi}_${semester}_${kodRuang}`,
      {
        entity: "jadual_ruang",
        sesi,
        semester,
        kod_ruang: kodRuang
      },
      force
    );
  },

  
  async getAllRoomSchedules(sesi, semester, venuesList, force = false) {
    if (!Array.isArray(venuesList) || venuesList.length === 0) return [];

    const responses = await Promise.all(
      venuesList.map((v) =>
        this.getRoomSchedule(sesi, semester, v.kod_ruang, force)
          .then((res) => ({ kod_ruang: v.kod_ruang, slots: Array.isArray(res.data) ? res.data : [] }))
          .catch(() => ({ kod_ruang: v.kod_ruang, slots: [] }))
      )
    );

    const combined = [];
    responses.forEach(({ kod_ruang, slots }) => {
      slots.forEach((slot) => {
        combined.push({
          ...slot,
          kod_ruang: slot.kod_ruang || kod_ruang
        });
      });
    });

    return combined;
  },

    async preloadAllData(sesi, semester, userRole, userId, fakulti = "FSKSM", force = false){
        const requests =[this.getSesiSemester(force),this.getCourses(sesi, semester, force), this.getVenues(fakulti, force), this.getFacultyTimetable(sesi, semester, force)];

        if(userRole === "Student" || userRole === "Lecturer"){
            requests.push(this.getEnrolledSubjects(userRole, userId, force));
        }

        const results = await Promise.all(requests);
        return { 
            sessemList: results[0]?.data || [],
            coursesList: results[1]?.data || [],
            venuesList: results[2]?.data || [],
            facultyTimetable: results[3]?.data || [],
            enrolledList: results[4]?.data || [],
            source: results[0]?.source || "Browser Cache",
        };
    }


};