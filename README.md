# UTM Faculty of Computing — Timetable System (Delta Team)

A mobile-first, role-based web application (Single-Page Application architecture using HTML5, CSS3, jQuery AJAX, and Vue 3) that connects to the live UTM TTMS web services (`web_man_webservice_json.cgi` and `auth-admin.php`) to display academic schedules, course catalogs, and faculty venues.

---

## Project Structure

```text
DELTA_AD_PROJECT/
├── index.html                      # Unified login page (US001)
├── timetable.html                  # Standalone mobile-first Basic Timetable Viewer
├── README.md                       # Setup, run instructions & 3-role testing guide
├── admin/
│   └── admin_dashboard.html        # Academic Office Admin dashboard
├── lecturer/
│   └── lecturer_dashboard.html     # Lecturer dashboard
├── student/
│   └── student_dashboard.html      # Student dashboard
├── css/
│   ├── login.css                   # Login UI & vector SVG styling
│   ├── dashboard.css               # Shared dashboard, drawer & table styling
│   └── resource_utilization.css    # Styles for Room & Time-Slot Utilization views
└── js/
    ├── api.js                      # TTMS API wrapper with sessionStorage caching
    ├── login.js                    # Two-step TTMS authentication & role routing
    ├── logout.js                   # Session guard, route protection & logout modal (US002)
    ├── dashboard.js                # Vue 3 app, role restrictions, localStorage cache & analytics
    ├── resource-utilization-service.js # Shared TTMSApi data loader & utilization calculations
    ├── room-utilization.js         # Admin Room Utilization view (UC012)
    ├── time-slot-utilization.js    # Admin Time-Slot Utilization view with Google Charts (UC013)
    └── timetable.js                # Logic for the standalone Basic Timetable Viewer
```

## How to Run the System
1. Open the DELTA_AD_PROJECT folder in Visual Studio Code.

2. Right-click index.html and select Open with Live Server (starts a local server at http://127.0.0.1:5500/index.html).

3. Open Command Prompt (Win + R → cmd) and launch an isolated Chrome testing window with CORS disabled:
DOS
start chrome --user-data-dir="C:\ChromeDevSession" --disable-web-security
(If start chrome is not recognized, run "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="C:\ChromeDevSession" --disable-web-security instead.)

4. Paste http://127.0.0.1:5501/index.html into the address bar of that new Chrome window.


# How to Test All 3 User Roles
## Student Role (student/student_dashboard.html)
1. Login Credentials:
- Username: A16CS4016
- Password: 201608M10112

2. Expected Behavior:
- Authenticates via entity=authentication and checks auth-admin.php (returns non-admin).
- Automatically redirects to student/student_dashboard.html with Role: Student.
- Displays My Academic Overview (registered courses & total credit hours), Today's Schedule, My Timetable (personal classes only via pelajar_subjek + jadual_subjek), Sesi & Semester, Venue List, and Subjek View.
- Faculty Timetable, Timetable Analysis, Resource Utilization, and Clash Detection are hidden and blocked.

## Admin Role (admin/admin_dashboard.html)
1. Login Credentials:
- Username: admin
- Password: admin123

2. Expected Behavior:
- Authenticates 12085 via entity=authentication, then passes the session_id to auth-admin.php, which returns an elevated Admin session_id and routes to admin/admin_dashboard.html with Role: Admin.
- Fetches room-level schedules via entity=jadual_ruang and caches the merged faculty timetable in localStorage for instant loading on subsequent visits.
- Displays Faculty of Computing Overview, Clash & Utilization Summary, Timetable Analysis (Course Workload chart & Quality Score), Room Utilization (UC012, weekly usage rates with search/filter/sort), Time-Slot Utilization (UC013, Google Charts occupancy bar chart, slot room list & room weekly timetable), and Clash Detection (filtering out N/A non-course bookings and omitting empty sections).

## Lecturer Role (lecturer/lecturer_dashboard.html)
1. Login Credentials:
- Username: 12085
- Password: S808323

2. Expected Behavior:
- Authenticates via entity=authentication and routes to lecturer/lecturer_dashboard.html with Role: Lecturer.
- Fetches personal teaching courses via entity=pensyarah_subjek.
- Displays My Timetable, Sesi & Semester, Venue List, and Subjek View only.
- Note on test account 12085 (Toni Anwar): On the live TTMS server, pensyarah_subjek for no_pekerja=12085 returns partial data ({ no_pekerja: -200, nama_subjek: 'Teknik Pengaturcaraan I', domain: 'PT1' }) without a kod_subjek or seksyen. The dashboard intentionally displays 0 Weekly Sessions and "No scheduled classes found" rather than showing unverified or hardcoded dummy classes.

## Caching Strategy
1. sessionStorage (js/api.js): Caches individual TTMS API responses (sesisemester, subjek, ruang, jadual_subjek, jadual_ruang, pelajar_subjek, pensyarah_subjek) for fast tab switching within the session. Automatically cleared on logout.

2. localStorage (js/dashboard.js): Caches the Admin's merged faculty timetable (admin_fac_tt_<sesi>_<semester>_<faculty>) so the Admin dashboard opens immediately with data before refreshing in the background.

## Basic Timetable Viewer Feature

In addition to the full dashboards, the system features a dedicated, mobile-first Basic Timetable Viewer (timetable.html) designed to replicate the clean, day-focused UI of a native mobile calendar app.

## How to Access
1. Log in using any valid Student or Lecturer account.
2. Open the side navigation drawer (hamburger menu) or use the "Quick Access" tiles on the dashboard.
3. Click Timetable (or navigate directly to timetable.html).


## Key Features

* **Role-Based Dashboards:** Dedicated views for **Student**, **Lecturer**, and **Admin** users (`student/student_dashboard.html`, `lecturer/lecturer_dashboard.html`, and `admin/admin_dashboard.html`), showing role-appropriate announcements, overviews, and quick navigation tiles.
* **Student Overview:** Displays registered courses, total credit hours, an expandable registered course list, and a schedule card leading to the full timetable.
* **Lecturer & Admin Overviews:** Show session counts, venue counts, course counts, next scheduled class (for lecturers), and room utilization / clash status (for admins).
* **Timetable List & Calendar Views:** Switch between **List View** (day grouping across Sunday–Saturday, merged consecutive time slots, day filter, and search) and **Calendar View** (monthly calendar with class indicators, date selection, search filtering, and a daily class timeline).
* **Sesi & Semester, Courses, and Venues:** Browse academic sessions/semesters, search courses by session/semester and keyword, and filter venues by faculty (`FSKSM`, `FS`, `FKE`, `FKM`, `FKA`, `FABU`, `FM`, or `ALL`).
* **Consistent Mobile Shell:** Keeps the navigation drawer contained inside the mobile frame with a fixed top bar, sub-navbar, and bottom bar while allowing long content to scroll cleanly.
- **Lecturer & Admin Overviews:** Show session counts, venue counts, course counts, next scheduled class (for lecturers, with a clean empty state if none are scheduled), and **Admin** analytics—Timetable Analysis (Quality Score & Workload), Resource Utilization (UC012 Room Utilization & UC013 Time-Slot Utilization with Google Charts, via `js/api.js`), and Clash Detection (excluding `N/A` non-course bookings).



