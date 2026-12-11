-- Pharmacy Management System (DBMS Project)
-- Compatible with MySQL 5.7+ / MariaDB 10.4+ (XAMPP / phpMyAdmin)

CREATE DATABASE IF NOT EXISTS `pharmacy_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `pharmacy_db`;

-- 1. Users table (Authentication & Role-Based Access Control)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'pharmacist') NOT NULL DEFAULT 'pharmacist',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Medicines table (Normalized 3NF inventory entity)
CREATE TABLE IF NOT EXISTS `medicines` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `manufacturer` VARCHAR(120) NOT NULL,
  `expiry_date` DATE NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  `quantity` INT NOT NULL DEFAULT 0,
  `reorder_level` INT NOT NULL DEFAULT 15,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_medicines_name` (`name`),
  KEY `idx_medicines_expiry` (`expiry_date`),
  KEY `idx_medicines_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Prescriptions table (Links user/pharmacist, doctor, and patient)
CREATE TABLE IF NOT EXISTS `prescriptions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `patient_name` VARCHAR(120) NOT NULL,
  `doctor_name` VARCHAR(120) NOT NULL,
  `prescription_date` DATE NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `total_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_prescriptions_date` (`prescription_date`),
  KEY `idx_prescriptions_user` (`user_id`),
  CONSTRAINT `fk_prescriptions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Prescription_Medicine junction table (M:N between Prescription and Medicine)
CREATE TABLE IF NOT EXISTS `prescription_medicines` (
  `prescription_id` INT UNSIGNED NOT NULL,
  `medicine_id` INT UNSIGNED NOT NULL,
  `quantity` INT NOT NULL,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (`prescription_id`, `medicine_id`),
  KEY `idx_pm_medicine` (`medicine_id`),
  CONSTRAINT `fk_pm_prescription`
    FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_pm_medicine`
    FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default users (admin / admin123, pharmacist / pharma123)
INSERT INTO `users` (`username`, `full_name`, `password`, `role`)
SELECT 'admin', 'System Administrator', '$2y$10$XN2XH7U.8XPy1x8JHvIs0uxYnz8DyDgeKTS1xRMtDEjg1GahVvbhm', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `users` WHERE `username` = 'admin');

INSERT INTO `users` (`username`, `full_name`, `password`, `role`)
SELECT 'pharmacist', 'Lead Pharmacist', '$2y$10$06cw4.84dvCtrghE6AgtPOsmYWNqOKBaJkSR6E6Lm4DVmKpCrKbzG', 'pharmacist'
WHERE NOT EXISTS (SELECT 1 FROM `users` WHERE `username` = 'pharmacist');

-- Seed normalized medicine records (only when table is empty)
INSERT INTO `medicines` (`name`, `category`, `manufacturer`, `expiry_date`, `price`, `quantity`, `reorder_level`)
SELECT * FROM (
  SELECT 'Paracetamol 500mg' AS name, 'Analgesic' AS category, 'ABC Pharma' AS manufacturer, DATE_ADD(CURDATE(), INTERVAL 240 DAY) AS expiry_date, 50.00 AS price, 120 AS quantity, 20 AS reorder_level
  UNION ALL
  SELECT 'Dolo 650', 'Antipyretic', 'Micro Labs', DATE_ADD(CURDATE(), INTERVAL 18 DAY), 25.50, 12, 20
  UNION ALL
  SELECT 'Vicks Action 500', 'Cold & Flu', 'Apollo Pharmacy Labs', DATE_ADD(CURDATE(), INTERVAL 180 DAY), 35.00, 45, 15
  UNION ALL
  SELECT 'Amoxicillin 250mg', 'Antibiotic', 'Cipla Ltd', DATE_ADD(CURDATE(), INTERVAL 12 DAY), 85.00, 8, 15
  UNION ALL
  SELECT 'Cetirizine 10mg', 'Antihistamine', 'Sun Pharma', DATE_ADD(CURDATE(), INTERVAL 365 DAY), 18.00, 90, 20
  UNION ALL
  SELECT 'Azithromycin 500mg', 'Antibiotic', 'Dr. Reddy''s', DATE_SUB(CURDATE(), INTERVAL 5 DAY), 115.00, 14, 15
  UNION ALL
  SELECT 'Omeprazole 20mg', 'Antacid', 'Zydus Cadila', DATE_ADD(CURDATE(), INTERVAL 290 DAY), 42.00, 65, 15
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM `medicines` LIMIT 1);

-- Seed sample prescription if none exist
INSERT INTO `prescriptions` (`patient_name`, `doctor_name`, `prescription_date`, `user_id`, `notes`, `total_amount`)
SELECT 'Rahul Verma', 'Dr. Ananya Rao', CURDATE(), u.id, 'Fever and mild throat infection - 5 days course', 151.00
FROM `users` u
WHERE u.username = 'admin'
  AND NOT EXISTS (SELECT 1 FROM `prescriptions` LIMIT 1);

INSERT INTO `prescription_medicines` (`prescription_id`, `medicine_id`, `quantity`, `unit_price`)
SELECT p.id, m.id, 2, m.price
FROM `prescriptions` p
JOIN `medicines` m ON m.name = 'Paracetamol 500mg'
WHERE NOT EXISTS (SELECT 1 FROM `prescription_medicines` LIMIT 1)
LIMIT 1;

INSERT INTO `prescription_medicines` (`prescription_id`, `medicine_id`, `quantity`, `unit_price`)
SELECT p.id, m.id, 2, m.price
FROM `prescriptions` p
JOIN `medicines` m ON m.name = 'Dolo 650'
WHERE p.patient_name = 'Rahul Verma'
  AND NOT EXISTS (
    SELECT 1 FROM `prescription_medicines` pm
    WHERE pm.prescription_id = p.id AND pm.medicine_id = m.id
  )
LIMIT 1;
