package com.cadence;

import java.sql.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Seeds cadence_db with initial Indian demo data if users table is empty.
 */
public final class SeedData {
    private SeedData() {}

    public static void seedIfEmpty() throws SQLException {
        try (Connection conn = DBConnection.getConnection()) {
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM users")) {
                if (rs.next() && rs.getInt(1) > 0) return;
            }

            conn.setAutoCommit(false);
            try {
                seedUsers(conn);
                seedTimeEntries(conn);
                seedSuggestions(conn);
                seedGoals(conn);
                seedSettings(conn);
                seedIntegrations(conn);
                seedNotifications(conn);
                seedActivityLog(conn);
                conn.commit();
                System.out.println("[SeedData] Seeded cadence_db with initial Indian demo dataset.");
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    private static String daysAgo(int n) {
        return LocalDate.now().minusDays(n).toString();
    }

    private static String hoursAgo(double h) {
        return Instant.now().minus((long) (h * 60), ChronoUnit.MINUTES).toString();
    }

    private static void seedUsers(Connection conn) throws SQLException {
        String sql = "INSERT INTO users (id, name, email, password, role, status, daily_target, last_active, created_at) VALUES (?,?,?,?,?,?,?,?,?)";
        String adminHash = PasswordUtil.hash("Admin@123");
        String userHash = PasswordUtil.hash("User@123");
        Object[][] rows = {
            {"u-admin-1", "Ananya Deshmukh", "admin@cadence.app", adminHash, "ADMIN", "Active", 6.0, hoursAgo(0.3), daysAgo(60)},
            {"u-1", "Aarav Sharma", "user@cadence.app", userHash, "USER", "Active", 6.0, hoursAgo(0.5), daysAgo(45)},
            {"u-2", "Diya Kulkarni", "diya.k@cadence.app", userHash, "USER", "Active", 7.0, hoursAgo(1.2), daysAgo(40)},
            {"u-3", "Rohan Verma", "rohan.v@cadence.app", userHash, "USER", "Active", 6.0, hoursAgo(2), daysAgo(38)},
            {"u-4", "Ishita Nair", "ishita.n@cadence.app", userHash, "USER", "Active", 6.0, hoursAgo(4), daysAgo(35)},
            {"u-5", "Kabir Mehta", "kabir.m@cadence.app", userHash, "USER", "Active", 8.0, hoursAgo(5), daysAgo(33)},
            {"u-6", "Sneha Iyer", "sneha.i@cadence.app", userHash, "USER", "Active", 5.0, hoursAgo(9), daysAgo(30)},
            {"u-7", "Vikram Joshi", "vikram.j@cadence.app", userHash, "USER", "Inactive", 6.0, hoursAgo(72), daysAgo(29)},
            {"u-8", "Meera Chatterjee", "meera.c@cadence.app", userHash, "USER", "Active", 6.0, hoursAgo(3), daysAgo(25)},
            {"u-9", "Arjun Reddy", "arjun.r@cadence.app", userHash, "USER", "Active", 7.0, hoursAgo(6), daysAgo(22)},
            {"u-10", "Priya Malhotra", "priya.m@cadence.app", userHash, "USER", "Active", 6.0, hoursAgo(11), daysAgo(18)},
            {"u-11", "Siddharth Rao", "siddharth.r@cadence.app", userHash, "USER", "Inactive", 6.0, hoursAgo(96), daysAgo(15)},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Object[] r : rows) {
                ps.setString(1, (String) r[0]);
                ps.setString(2, (String) r[1]);
                ps.setString(3, (String) r[2]);
                ps.setString(4, (String) r[3]);
                ps.setString(5, (String) r[4]);
                ps.setString(6, (String) r[5]);
                ps.setDouble(7, (Double) r[6]);
                ps.setString(8, (String) r[7]);
                ps.setString(9, (String) r[8]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void seedTimeEntries(Connection conn) throws SQLException {
        String[][] templates = {
            {"System Architecture Notes", "Study", "08:30", "10:15", "105"},
            {"API Integration & Testing", "Work", "10:30", "12:30", "120"},
            {"Afternoon Run & Mobility", "Exercise", "13:15", "14:00", "45"},
            {"Algorithms Problem Set", "Study", "14:30", "16:15", "105"},
            {"Client Sprint Review", "Work", "16:30", "17:45", "75"},
            {"Reading & Journaling", "Personal", "19:00", "19:45", "45"},
            {"Inbox Zero & Admin", "Other", "20:00", "20:30", "30"},
        };

        String sql = "INSERT INTO time_entries (id, user_id, task, category, entry_date, start_time, end_time, duration_minutes, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)";
        int seq = 1;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (int day = 0; day < 30; day++) {
                String date = daysAgo(day);
                int count = (day == 0) ? 3 : (day % 4 == 0 ? 2 : 3);
                for (int j = 0; j < count; j++) {
                    String[] tpl = templates[(day + j * 2) % templates.length];
                    ps.setString(1, "te-" + (seq++));
                    ps.setString(2, "u-1");
                    ps.setString(3, tpl[0]);
                    ps.setString(4, tpl[1]);
                    ps.setString(5, date);
                    ps.setString(6, tpl[2]);
                    ps.setString(7, tpl[3]);
                    ps.setInt(8, Integer.parseInt(tpl[4]));
                    ps.setString(9, day == 0 ? "Deep focus block" : "");
                    ps.setString(10, date + "T" + tpl[3] + ":00");
                    ps.addBatch();
                }
            }
            for (int uIdx = 2; uIdx <= 11; uIdx++) {
                String uid = "u-" + uIdx;
                for (int k = 0; k < 9; k++) {
                    int day = (k * 3 + uIdx) % 28;
                    String date = daysAgo(day);
                    String[] tpl = templates[(uIdx + k) % templates.length];
                    ps.setString(1, "te-" + (seq++));
                    ps.setString(2, uid);
                    ps.setString(3, tpl[0]);
                    ps.setString(4, tpl[1]);
                    ps.setString(5, date);
                    ps.setString(6, tpl[2]);
                    ps.setString(7, tpl[3]);
                    ps.setInt(8, Integer.parseInt(tpl[4]));
                    ps.setString(9, "");
                    ps.setString(10, date + "T" + tpl[3] + ":00");
                    ps.addBatch();
                }
            }
            ps.executeBatch();
        }
    }

    private static void seedSuggestions(Connection conn) throws SQLException {
        String sql = "INSERT INTO suggestions (id, user_id, title, reason, priority, status) VALUES (?,?,?,?,?,?)";
        String[][] rows = {
            {"sug-1", "u-1", "Protect 9:00 AM–12:00 PM for deep Study/Work", "Based on last 7 days: 68% of high-output sessions happened before noon", "High", "Pending"},
            {"sug-2", "u-1", "Schedule a 10m break after 90m focus blocks", "Detected 4 sessions exceeding your 90m break interval", "Medium", "In progress"},
            {"sug-3", "u-1", "Batch Other/Admin tasks into a single 30m slot", "Context switching reduced your afternoon score by 9%", "Medium", "Followed"},
            {"sug-4", "u-1", "Add 30m Exercise on Tuesdays and Thursdays", "Days with Exercise logged show +14% higher evening focus", "Low", "Pending"},
            {"sug-5", "u-1", "Wrap up work before 8:30 PM to protect sleep", "Late sessions logged on 3 days this month", "High", "Pending"},
            {"sug-6", "u-1", "Use Pomodoro 25/5 for Algorithms Problem Set", "Helps maintain momentum on multi-hour Study blocks", "Medium", "Followed"},
            {"sug-7", "u-1", "Set a weekly target of 12h for Study", "You averaged 10.4h/week over the past 30 days", "Low", "Pending"},
            {"sug-8", "u-1", "Review weekly Timesheet every Friday at 5 PM", "Keeps categorization accuracy above 95%", "Low", "Dismissed"},
            {"sug-9", "u-1", "Silence Slack notifications during morning sprints", "Reduces unplanned interruptions by ~25m/day", "High", "In progress"},
            {"sug-10", "u-1", "Start your day with your hardest 45m task", "Morning completion rate is 2.1x higher than evening", "Medium", "Followed"},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (String[] r : rows) {
                for (int i = 0; i < 6; i++) ps.setString(i + 1, r[i]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void seedGoals(Connection conn) throws SQLException {
        String sql = "INSERT INTO goals (id, user_id, title, category, period, target_hours) VALUES (?,?,?,?,?,?)";
        Object[][] rows = {
            {"g-1", "u-1", "Deep Study Hours", "Study", "Weekly", 14.0},
            {"g-2", "u-1", "Focused Work Output", "Work", "Weekly", 18.0},
            {"g-3", "u-1", "Daily Movement", "Exercise", "Daily", 1.0},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Object[] r : rows) {
                ps.setString(1, (String) r[0]);
                ps.setString(2, (String) r[1]);
                ps.setString(3, (String) r[2]);
                ps.setString(4, (String) r[3]);
                ps.setString(5, (String) r[4]);
                ps.setDouble(6, (Double) r[5]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void seedSettings(Connection conn) throws SQLException {
        String sql = "INSERT INTO settings (id, daily_target_hours, weekly_target_hours, overtime_limit_hours, min_break_interval_minutes, idle_timeout_minutes, productive_categories, unproductive_categories, hours_weight, category_weight) VALUES (1,6,36,9,90,15,'Study,Work,Exercise','Personal,Other',60,40)";
        try (Statement st = conn.createStatement()) {
            st.executeUpdate(sql);
        }
    }

    private static void seedIntegrations(Connection conn) throws SQLException {
        String sql = "INSERT INTO integrations (id, name, description, connected, last_synced) VALUES (?,?,?,?,?)";
        Object[][] rows = {
            {"int-gcal", "Google Calendar", "Two-way sync for scheduled focus blocks and meetings.", 1, hoursAgo(0.4)},
            {"int-trello", "Trello", "Import board cards directly into your quick-start task picker.", 1, hoursAgo(2.1)},
            {"int-slack", "Slack", "Automatically set status to Focusing when your timer runs.", 0, null},
            {"int-jira", "Jira", "Push logged Work hours to sprint issue worklogs.", 0, null},
            {"int-github", "GitHub", "Link commits and PR reviews to time entries automatically.", 1, hoursAgo(1.0)},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Object[] r : rows) {
                ps.setString(1, (String) r[0]);
                ps.setString(2, (String) r[1]);
                ps.setString(3, (String) r[2]);
                ps.setInt(4, (Integer) r[3]);
                ps.setString(5, (String) r[4]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void seedNotifications(Connection conn) throws SQLException {
        String sql = "INSERT INTO notifications (id, user_id, title, body, is_read, created_at) VALUES (?,?,?,?,?,?)";
        Object[][] rows = {
            {"n-1", "u-1", "6-day focus streak!", "You hit your daily goal 6 days in a row.", 0, hoursAgo(1)},
            {"n-2", "u-1", "New productivity insight", "Your best focus window this week is 9 AM – 12 PM.", 0, hoursAgo(5)},
            {"n-3", "u-1", "Weekly report ready", "Review your category breakdown in Insights.", 1, hoursAgo(24)},
            {"n-4", "u-admin-1", "System health nominal", "All 3 active integrations synced cleanly.", 0, hoursAgo(2)},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Object[] r : rows) {
                ps.setString(1, (String) r[0]);
                ps.setString(2, (String) r[1]);
                ps.setString(3, (String) r[2]);
                ps.setString(4, (String) r[3]);
                ps.setInt(5, (Integer) r[4]);
                ps.setString(6, (String) r[5]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void seedActivityLog(Connection conn) throws SQLException {
        String sql = "INSERT INTO activity_log (id, actor, action, target, timestamp) VALUES (?,?,?,?,?)";
        String[][] actions = {
            {"SETTINGS_UPDATE", "Productivity Score weights (60/40)", "Ananya Deshmukh"},
            {"USER_UPDATED", "Kabir Mehta daily target -> 8h", "Ananya Deshmukh"},
            {"INTEGRATION_SYNC", "Google Calendar synced", "System"},
            {"USER_CREATED", "Siddharth Rao invited to workspace", "Ananya Deshmukh"},
            {"REPORT_EXPORT", "Monthly organization CSV exported", "Ananya Deshmukh"},
        };
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (int i = 0; i < 20; i++) {
                String[] pick = actions[i % actions.length];
                ps.setString(1, "log-" + (i + 1));
                ps.setString(2, pick[2]);
                ps.setString(3, pick[0]);
                ps.setString(4, pick[1]);
                ps.setString(5, hoursAgo(i * 3 + 0.5));
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }
}
