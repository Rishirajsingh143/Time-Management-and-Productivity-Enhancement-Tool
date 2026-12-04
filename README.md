# Cadence

A full-stack time tracking and productivity web app built with plain HTML, CSS, vanilla JavaScript (ES modules), and a Java 21 + JDBC + MySQL backend.

No frontend frameworks or build tools are required. Everything runs directly with a static file server and the included Java REST server.

---

## Features

- **Landing & Auth Flow:** Product overview, login, registration with password strength checks, forgot-password flow, and role-based route protection (`USER` / `ADMIN`).
- **User Workspace (`pages/user/`):**
  - **Overview:** Daily/weekly summary, persistent live timer, weekly target chart, today's timeline, and a 30-day activity heatmap.
  - **Track Time:** Live timer (persists across refresh), manual entry with overlap detection, and a 25/5 Pomodoro timer.
  - **Timesheet:** Filter by date range/category/search, group by day or category, bulk delete, and export to CSV.
  - **Insights & Suggestions:** Category breakdown, peak focus hours, score formula breakdown, and rule-based tips.
  - **Goals & Profile:** Daily/weekly category goals, streak tracking, password updates, and preferences.
- **Admin Workspace (`pages/admin/`):**
  - **Overview:** Organization metrics, 14-day hours trend, top performers leaderboard, and recent activity.
  - **Users:** Full CRUD with search, role/status filters, and a detail drawer showing each user's recent entries.
  - **Productivity Settings:** Configure daily/weekly targets, overtime thresholds, break intervals, productive categories, and score weights.
  - **Integrations, Reports & Activity Log:** Toggle integrations, export/print organization reports, and inspect the audit trail.

---

## Tech Stack

- **Frontend:** HTML5, CSS3 (custom design tokens + light/dark mode), Vanilla JS (ES Modules), Chart.js, Lucide Icons
- **Backend:** Java 21 (`com.sun.net.httpserver.HttpServer`), JDBC (`mysql-connector-j-8.4.0.jar`), `PBKDF2WithHmacSHA256` password hashing
- **Database:** MySQL / MariaDB (tested on XAMPP MariaDB 10.4)

---

## Project Structure

```text
Time Management/
├── index.html                          # Landing page
├── README.md
├── .gitignore
├── Cadence-Review-2-Presentation.pdf   # Project presentation slides
├── assets/
│   └── favicon.svg
├── backend/
│   ├── schema.sql                      # MySQL database + 9 tables
│   ├── lib/
│   │   └── mysql-connector-j-8.4.0.jar
│   └── src/com/cadence/
│       ├── DBConnection.java           # JDBC connection helper
│       ├── JsonUtil.java               # Lightweight JSON parser/serializer
│       ├── PasswordUtil.java           # PBKDF2WithHmacSHA256 hashing & verification
│       ├── SeedData.java               # Seeds initial demo data if DB is empty
│       └── Server.java                 # REST API server (port 8080) with 401/403 guards
├── css/
│   ├── variables.css           # Colors, typography, spacing, dark theme
│   ├── base.css                # Reset, utilities, print styles
│   ├── components.css          # Buttons, inputs, cards, modals, tables
│   ├── landing.css
│   ├── auth.css
│   └── dashboard.css
├── js/
│   ├── core/                   # api.js, auth.js, storage.js, theme.js, toast.js, modal.js, utils.js, validators.js
│   ├── components/             # sidebar.js, topbar.js, charts.js, table.js, palette.js, tour.js, shell.js
│   ├── data/seed.js            # Local fallback seed data (used when USE_REAL_API = false)
│   └── pages/                  # Page-level controllers
└── pages/
    ├── auth/                   # login, register, forgot-password, access-denied, 404
    ├── user/                   # overview, track, timesheet, insights, suggestions, goals, profile
    └── admin/                  # overview, users, settings, integrations, reports, activity-log
```

---

## How to Run Locally

### 1. Start MySQL & Import Schema

Start **MySQL** in XAMPP (or your local MySQL service), then run:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root < backend\schema.sql
```

*(If your MySQL `root` user has a password, set `CADENCE_DB_USER` and `CADENCE_DB_PASS` environment variables before starting the Java server.)*

### 2. Compile & Start the Java Backend

```powershell
javac -cp "backend\lib\mysql-connector-j-8.4.0.jar" -d "backend\out" backend\src\com\cadence\*.java
java -cp "backend\out;backend\lib\mysql-connector-j-8.4.0.jar" com.cadence.Server
```

On first run, `SeedData` automatically populates `cadence_db` with 12 users, 170+ time entries across 30 days, suggestions, goals, integrations, and activity logs.

Verify the server is up at `http://localhost:8080/api/health`.

### 3. Start the Frontend

Open the folder in VS Code and launch **Live Server**, or run:

```powershell
python -m http.server 5500
```

Then open `http://127.0.0.1:5500/index.html`.

> **Tip:** To run the frontend standalone without the Java backend (using `localStorage` instead), set `USE_REAL_API = false` in `js/core/api.js`.

---

## Demo Accounts

You can also click **Fill demo credentials** on the login page.

| Role | Email | Password |
|---|---|---|
| User | `user@cadence.app` | `User@123` |
| Admin | `admin@cadence.app` | `Admin@123` |

---

## API Endpoints

All frontend requests go through `js/core/api.js` and map to the Java backend routes below:

| Method & Endpoint | Description | MySQL Table(s) |
|---|---|---|
| `POST /api/auth/login` | Authenticate user & issue session token | `users`, `sessions` |
| `POST /api/auth/register` | Register a new `USER` account | `users`, `sessions`, `activity_log` |
| `POST /api/auth/logout` | Invalidate active session token | `sessions` |
| `GET / POST /api/users` | List or create users | `users`, `activity_log` |
| `PUT / DELETE /api/users/:id` | Update or remove a user | `users`, `activity_log` |
| `GET / POST /api/time-entries` | Query (with filters) or log time entries | `time_entries` |
| `PUT / DELETE /api/time-entries/:id` | Edit or delete a time entry | `time_entries` |
| `GET /api/insights/summary` | Productivity score & target breakdown | `time_entries`, `settings` |
| `GET /api/insights/category-breakdown` | Minutes grouped by category | `time_entries` |
| `GET /api/insights/daily-hours` | Hours logged per date | `time_entries` |
| `GET /api/insights/best-hours` | Hourly productivity distribution | `time_entries` |
| `GET /api/suggestions` | Fetch user suggestions | `suggestions` |
| `PUT /api/suggestions/:id/status` | Update suggestion status | `suggestions` |
| `GET / POST /api/goals` | List or create goals | `goals` |
| `PUT / DELETE /api/goals/:id` | Update or delete a goal | `goals` |
| `GET / PUT /api/settings` | Read or update admin productivity rules | `settings`, `activity_log` |
| `GET /api/integrations` | List connected tools | `integrations` |
| `PUT /api/integrations/:id` | Connect, disconnect, or sync an integration | `integrations`, `activity_log` |
| `GET /api/notifications` | Fetch user notifications | `notifications` |
| `PUT /api/notifications/:id/read` | Mark notification as read | `notifications` |
| `GET /api/activity-log` | Fetch admin audit log | `activity_log` |
| `GET /api/reports/summary` | Organization-wide report & member scores | `users`, `time_entries`, `settings` |
# Time-Management-and-Productivity-Enhancement-Tool
# Time-Management-and-Productivity-Enhancement-Tool
