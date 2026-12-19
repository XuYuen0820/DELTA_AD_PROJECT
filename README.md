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
│   └── resource_utilization.css    # Styling for Room & Time-Slot Utilization views
└── js/
    ├── login.js                    # Two-step TTMS authentication & role routing
    ├── logout.js                   # Session guard, route protection & logout modal (US002)
    ├── dashboard.js                # Vue 3 app & live TTMS AJAX data fetching
    ├── timetable.js                # Logic for the Basic Timetable Viewer
    ├── resource-utilization-service.js  # Shared TTMS fetch, 15-min cache & utilization logic
    ├── room-utilization.js         # Vue 3 component for View Room Utilization (UC012)
    └── time-slot-utilization.js    # Vue 3 component for View Time-Slot Utilization (UC013)
```

## How to Run the System
1. Open the DELTA_AD_PROJECT folder in Visual Studio Code.

2. Right-click index.html and select Open with Live Server (starts a local server at http://127.0.0.1:5500/index.html).

3. Open Command Prompt (Win + R → cmd) and launch an isolated Chrome testing window with CORS disabled:
DOS
start chrome --user-data-dir="C:\ChromeDevSession" --disable-web-security
(If start chrome is not recognized, run "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="C:\ChromeDevSession" --disable-web-security instead.)

4. Paste http://127.0.0.1:5501/index.html into the address bar of that new Chrome window.

### How to Test All 3 User Roles
## Student Role (student/student_dashboard.html)
1. Login Credentials:
- Username: A16CS4016
- Password: 201608M10112

2. Expected Behavior:
- Authenticates via entity=authentication and checks auth-admin.php (returns non-admin).
- Automatically redirects to student/student_dashboard.html with Role: Student.
- Displays My Academic Overview, Today’s Schedule, My Timetable / Faculty Timetable, Courses, and Venues.

## Admin Role (admin/admin_dashboard.html)
1. Login Credentials:
- Username: 12085
- Password: S808323

2. Expected Behavior:
- Authenticates 12085 via entity=authentication, then passes the session_id to auth-admin.php.
- Because 12085 holds administrative privileges on the live TTMS server, auth-admin.php returns an elevated Admin session_id and automatically routes to admin/admin_dashboard.html with Role: Admin.
- Displays Faculty of Computing Overview, Clash Detection Status, Room & Time-Slot Utilization, and faculty-wide tables.

## Lecturer Role (lecturer/lecturer_dashboard.html)
Because test account 12085 (S808323) is registered with Admin privileges on UTM's live TTMS server, logging in normally with 12085 automatically elevates the session to Admin. To test the Lecturer dashboard interface:

1. Log in first using 12085 / S808323 so you have a valid live session_id.

2. Open Chrome DevTools (F12) → Console tab (type allow pasting and press Enter if Chrome prompts you).

3. Run the following snippet to switch the active session role from Admin to Lecturer(type in Chrome console tab):
JavaScript
const s = JSON.parse(sessionStorage.getItem("ttms_session"));
s.userRole = "Lecturer";
sessionStorage.setItem("ttms_session", JSON.stringify(s));
sessionStorage.setItem("userRole", "Lecturer");
window.location.href = "../lecturer/lecturer_dashboard.html";
Expected Behavior:

4. Loads lecturer/lecturer_dashboard.html with Role: Lecturer and fetches personal teaching courses via entity=pensyarah_subjek.

### Alternative Way to Switch from Admin to Lecturer (Via Application Tab)

1. Press **`F12`** to open Chrome DevTools and click the **Application** tab at the top.
2. In the left sidebar under **Storage**, expand **Session Storage** and click `http://127.0.0.1:5500`.
3. Double-click the **Value** column for both keys below and change `"Admin"` to `"Lecturer"`:
   * **`userRole`:** Change `Admin` to `Lecturer`
   * **`ttms_session`:** Change `"userRole":"Admin"` to `"userRole":"Lecturer"`
