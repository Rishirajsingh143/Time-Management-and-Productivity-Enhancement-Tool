CREATE DATABASE IF NOT EXISTS cadence_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cadence_db;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  daily_target DOUBLE NOT NULL DEFAULT 6.0,
  last_active VARCHAR(64) NULL,
  created_at VARCHAR(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS time_entries (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  task VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  entry_date VARCHAR(16) NOT NULL,
  start_time VARCHAR(16) NOT NULL,
  end_time VARCHAR(16) NOT NULL,
  duration_minutes INT NOT NULL,
  notes TEXT,
  created_at VARCHAR(64) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS suggestions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  reason TEXT NOT NULL,
  priority VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  period VARCHAR(32) NOT NULL,
  target_hours DOUBLE NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY,
  daily_target_hours DOUBLE NOT NULL DEFAULT 6,
  weekly_target_hours DOUBLE NOT NULL DEFAULT 36,
  overtime_limit_hours DOUBLE NOT NULL DEFAULT 9,
  min_break_interval_minutes INT NOT NULL DEFAULT 90,
  idle_timeout_minutes INT NOT NULL DEFAULT 15,
  productive_categories VARCHAR(255) NOT NULL,
  unproductive_categories VARCHAR(255) NOT NULL,
  hours_weight INT NOT NULL DEFAULT 60,
  category_weight INT NOT NULL DEFAULT 40
);

CREATE TABLE IF NOT EXISTS integrations (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  connected TINYINT(1) NOT NULL DEFAULT 0,
  last_synced VARCHAR(64) NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at VARCHAR(64) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS activity_log (
  id VARCHAR(64) PRIMARY KEY,
  actor VARCHAR(120) NOT NULL,
  action VARCHAR(64) NOT NULL,
  target VARCHAR(255) NOT NULL,
  timestamp VARCHAR(64) NOT NULL
);
