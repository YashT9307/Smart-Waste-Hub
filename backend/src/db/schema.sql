-- ============================================================
-- Smart Waste Hub — MySQL Schema
-- Run this once against an empty database (see README for steps),
-- or just run `npm run db:init` which executes this automatically.
-- ============================================================

CREATE DATABASE IF NOT EXISTS smart_waste_hub
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE smart_waste_hub;

-- ---------------------------------------------------------------
-- USERS
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  email             VARCHAR(190) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NULL,          -- NULL for Google/OTP-only accounts
  phone             VARCHAR(20) NULL UNIQUE,
  auth_provider     ENUM('local','google','phone') NOT NULL DEFAULT 'local',
  role              ENUM('user','admin') NOT NULL DEFAULT 'user',
  is_active         TINYINT(1) NOT NULL DEFAULT 1,
  dob               VARCHAR(40) NULL,
  gender            VARCHAR(20) NULL,
  address           VARCHAR(255) NULL,
  bio               VARCHAR(255) NULL,
  location          VARCHAR(190) NULL,
  avatar            LONGTEXT NULL,               -- data URL or public image URL
  level             VARCHAR(60) NOT NULL DEFAULT 'Eco Beginner',
  level_xp          INT NOT NULL DEFAULT 0,
  level_max_xp      INT NOT NULL DEFAULT 500,
  green_coins       INT NOT NULL DEFAULT 0,      -- cumulative, never decreases on its own
  eco_points        INT NOT NULL DEFAULT 0,      -- cumulative lifetime points (for level/rank)
  wheel_points      INT NOT NULL DEFAULT 0,      -- gates the spin wheel; -500 on every spin
  waste_recycled_kg DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- OTP CODES (phone login) — persisted, not just in-memory,
-- so it survives server restarts and satisfies "store in DB" requirement.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS otp_codes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(20) NOT NULL,
  code_hash   VARCHAR(255) NOT NULL,
  expires_at  DATETIME NOT NULL,
  consumed    TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_phone (phone)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- WASTE POINT CONFIG — environmental-impact based points.
-- 15 = high impact (Plastic, E-Waste, Hazardous, Medical)
-- 10 = medium impact (Metal, Glass, Paper/Dry, Mixed)
-- 5  = low impact (Organic / Wet / Biodegradable)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS waste_point_config (
  category      VARCHAR(60) PRIMARY KEY,
  impact_level  ENUM('low','medium','high') NOT NULL,
  points        INT NOT NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- BINS (Nearby Bins / sensor simulation)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bins (
  id          VARCHAR(20) PRIMARY KEY,           -- e.g. SWB-0001
  name        VARCHAR(120) NOT NULL,
  type        VARCHAR(60) NOT NULL,              -- Wet Waste / Dry Waste / Plastic Waste / E-Waste / Mixed Waste
  distance    VARCHAR(20) NULL,
  fill        INT NOT NULL DEFAULT 0,
  status      VARCHAR(30) NOT NULL DEFAULT 'Available',
  lat         DECIMAL(10,6) NOT NULL,
  lng         DECIMAL(10,6) NOT NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- COMPLAINTS
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS complaints (
  id            VARCHAR(20) PRIMARY KEY,         -- e.g. CMP123456
  user_id       INT NOT NULL,
  type          VARCHAR(80) NOT NULL,
  category      VARCHAR(80) NOT NULL,
  location      VARCHAR(255) NULL,
  lat           DECIMAL(10,7) NULL,
  lng           DECIMAL(10,7) NULL,
  description   TEXT NULL,
  photos        LONGTEXT NULL,                   -- JSON array of data URLs (LONGTEXT works on MySQL and MariaDB)
  admin_note    TEXT NULL,
  resolved_at   DATETIME NULL,
  status        VARCHAR(30) NOT NULL DEFAULT 'Submitted',
  priority      VARCHAR(20) NOT NULL DEFAULT 'Medium',
  office        VARCHAR(190) NOT NULL DEFAULT 'NMC - Zone 2 Office, Sadar',
  submitted_on  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_complaints_user (user_id),
  INDEX idx_complaints_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS complaint_steps (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  complaint_id  VARCHAR(20) NOT NULL,
  step_order    INT NOT NULL,
  label         VARCHAR(60) NOT NULL,
  done          TINYINT(1) NOT NULL DEFAULT 0,
  done_at       DATETIME NULL,
  time_label    VARCHAR(60) NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- NOTIFICATIONS
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  type        VARCHAR(40) NOT NULL,
  title       VARCHAR(190) NOT NULL,
  description VARCHAR(500) NOT NULL,
  ref_id      VARCHAR(40) NULL,                 -- e.g. complaint id this notification is about
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- REWARD HISTORY (ledger of every point change)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reward_history (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  points      INT NOT NULL,                      -- can be negative (redemptions/spins)
  type        ENUM('Earned','Redeemed') NOT NULL DEFAULT 'Earned',
  status      VARCHAR(30) NOT NULL DEFAULT 'Completed',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_reward_user (user_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- SPIN WHEEL HISTORY
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS spin_history (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  prize_label VARCHAR(40) NOT NULL,
  prize_value INT NOT NULL,
  points_used INT NOT NULL DEFAULT 500,
  spun_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- AI WASTE SCANS
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_scans (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  detected_type   VARCHAR(120) NOT NULL,
  category        VARCHAR(60) NOT NULL,
  confidence      INT NOT NULL DEFAULT 90,
  points_awarded  INT NOT NULL,
  image_ref       LONGTEXT NULL,
  weight_kg       DECIMAL(6,2) NOT NULL DEFAULT 0,   -- estimated weight of the scanned waste
  recycled        TINYINT(1) NOT NULL DEFAULT 0,     -- 1 = recyclable / compostable (counts for the recycled rate)
  coverage        INT NOT NULL DEFAULT 0,            -- % of the photo the waste filled (must be > 15)
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- ASK-AI CHAT MESSAGES
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_messages (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  sender      ENUM('user','ai') NOT NULL,
  message     TEXT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_chat_user (user_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- FEEDBACK
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  type        VARCHAR(30) NOT NULL DEFAULT 'Suggestion',
  category    VARCHAR(60) NULL,
  subject     VARCHAR(190) NULL,
  message     TEXT NOT NULL,
  attachment  LONGTEXT NULL,
  admin_reply TEXT NULL,
  status      VARCHAR(30) NOT NULL DEFAULT 'Under Review',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