4. Press **`Enter`** to save each edit.
5. Change the URL path in the address bar from `admin/admin_dashboard.html` to `lecturer/lecturer_dashboard.html` (or refresh the page after updating the URL).



## Basic Timetable Viewer Feature

In addition to the full dashboards, the system features a dedicated, mobile-first **Basic Timetable Viewer** (`timetable.html`) designed to replicate the clean, day-focused UI of a native mobile calendar app. This page fulfills the case study requirement for personal timetable viewing using the live TTMS JSON service.

### How to Access
1. Log in using any valid Student or Lecturer account.
2. Open the side navigation drawer (hamburger menu) or use the "Quick Access" tiles on the dashboard.
3. Click **Basic Timetable**.
4. The app will automatically navigate to `timetable.html`.

## Key Features

* **Role-Based Dashboards:** Dedicated views for **Student**, **Lecturer**, and **Admin** users (`student/student_dashboard.html`, `lecturer/lecturer_dashboard.html`, and `admin/admin_dashboard.html`), showing role-appropriate announcements, overviews, and quick navigation tiles.
* **Student Overview:** Displays registered courses, total credit hours, an expandable registered course list, and a schedule card leading to the full timetable.
* **Lecturer & Admin Overviews:** Show session counts, venue counts, course counts, next scheduled class (for lecturers), and room utilization / clash status (for admins).
* **Timetable List & Calendar Views:** Switch between **List View** (day grouping across Sunday–Saturday, merged consecutive time slots, day filter, and search) and **Calendar View** (monthly calendar with class indicators, date selection, search filtering, and a daily class timeline).
* **Sesi & Semester, Courses, and Venues:** Browse academic sessions/semesters, search courses by session/semester and keyword, and filter venues by faculty (`FSKSM`, `FS`, `FKE`, `FKM`, `FKA`, `FABU`, `FM`, or `ALL`).
* **Consistent Mobile Shell:** Keeps the navigation drawer contained inside the mobile frame with a fixed top bar, sub-navbar, and bottom bar while allowing long content to scroll cleanly.
* **Resource Utilization Module (Admin Only):** Dedicated **Room Utilization** (UC012) and **Time-Slot Utilization** (UC013) pages using live TTMS `ruang` and `jadual_ruang` JSON data, with Google Charts visualization for time-slot occupancy, room timetable drill-down, `sessionStorage` caching (15 min), and full Loading / No Data / Error states.

## How to Access & Use
1. Log in through the login flow so session details (`ttms_session` and/or `userRole`) are stored in `sessionStorage`.
2. Open the slide-out navigation drawer (hamburger icon) or use the dashboard quick-access tiles to switch between **My Dashboard**, **Timetable**, **Sesi & Semester**, **Courses**, and **Venues**.
3. On the **Timetable** page, filter by day or search keyword, or click the view toggle button to switch between **List View** and **Calendar View**.

### Technical Functions (`timetable.js`)
The `timetable.js` file contains a standalone Vue 3 application. Here is a breakdown of its core functions:

| Function/Method | Description |
| :--- | :--- |
| `mergeSlots(rawSlots, courseNameLookup)` | **Core Data Processor:** Takes the flat JSON array of time slots (e.g., Slot 1, Slot 2) from the TTMS API and merges consecutive hours into a single visual block (e.g., "8:00 AM - 9:50 AM"). |
| `fetchLiveTimetable()` | **AJAX Fetch:** Retrieves live JSON data. It checks the user's role and fetches either the personal timetable (via `pelajar_subjek` / `pensyarah_subjek`) or the faculty timetable (via `jadual_subjek`). |
| `setScope(scope)` | **Toggle:** Switches the view between "personal" and "faculty" schedules and triggers a re-fetch of the data. |
| `filteredClasses` (Computed) | **Day Filter:** Automatically filters the fetched timetable array to only display classes where `slot.hari === selectedDay`. |
| `goBack()` | **Routing:** Safely redirects the user back to their respective dashboard (`student_dashboard.html` or `lecturer_dashboard.html`) based on their session role. |