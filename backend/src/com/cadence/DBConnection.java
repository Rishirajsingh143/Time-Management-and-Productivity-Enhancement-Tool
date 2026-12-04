package com.cadence;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

/**
 * JDBC Connection helper for MySQL / MariaDB (XAMPP).
 */
public final class DBConnection {
    private static final String URL = System.getenv().getOrDefault(
        "CADENCE_DB_URL",
        "jdbc:mysql://localhost:3306/cadence_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
    );
    private static final String USER = System.getenv().getOrDefault("CADENCE_DB_USER", "root");
    private static final String PASS = System.getenv().getOrDefault("CADENCE_DB_PASS", "");

    static {
        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (ClassNotFoundException e) {
            throw new RuntimeException("MySQL JDBC Driver not found on classpath", e);
        }
    }

    private DBConnection() {}

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASS);
    }
}
