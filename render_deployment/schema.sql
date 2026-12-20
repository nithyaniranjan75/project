-- HealthCamp Connect Production-Safe MySQL Schema
-- For local development ONLY, uncomment these two lines:
-- CREATE DATABASE IF NOT EXISTS healthcamp_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE healthcamp_db;
--
-- For managed cloud MySQL (Aiven, TiDB Cloud, Railway, AWS RDS, Clever Cloud):
-- select your assigned database first (e.g., defaultdb / railway) before running this script.

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('patient', 'doctor', 'organizer', 'admin') DEFAULT 'patient',
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'approved',
  is_blocked TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS camps (
  id INT NOT NULL AUTO_INCREMENT,
  camp_name VARCHAR(150) NOT NULL,
  camp_type VARCHAR(50) NOT NULL DEFAULT 'General',
  description TEXT,
  location VARCHAR(255) NOT NULL,
  camp_date DATE NOT NULL,
  start_time TIME DEFAULT NULL,
  end_time TIME DEFAULT NULL,
  capacity INT DEFAULT 100,
  status ENUM('pending', 'approved', 'completed', 'cancelled') DEFAULT 'approved',
  organizer_id INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_camps_organizer FOREIGN KEY (organizer_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registrations (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  camp_id INT NOT NULL,
  token_code VARCHAR(30) UNIQUE,
  registration_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('pending', 'approved', 'registered', 'completed', 'rejected', 'cancelled') DEFAULT 'registered',
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_camp (user_id, camp_id),
  CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_reg_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS medical_records (
  id INT NOT NULL AUTO_INCREMENT,
  patient_id INT NOT NULL,
  camp_id INT NOT NULL,
  doctor_id INT DEFAULT NULL,
  registration_id INT DEFAULT NULL,
  symptoms TEXT,
  diagnosis TEXT,
  prescription TEXT,
  notes TEXT,
  record_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_med_patient FOREIGN KEY (patient_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_med_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE,
  CONSTRAINT fk_med_doctor FOREIGN KEY (doctor_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  camp_id INT NOT NULL,
  rating INT DEFAULT NULL,
  comments TEXT,
  feedback_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_feedback_user_camp (user_id, camp_id),
  CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_fb_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS doctor_assignments (
  id INT NOT NULL AUTO_INCREMENT,
  doctor_id INT NOT NULL,
  camp_id INT NOT NULL,
  assigned_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctor_camp (doctor_id, camp_id),
  CONSTRAINT fk_da_doctor FOREIGN KEY (doctor_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_da_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
