package com.cadence;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.Executors;

/**
 * Cadence Java 21 + JDBC + MySQL REST API Server on port 8080.
 */
public final class Server {
    private static final int PORT = 8080;

    public static void main(String[] args) throws Exception {
        SeedData.seedIfEmpty();

        HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 0);
        server.createContext("/api/", Server::handleApi);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("Cadence REST API Server listening on http://localhost:" + PORT);
    }

    private static void handleApi(HttpExchange ex) throws IOException {
        addCors(ex);
        if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
            ex.sendResponseHeaders(204, -1);
            ex.close();
            return;
        }

        String path = ex.getRequestURI().getPath();
        String method = ex.getRequestMethod().toUpperCase();
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());

        try {
            if (path.equals("/api/health")) {
                sendJson(ex, 200, Map.of("status", "ok", "database", "mysql"));
                return;
            }
            if (path.equals("/api/auth/login") && method.equals("POST")) { handleLogin(ex); return; }
            if (path.equals("/api/auth/register") && method.equals("POST")) { handleRegister(ex); return; }
            if (path.equals("/api/auth/logout") && method.equals("POST")) { handleLogout(ex); return; }

            // Enforce Bearer session authentication on all protected routes
            Map<String, String> authUser = authenticate(ex);
            if (authUser == null) {
                sendJson(ex, 401, Map.of("message", "Authentication required."));
                return;
            }
            boolean isAdmin = "ADMIN".equals(authUser.get("role"));
            String callerId = authUser.get("id");

            if (path.equals("/api/users") && method.equals("GET")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleGetUsers(ex); return;
            }
            if (path.equals("/api/users") && method.equals("POST")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleCreateUser(ex); return;
            }
            if (path.startsWith("/api/users/") && method.equals("PUT")) {
                String targetId = path.substring("/api/users/".length());
                if (!isAdmin && !callerId.equals(targetId)) { sendJson(ex, 403, Map.of("message", "Forbidden.")); return; }
                handleUpdateUser(ex, targetId); return;
            }
            if (path.startsWith("/api/users/") && method.equals("DELETE")) {
                String targetId = path.substring("/api/users/".length());
                if (!isAdmin && !callerId.equals(targetId)) { sendJson(ex, 403, Map.of("message", "Forbidden.")); return; }
                handleDeleteUser(ex, targetId); return;
            }

            if (path.equals("/api/time-entries") && method.equals("GET")) { handleGetEntries(ex, query); return; }
            if (path.equals("/api/time-entries") && method.equals("POST")) { handleCreateEntry(ex); return; }
            if (path.startsWith("/api/time-entries/") && method.equals("PUT")) { handleUpdateEntry(ex, path.substring("/api/time-entries/".length())); return; }
            if (path.startsWith("/api/time-entries/") && method.equals("DELETE")) { handleDeleteEntry(ex, path.substring("/api/time-entries/".length())); return; }

            if (path.equals("/api/insights/summary") && method.equals("GET")) { handleInsightsSummary(ex, query); return; }
            if (path.equals("/api/insights/category-breakdown") && method.equals("GET")) { handleCategoryBreakdown(ex, query); return; }
            if (path.equals("/api/insights/daily-hours") && method.equals("GET")) { handleDailyHours(ex, query); return; }
            if (path.equals("/api/insights/best-hours") && method.equals("GET")) { handleBestHours(ex, query); return; }

            if (path.equals("/api/suggestions") && method.equals("GET")) { handleGetSuggestions(ex, query); return; }
            if (path.startsWith("/api/suggestions/") && path.endsWith("/status") && method.equals("PUT")) {
                String id = path.substring("/api/suggestions/".length(), path.length() - "/status".length());
                handleUpdateSuggestion(ex, id);
                return;
            }

            if (path.equals("/api/goals") && method.equals("GET")) { handleGetGoals(ex, query); return; }
            if (path.equals("/api/goals") && method.equals("POST")) { handleCreateGoal(ex); return; }
            if (path.startsWith("/api/goals/") && method.equals("PUT")) { handleUpdateGoal(ex, path.substring("/api/goals/".length())); return; }
            if (path.startsWith("/api/goals/") && method.equals("DELETE")) { handleDeleteGoal(ex, path.substring("/api/goals/".length())); return; }

            if (path.equals("/api/settings") && method.equals("GET")) { handleGetSettings(ex); return; }
            if (path.equals("/api/settings") && method.equals("PUT")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleUpdateSettings(ex); return;
            }

            if (path.equals("/api/integrations") && method.equals("GET")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleGetIntegrations(ex); return;
            }
            if (path.startsWith("/api/integrations/") && method.equals("PUT")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleUpdateIntegration(ex, path.substring("/api/integrations/".length())); return;
            }

            if (path.equals("/api/notifications") && method.equals("GET")) { handleGetNotifications(ex, query); return; }
            if (path.equals("/api/notifications/read-all") && method.equals("PUT")) { handleReadAllNotifications(ex, query); return; }
            if (path.startsWith("/api/notifications/") && path.endsWith("/read") && method.equals("PUT")) {
                String id = path.substring("/api/notifications/".length(), path.length() - "/read".length());
                handleReadNotification(ex, id);
                return;
            }

            if (path.equals("/api/activity-log") && method.equals("GET")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleGetActivityLog(ex); return;
            }
            if (path.equals("/api/reports/summary") && method.equals("GET")) {
                if (!isAdmin) { sendJson(ex, 403, Map.of("message", "Admin access required.")); return; }
                handleReportsSummary(ex, query); return;
            }

            sendJson(ex, 404, Map.of("message", "Endpoint not found: " + path));
        } catch (IllegalArgumentException bad) {
            sendJson(ex, 400, Map.of("message", bad.getMessage()));
        } catch (Exception err) {
            err.printStackTrace();
            sendJson(ex, 500, Map.of("message", err.getMessage() == null ? "Internal server error" : err.getMessage()));
        }
    }

    // =========================================================================
    // AUTH
    // =========================================================================

    private static void handleLogin(HttpExchange ex) throws Exception {
        Map<String, Object> body = readJsonBody(ex);
        String email = str(body.get("email")).trim().toLowerCase();
        String password = str(body.get("password"));
        String role = str(body.get("role"));

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE LOWER(email) = ?")) {
            ps.setString(1, email);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next() || !PasswordUtil.verify(password, rs.getString("password"))) {
                    sendJson(ex, 401, Map.of("message", "Invalid email or password."));
                    return;
                }
                String actualRole = rs.getString("role");
                if (!role.isEmpty() && !actualRole.equals(role)) {
                    sendJson(ex, 403, Map.of("message", "This account does not have " + role + " access."));
                    return;
                }
                if ("Inactive".equals(rs.getString("status"))) {
                    sendJson(ex, 403, Map.of("message", "Your account is inactive. Contact an administrator."));
                    return;
                }

                Map<String, Object> user = mapUser(rs);
                String uid = (String) user.get("id");
                String now = Instant.now().toString();
                try (PreparedStatement up = conn.prepareStatement("UPDATE users SET last_active = ? WHERE id = ?")) {
                    up.setString(1, now);
                    up.setString(2, uid);
                    up.executeUpdate();
                }
                user.put("lastActive", now);

                String token = "cadence-" + uid + "-" + UUID.randomUUID();
                try (PreparedStatement sp = conn.prepareStatement("INSERT INTO sessions (token, user_id) VALUES (?, ?)")) {
                    sp.setString(1, token);
                    sp.setString(2, uid);
                    sp.executeUpdate();
                }
                sendJson(ex, 200, Map.of("token", token, "user", user));
            }
        }
    }

    private static void handleRegister(HttpExchange ex) throws Exception {
        Map<String, Object> body = readJsonBody(ex);
        String name = str(body.get("name")).trim();
        String email = str(body.get("email")).trim().toLowerCase();
        String password = str(body.get("password"));
        if (name.isEmpty() || email.isEmpty() || password.isEmpty()) {
            throw new IllegalArgumentException("Name, email, and password are required.");
        }

        try (Connection conn = DBConnection.getConnection()) {
            try (PreparedStatement chk = conn.prepareStatement("SELECT id FROM users WHERE LOWER(email) = ?")) {
                chk.setString(1, email);
                if (chk.executeQuery().next()) {
                    sendJson(ex, 400, Map.of("message", "An account with this email already exists."));
                    return;
                }
            }
            String id = "u-" + System.currentTimeMillis();
            String now = Instant.now().toString();
            String today = LocalDate.now().toString();
            try (PreparedStatement ins = conn.prepareStatement(
                "INSERT INTO users (id, name, email, password, role, status, daily_target, last_active, created_at) VALUES (?,?,?,?,?,?,?,?,?)")) {
                ins.setString(1, id);
                ins.setString(2, name);
                ins.setString(3, email);
                ins.setString(4, PasswordUtil.hash(password));
                ins.setString(5, "USER");
                ins.setString(6, "Active");
                ins.setDouble(7, 6.0);
                ins.setString(8, now);
                ins.setString(9, today);
                ins.executeUpdate();
            }
            appendLog(conn, name, "USER_REGISTERED", email + " joined Cadence");
            String token = "cadence-" + id + "-" + UUID.randomUUID();
            try (PreparedStatement sp = conn.prepareStatement("INSERT INTO sessions (token, user_id) VALUES (?, ?)")) {
                sp.setString(1, token);
                sp.setString(2, id);
                sp.executeUpdate();
            }
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("id", id);
            user.put("name", name);
            user.put("email", email);
            user.put("role", "USER");
            user.put("status", "Active");
            user.put("dailyTarget", 6.0);
            user.put("lastActive", now);
            user.put("createdAt", today);
            sendJson(ex, 201, Map.of("token", token, "user", user));
        }
    }

    private static void handleLogout(HttpExchange ex) throws Exception {
        String token = extractBearerToken(ex);
        if (!token.isEmpty()) {
            try (Connection conn = DBConnection.getConnection();
                 PreparedStatement ps = conn.prepareStatement("DELETE FROM sessions WHERE token = ?")) {
                ps.setString(1, token);
                ps.executeUpdate();
            }
        }
        sendJson(ex, 200, Map.of("ok", true));
    }

    // =========================================================================
    // USERS
    // =========================================================================

    private static void handleGetUsers(HttpExchange ex) throws Exception {
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT * FROM users ORDER BY created_at DESC");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) list.add(mapUser(rs));
        }
        sendJson(ex, 200, list);
    }

    private static void handleCreateUser(HttpExchange ex) throws Exception {
        Map<String, Object> body = readJsonBody(ex);
        String name = str(body.get("name")).trim();
        String email = str(body.get("email")).trim().toLowerCase();
        String role = strOr(body.get("role"), "USER");
        String status = strOr(body.get("status"), "Active");
        double target = num(body.get("dailyTarget"), 6.0);
        String password = PasswordUtil.hash(strOr(body.get("password"), "User@123"));

        try (Connection conn = DBConnection.getConnection()) {
            try (PreparedStatement chk = conn.prepareStatement("SELECT id FROM users WHERE LOWER(email) = ?")) {
                chk.setString(1, email);
                if (chk.executeQuery().next()) {
                    sendJson(ex, 400, Map.of("message", "Email already in use."));
                    return;
                }
            }
            String id = "u-" + System.currentTimeMillis();
            String now = Instant.now().toString();
            String today = LocalDate.now().toString();
            try (PreparedStatement ins = conn.prepareStatement(
                "INSERT INTO users (id, name, email, password, role, status, daily_target, last_active, created_at) VALUES (?,?,?,?,?,?,?,?,?)")) {
                ins.setString(1, id);
                ins.setString(2, name);
                ins.setString(3, email);
                ins.setString(4, PasswordUtil.hash(password));
                ins.setString(5, role);
                ins.setString(6, status);
                ins.setDouble(7, target);
                ins.setString(8, now);
                ins.setString(9, today);
                ins.executeUpdate();
            }
            appendLog(conn, resolveActor(conn, ex), "USER_CREATED", "Created " + name + " (" + role + ")");
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("id", id); user.put("name", name); user.put("email", email);
            user.put("role", role); user.put("status", status); user.put("dailyTarget", target);
            user.put("lastActive", now); user.put("createdAt", today);
            sendJson(ex, 201, user);
        }
    }

    private static void handleUpdateUser(HttpExchange ex, String id) throws Exception {
        Map<String, Object> body = readJsonBody(ex);
        try (Connection conn = DBConnection.getConnection()) {
            Map<String, Object> existing = null;
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) existing = mapUserWithPassword(rs);
                }
            }
            if (existing == null) { sendJson(ex, 404, Map.of("message", "User not found.")); return; }

            String name = body.containsKey("name") ? str(body.get("name")) : (String) existing.get("name");
            String email = body.containsKey("email") ? str(body.get("email")).toLowerCase() : (String) existing.get("email");
            String role = body.containsKey("role") ? str(body.get("role")) : (String) existing.get("role");
            String status = body.containsKey("status") ? str(body.get("status")) : (String) existing.get("status");
            String password = body.containsKey("password") ? PasswordUtil.hash(str(body.get("password"))) : (String) existing.get("password");
            double target = body.containsKey("dailyTarget") ? num(body.get("dailyTarget"), 6.0) : (Double) existing.get("dailyTarget");

            try (PreparedStatement up = conn.prepareStatement(
                "UPDATE users SET name=?, email=?, password=?, role=?, status=?, daily_target=? WHERE id=?")) {
                up.setString(1, name); up.setString(2, email); up.setString(3, password);
                up.setString(4, role); up.setString(5, status); up.setDouble(6, target); up.setString(7, id);
                up.executeUpdate();
            }
            appendLog(conn, resolveActor(conn, ex), "USER_UPDATED", "Updated " + name);
            existing.remove("password");
            existing.put("name", name); existing.put("email", email); existing.put("role", role);
            existing.put("status", status); existing.put("dailyTarget", target);
            sendJson(ex, 200, existing);
        }
    }

    private static void handleDeleteUser(HttpExchange ex, String id) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            String targetName = null;
            try (PreparedStatement ps = conn.prepareStatement("SELECT name FROM users WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) { if (rs.next()) targetName = rs.getString(1); }
            }
            try (PreparedStatement del = conn.prepareStatement("DELETE FROM users WHERE id = ?")) {
                del.setString(1, id);
                del.executeUpdate();
            }
            if (targetName != null) appendLog(conn, resolveActor(conn, ex), "USER_DELETED", "Deleted " + targetName);
            sendJson(ex, 200, Map.of("deleted", id));
        }
    }

    // =========================================================================
    // TIME ENTRIES
    // =========================================================================

    private static List<Map<String, Object>> queryEntries(Connection conn, Map<String, String> q) throws SQLException {
        StringBuilder sql = new StringBuilder("SELECT * FROM time_entries WHERE 1=1");
        List<Object> params = new ArrayList<>();
        String userId = q.get("userId");
        String from = q.get("from");
        String to = q.get("to");
        String cat = q.get("category");
        if (userId != null && !userId.isEmpty() && !"All".equals(userId)) { sql.append(" AND user_id = ?"); params.add(userId); }
        if (from != null && !from.isEmpty()) { sql.append(" AND entry_date >= ?"); params.add(from); }
        if (to != null && !to.isEmpty()) { sql.append(" AND entry_date <= ?"); params.add(to); }
        if (cat != null && !cat.isEmpty() && !"All".equals(cat)) { sql.append(" AND category = ?"); params.add(cat); }
        sql.append(" ORDER BY entry_date DESC, start_time DESC");

        List<Map<String, Object>> list = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) ps.setObject(i + 1, params.get(i));
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapEntry(rs));
            }
        }
        return list;
    }

    private static void handleGetEntries(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            sendJson(ex, 200, queryEntries(conn, q));
        }
    }

    private static void handleCreateEntry(HttpExchange ex) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        String id = strOr(b.get("id"), "te-" + System.currentTimeMillis());
        String userId = str(b.get("userId"));
        String task = str(b.get("task"));
        String category = str(b.get("category"));
        String date = str(b.get("date"));
        String startTime = str(b.get("startTime"));
        String endTime = str(b.get("endTime"));
        int dur = (int) num(b.get("durationMinutes"), 30);
        String notes = str(b.get("notes"));
        String createdAt = strOr(b.get("createdAt"), Instant.now().toString());

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(
                 "INSERT INTO time_entries (id, user_id, task, category, entry_date, start_time, end_time, duration_minutes, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")) {
            ps.setString(1, id); ps.setString(2, userId); ps.setString(3, task);
            ps.setString(4, category); ps.setString(5, date); ps.setString(6, startTime);
            ps.setString(7, endTime); ps.setInt(8, dur); ps.setString(9, notes); ps.setString(10, createdAt);
            ps.executeUpdate();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id); out.put("userId", userId); out.put("task", task); out.put("category", category);
        out.put("date", date); out.put("startTime", startTime); out.put("endTime", endTime);
        out.put("durationMinutes", dur); out.put("notes", notes); out.put("createdAt", createdAt);
        sendJson(ex, 201, out);
    }

    private static void handleUpdateEntry(HttpExchange ex, String id) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        try (Connection conn = DBConnection.getConnection()) {
            Map<String, Object> cur = null;
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM time_entries WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) { if (rs.next()) cur = mapEntry(rs); }
            }
            if (cur == null) { sendJson(ex, 404, Map.of("message", "Time entry not found.")); return; }

            String task = b.containsKey("task") ? str(b.get("task")) : (String) cur.get("task");
            String cat = b.containsKey("category") ? str(b.get("category")) : (String) cur.get("category");
            String date = b.containsKey("date") ? str(b.get("date")) : (String) cur.get("date");
            String start = b.containsKey("startTime") ? str(b.get("startTime")) : (String) cur.get("startTime");
            String end = b.containsKey("endTime") ? str(b.get("endTime")) : (String) cur.get("endTime");
            int dur = b.containsKey("durationMinutes") ? (int) num(b.get("durationMinutes"), 30) : (Integer) cur.get("durationMinutes");
            String notes = b.containsKey("notes") ? str(b.get("notes")) : (String) cur.get("notes");

            try (PreparedStatement up = conn.prepareStatement(
                "UPDATE time_entries SET task=?, category=?, entry_date=?, start_time=?, end_time=?, duration_minutes=?, notes=? WHERE id=?")) {
                up.setString(1, task); up.setString(2, cat); up.setString(3, date);
                up.setString(4, start); up.setString(5, end); up.setInt(6, dur);
                up.setString(7, notes); up.setString(8, id);
                up.executeUpdate();
            }
            cur.put("task", task); cur.put("category", cat); cur.put("date", date);
            cur.put("startTime", start); cur.put("endTime", end); cur.put("durationMinutes", dur); cur.put("notes", notes);
            sendJson(ex, 200, cur);
        }
    }

    private static void handleDeleteEntry(HttpExchange ex, String id) throws Exception {
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM time_entries WHERE id = ?")) {
            ps.setString(1, id);
            ps.executeUpdate();
        }
        sendJson(ex, 200, Map.of("deleted", id));
    }

    // =========================================================================
    // INSIGHTS
    // =========================================================================

    private static void handleInsightsSummary(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            List<Map<String, Object>> entries = queryEntries(conn, q);
            Map<String, Object> settings = loadSettings(conn);
            int daysCount = (int) num(q.get("daysCount"), 7);
            sendJson(ex, 200, computeScore(entries, settings, daysCount));
        }
    }

    private static void handleCategoryBreakdown(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            List<Map<String, Object>> entries = queryEntries(conn, q);
            Map<String, Integer> map = new LinkedHashMap<>();
            for (var e : entries) {
                String c = (String) e.get("category");
                map.put(c, map.getOrDefault(c, 0) + (Integer) e.get("durationMinutes"));
            }
            sendJson(ex, 200, map);
        }
    }

    private static void handleDailyHours(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            List<Map<String, Object>> entries = queryEntries(conn, q);
            Map<String, Double> map = new LinkedHashMap<>();
            for (var e : entries) {
                String d = (String) e.get("date");
                map.put(d, map.getOrDefault(d, 0.0) + ((Integer) e.get("durationMinutes")) / 60.0);
            }
            sendJson(ex, 200, map);
        }
    }

    private static void handleBestHours(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            List<Map<String, Object>> entries = queryEntries(conn, q);
            List<Double> hours = new ArrayList<>(Collections.nCopies(24, 0.0));
            for (var e : entries) {
                String st = (String) e.get("startTime");
                int h = Integer.parseInt(st.split(":")[0]);
                if (h >= 0 && h < 24) hours.set(h, hours.get(h) + ((Integer) e.get("durationMinutes")) / 60.0);
            }
            sendJson(ex, 200, hours);
        }
    }

    // =========================================================================
    // SUGGESTIONS & GOALS
    // =========================================================================

    private static void handleGetSuggestions(HttpExchange ex, Map<String, String> q) throws Exception {
        String uid = q.get("userId");
        String sql = (uid != null && !uid.isEmpty())
            ? "SELECT * FROM suggestions WHERE user_id = ?"
            : "SELECT * FROM suggestions";
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            if (uid != null && !uid.isEmpty()) ps.setString(1, uid);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getString("id"));
                    m.put("userId", rs.getString("user_id"));
                    m.put("title", rs.getString("title"));
                    m.put("reason", rs.getString("reason"));
                    m.put("priority", rs.getString("priority"));
                    m.put("status", rs.getString("status"));
                    list.add(m);
                }
            }
        }
        sendJson(ex, 200, list);
    }

    private static void handleUpdateSuggestion(HttpExchange ex, String id) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        String status = str(b.get("status"));
        try (Connection conn = DBConnection.getConnection()) {
            try (PreparedStatement up = conn.prepareStatement("UPDATE suggestions SET status = ? WHERE id = ?")) {
                up.setString(1, status);
                up.setString(2, id);
                if (up.executeUpdate() == 0) { sendJson(ex, 404, Map.of("message", "Suggestion not found.")); return; }
            }
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM suggestions WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                    sendJson(ex, 200, Map.of(
                        "id", rs.getString("id"), "userId", rs.getString("user_id"),
                        "title", rs.getString("title"), "reason", rs.getString("reason"),
                        "priority", rs.getString("priority"), "status", rs.getString("status")
                    ));
                }
            }
        }
    }

    private static void handleGetGoals(HttpExchange ex, Map<String, String> q) throws Exception {
        String uid = q.get("userId");
        String sql = (uid != null && !uid.isEmpty()) ? "SELECT * FROM goals WHERE user_id = ?" : "SELECT * FROM goals";
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            if (uid != null && !uid.isEmpty()) ps.setString(1, uid);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapGoal(rs));
            }
        }
        sendJson(ex, 200, list);
    }

    private static void handleCreateGoal(HttpExchange ex) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        String id = "g-" + System.currentTimeMillis();
        String uid = str(b.get("userId"));
        String title = str(b.get("title"));
        String cat = str(b.get("category"));
        String period = str(b.get("period"));
        double target = num(b.get("targetHours"), 5.0);

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(
                 "INSERT INTO goals (id, user_id, title, category, period, target_hours) VALUES (?,?,?,?,?,?)")) {
            ps.setString(1, id); ps.setString(2, uid); ps.setString(3, title);
            ps.setString(4, cat); ps.setString(5, period); ps.setDouble(6, target);
            ps.executeUpdate();
        }
        sendJson(ex, 201, Map.of("id", id, "userId", uid, "title", title, "category", cat, "period", period, "targetHours", target));
    }

    private static void handleUpdateGoal(HttpExchange ex, String id) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        try (Connection conn = DBConnection.getConnection()) {
            try (PreparedStatement up = conn.prepareStatement(
                "UPDATE goals SET title=?, category=?, period=?, target_hours=? WHERE id=?")) {
                up.setString(1, str(b.get("title")));
                up.setString(2, str(b.get("category")));
                up.setString(3, str(b.get("period")));
                up.setDouble(4, num(b.get("targetHours"), 5.0));
                up.setString(5, id);
                if (up.executeUpdate() == 0) { sendJson(ex, 404, Map.of("message", "Goal not found.")); return; }
            }
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM goals WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) { rs.next(); sendJson(ex, 200, mapGoal(rs)); }
            }
        }
    }

    private static void handleDeleteGoal(HttpExchange ex, String id) throws Exception {
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("DELETE FROM goals WHERE id = ?")) {
            ps.setString(1, id);
            ps.executeUpdate();
        }
        sendJson(ex, 200, Map.of("deleted", id));
    }

    // =========================================================================
    // SETTINGS, INTEGRATIONS, NOTIFICATIONS, LOG, REPORTS
    // =========================================================================

    private static void handleGetSettings(HttpExchange ex) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            sendJson(ex, 200, loadSettings(conn));
        }
    }

    @SuppressWarnings("unchecked")
    private static void handleUpdateSettings(HttpExchange ex) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        try (Connection conn = DBConnection.getConnection()) {
            List<String> prod = b.get("productiveCategories") instanceof List<?> l ? l.stream().map(String::valueOf).toList() : List.of("Study", "Work", "Exercise");
            List<String> unprod = b.get("unproductiveCategories") instanceof List<?> l ? l.stream().map(String::valueOf).toList() : List.of("Personal", "Other");
            Map<String, Object> weights = b.get("scoreWeights") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of("hours", 60, "category", 40);

            try (PreparedStatement up = conn.prepareStatement(
                "UPDATE settings SET daily_target_hours=?, weekly_target_hours=?, overtime_limit_hours=?, min_break_interval_minutes=?, idle_timeout_minutes=?, productive_categories=?, unproductive_categories=?, hours_weight=?, category_weight=? WHERE id=1")) {
                up.setDouble(1, num(b.get("dailyTargetHours"), 6));
                up.setDouble(2, num(b.get("weeklyTargetHours"), 36));
                up.setDouble(3, num(b.get("overtimeLimitHours"), 9));
                up.setInt(4, (int) num(b.get("minBreakIntervalMinutes"), 90));
                up.setInt(5, (int) num(b.get("idleTimeoutMinutes"), 15));
                up.setString(6, String.join(",", prod));
                up.setString(7, String.join(",", unprod));
                up.setInt(8, (int) num(weights.get("hours"), 60));
                up.setInt(9, (int) num(weights.get("category"), 40));
                up.executeUpdate();
            }
            appendLog(conn, resolveActor(conn, ex), "SETTINGS_UPDATE", "Updated productivity targets & score weights");
            sendJson(ex, 200, loadSettings(conn));
        }
    }

    private static void handleGetIntegrations(HttpExchange ex) throws Exception {
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT * FROM integrations");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) list.add(mapIntegration(rs));
        }
        sendJson(ex, 200, list);
    }

    private static void handleUpdateIntegration(HttpExchange ex, String id) throws Exception {
        Map<String, Object> b = readJsonBody(ex);
        try (Connection conn = DBConnection.getConnection()) {
            Map<String, Object> cur = null;
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM integrations WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) { if (rs.next()) cur = mapIntegration(rs); }
            }
            if (cur == null) { sendJson(ex, 404, Map.of("message", "Integration not found.")); return; }

            boolean connected = b.containsKey("connected") ? Boolean.TRUE.equals(b.get("connected")) : (Boolean) cur.get("connected");
            String lastSynced = b.containsKey("lastSynced") ? (b.get("lastSynced") == null ? null : str(b.get("lastSynced"))) : (String) cur.get("lastSynced");

            try (PreparedStatement up = conn.prepareStatement("UPDATE integrations SET connected=?, last_synced=? WHERE id=?")) {
                up.setInt(1, connected ? 1 : 0);
                up.setString(2, lastSynced);
                up.setString(3, id);
                up.executeUpdate();
            }
            String actionDesc = b.containsKey("connected") ? (connected ? "connected" : "disconnected") : "synced";
            appendLog(conn, resolveActor(conn, ex), "INTEGRATION_UPDATE", cur.get("name") + " " + actionDesc);
            cur.put("connected", connected);
            cur.put("lastSynced", lastSynced);
            sendJson(ex, 200, cur);
        }
    }

    private static void handleGetNotifications(HttpExchange ex, Map<String, String> q) throws Exception {
        String uid = q.get("userId");
        String sql = (uid != null && !uid.isEmpty()) ? "SELECT * FROM notifications WHERE user_id = ?" : "SELECT * FROM notifications";
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            if (uid != null && !uid.isEmpty()) ps.setString(1, uid);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapNotification(rs));
            }
        }
        sendJson(ex, 200, list);
    }

    private static void handleReadNotification(HttpExchange ex, String id) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            try (PreparedStatement up = conn.prepareStatement("UPDATE notifications SET is_read = 1 WHERE id = ?")) {
                up.setString(1, id);
                up.executeUpdate();
            }
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM notifications WHERE id = ?")) {
                ps.setString(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) sendJson(ex, 200, mapNotification(rs));
                    else sendJson(ex, 200, Map.of("ok", true));
                }
            }
        }
    }

    private static void handleReadAllNotifications(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            String uid = q.get("userId");
            if (uid == null || uid.isEmpty()) uid = resolveUserIdFromToken(conn, extractBearerToken(ex));
            if (uid != null && !uid.isEmpty()) {
                try (PreparedStatement up = conn.prepareStatement("UPDATE notifications SET is_read = 1 WHERE user_id = ?")) {
                    up.setString(1, uid);
                    up.executeUpdate();
                }
            }
            sendJson(ex, 200, Map.of("ok", true));
        }
    }

    private static void handleGetActivityLog(HttpExchange ex) throws Exception {
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement("SELECT * FROM activity_log ORDER BY timestamp DESC");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", rs.getString("id"));
                m.put("actor", rs.getString("actor"));
                m.put("action", rs.getString("action"));
                m.put("target", rs.getString("target"));
                m.put("timestamp", rs.getString("timestamp"));
                list.add(m);
            }
        }
        sendJson(ex, 200, list);
    }

    private static void handleReportsSummary(HttpExchange ex, Map<String, String> q) throws Exception {
        try (Connection conn = DBConnection.getConnection()) {
            List<Map<String, Object>> entries = queryEntries(conn, q);
            Map<String, Object> settings = loadSettings(conn);
            List<Map<String, Object>> userSummaries = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE role = 'USER'");
                 ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> u = mapUser(rs);
                    String uid = (String) u.get("id");
                    List<Map<String, Object>> uEntries = entries.stream().filter(e -> uid.equals(e.get("userId"))).toList();
                    u.putAll(computeScore(uEntries, settings, 7));
                    u.put("entriesCount", uEntries.size());
                    userSummaries.add(u);
                }
            }
            sendJson(ex, 200, Map.of("entries", entries, "userSummaries", userSummaries, "settings", settings));
        }
    }

    // =========================================================================
    // HELPERS & MAPPERS
    // =========================================================================

    @SuppressWarnings("unchecked")
    private static Map<String, Object> computeScore(List<Map<String, Object>> entries, Map<String, Object> settings, int daysCount) {
        double dailyTarget = num(settings.get("dailyTargetHours"), 6.0);
        Map<String, Object> weights = (Map<String, Object>) settings.get("scoreWeights");
        double hw = num(weights.get("hours"), 60) / 100.0;
        double cw = num(weights.get("category"), 40) / 100.0;
        Set<String> prodCats = new HashSet<>((List<String>) settings.get("productiveCategories"));

        int totalMin = entries.stream().mapToInt(e -> (Integer) e.get("durationMinutes")).sum();
        if (totalMin == 0) {
            return Map.of("score", 0, "hoursScore", 0, "categoryScore", 0, "totalHours", 0.0, "productiveShare", 0);
        }
        int prodMin = entries.stream().filter(e -> prodCats.contains(e.get("category"))).mapToInt(e -> (Integer) e.get("durationMinutes")).sum();
        double totalHours = totalMin / 60.0;
        double avgDaily = totalHours / Math.max(1, daysCount);
        int hoursScore = (int) Math.round(Math.min(1.0, avgDaily / dailyTarget) * 100);
        double prodShare = (double) prodMin / totalMin;
        int catScore = (int) Math.round(prodShare * 100);
        int score = Math.min(100, (int) Math.round(hoursScore * hw + catScore * cw));

        return Map.of(
            "score", score,
            "hoursScore", hoursScore,
            "categoryScore", catScore,
            "totalHours", Math.round(totalHours * 10.0) / 10.0,
            "productiveShare", (int) Math.round(prodShare * 100)
        );
    }

    private static Map<String, Object> loadSettings(Connection conn) throws SQLException {
        try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery("SELECT * FROM settings WHERE id = 1")) {
            rs.next();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("dailyTargetHours", rs.getDouble("daily_target_hours"));
            m.put("weeklyTargetHours", rs.getDouble("weekly_target_hours"));
            m.put("overtimeLimitHours", rs.getDouble("overtime_limit_hours"));
            m.put("minBreakIntervalMinutes", rs.getInt("min_break_interval_minutes"));
            m.put("idleTimeoutMinutes", rs.getInt("idle_timeout_minutes"));
            m.put("productiveCategories", Arrays.stream(rs.getString("productive_categories").split(",")).filter(s -> !s.isEmpty()).toList());
            m.put("unproductiveCategories", Arrays.stream(rs.getString("unproductive_categories").split(",")).filter(s -> !s.isEmpty()).toList());
            m.put("scoreWeights", Map.of("hours", rs.getInt("hours_weight"), "category", rs.getInt("category_weight")));
            return m;
        }
    }

    private static void appendLog(Connection conn, String actor, String action, String target) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("INSERT INTO activity_log (id, actor, action, target, timestamp) VALUES (?,?,?,?,?)")) {
            ps.setString(1, "log-" + System.currentTimeMillis() + "-" + (int) (Math.random() * 999));
            ps.setString(2, actor == null || actor.isEmpty() ? "Admin" : actor);
            ps.setString(3, action);
            ps.setString(4, target);
            ps.setString(5, Instant.now().toString());
            ps.executeUpdate();
        }
    }

    private static String resolveActor(Connection conn, HttpExchange ex) throws SQLException {
        String uid = resolveUserIdFromToken(conn, extractBearerToken(ex));
        if (uid == null) return "Admin";
        try (PreparedStatement ps = conn.prepareStatement("SELECT name FROM users WHERE id = ?")) {
            ps.setString(1, uid);
            try (ResultSet rs = ps.executeQuery()) { return rs.next() ? rs.getString(1) : "Admin"; }
        }
    }

    private static Map<String, String> authenticate(HttpExchange ex) throws SQLException {
        String token = extractBearerToken(ex);
        if (token.isEmpty()) return null;
        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(
                 "SELECT u.id, u.role FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.token = ?")) {
            ps.setString(1, token);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                return Map.of("id", rs.getString("id"), "role", rs.getString("role"));
            }
        }
    }

    private static String resolveUserIdFromToken(Connection conn, String token) throws SQLException {
        if (token.isEmpty()) return null;
        try (PreparedStatement ps = conn.prepareStatement("SELECT user_id FROM sessions WHERE token = ?")) {
            ps.setString(1, token);
            try (ResultSet rs = ps.executeQuery()) { return rs.next() ? rs.getString(1) : null; }
        }
    }

    private static Map<String, Object> mapUser(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getString("id"));
        m.put("name", rs.getString("name"));
        m.put("email", rs.getString("email"));
        m.put("role", rs.getString("role"));
        m.put("status", rs.getString("status"));
        m.put("dailyTarget", rs.getDouble("daily_target"));
        m.put("lastActive", rs.getString("last_active"));
        m.put("createdAt", rs.getString("created_at"));
        return m;
    }

    private static Map<String, Object> mapUserWithPassword(ResultSet rs) throws SQLException {
        Map<String, Object> m = mapUser(rs);
        m.put("password", rs.getString("password"));
        return m;
    }

    private static Map<String, Object> mapEntry(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getString("id"));
        m.put("userId", rs.getString("user_id"));
        m.put("task", rs.getString("task"));
        m.put("category", rs.getString("category"));
        m.put("date", rs.getString("entry_date"));
        m.put("startTime", rs.getString("start_time"));
        m.put("endTime", rs.getString("end_time"));
        m.put("durationMinutes", rs.getInt("duration_minutes"));
        m.put("notes", rs.getString("notes"));
        m.put("createdAt", rs.getString("created_at"));
        return m;
    }

    private static Map<String, Object> mapGoal(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getString("id"));
        m.put("userId", rs.getString("user_id"));
        m.put("title", rs.getString("title"));
        m.put("category", rs.getString("category"));
        m.put("period", rs.getString("period"));
        m.put("targetHours", rs.getDouble("target_hours"));
        return m;
    }

    private static Map<String, Object> mapIntegration(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getString("id"));
        m.put("name", rs.getString("name"));
        m.put("description", rs.getString("description"));
        m.put("connected", rs.getInt("connected") == 1);
        m.put("lastSynced", rs.getString("last_synced"));
        return m;
    }

    private static Map<String, Object> mapNotification(ResultSet rs) throws SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getString("id"));
        m.put("userId", rs.getString("user_id"));
        m.put("title", rs.getString("title"));
        m.put("body", rs.getString("body"));
        m.put("read", rs.getInt("is_read") == 1);
        m.put("createdAt", rs.getString("created_at"));
        return m;
    }

    private static void addCors(HttpExchange ex) {
        var h = ex.getResponseHeaders();
        h.set("Access-Control-Allow-Origin", "*");
        h.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        h.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    }

    private static void sendJson(HttpExchange ex, int status, Object payload) throws IOException {
        byte[] bytes = JsonUtil.stringify(payload).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    private static Map<String, Object> readJsonBody(HttpExchange ex) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            String raw = new String(is.readAllBytes(), StandardCharsets.UTF_8);
            return JsonUtil.parseObject(raw);
        }
    }

    private static String extractBearerToken(HttpExchange ex) {
        String auth = ex.getRequestHeaders().getFirst("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) return auth.substring(7).trim();
        return "";
    }

    private static Map<String, String> parseQuery(String raw) {
        Map<String, String> map = new HashMap<>();
        if (raw == null || raw.isEmpty()) return map;
        for (String pair : raw.split("&")) {
            String[] kv = pair.split("=", 2);
            String k = URLDecoder.decode(kv[0], StandardCharsets.UTF_8);
            String v = kv.length > 1 ? URLDecoder.decode(kv[1], StandardCharsets.UTF_8) : "";
            map.put(k, v);
        }
        return map;
    }

    private static String str(Object o) { return o == null ? "" : String.valueOf(o); }
    private static String strOr(Object o, String fb) { String s = str(o).trim(); return s.isEmpty() ? fb : s; }
    private static double num(Object o, double fb) {
        if (o instanceof Number n) return n.doubleValue();
        if (o instanceof String s && !s.isEmpty()) return Double.parseDouble(s);
        return fb;
    }
}
