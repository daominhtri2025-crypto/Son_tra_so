-- =====================================================================
-- Migration 0004 (Giai đoạn 1): khung năng lực 8 miền M0–M7, 4 mức 0–3, gói "An toàn số tối thiểu",
-- thẩm định bài y tế bởi Trạm y tế phường, hồ sơ nhóm yếu thế, tổ thí điểm, phiếu quan sát trước–sau
-- (mức năng lực theo miền + thang tự tin 5 mức).
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

-- 8 miền năng lực số (Đề xuất tổng thể, mục 3.2).
CREATE TABLE IF NOT EXISTS competency_areas (
  code        CHAR(2)      NOT NULL,
  name        VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL,
  sort_order  TINYINT      NOT NULL,
  PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO competency_areas (code, name, description, sort_order) VALUES
  ('M0', 'Sử dụng thiết bị cơ bản', 'Dùng điện thoại, kết nối mạng, cài ứng dụng an toàn, nói để nhập chữ', 0),
  ('M1', 'Thông tin và tin giả', 'Tìm thông tin chính thống, nhận diện tin giả, đánh giá nguồn tin', 1),
  ('M2', 'Giao tiếp và hành vi số', 'Liên lạc, làm việc nhóm qua mạng; ứng xử văn minh; phòng chống bắt nạt trên mạng', 2),
  ('M3', 'Công dân số và dịch vụ công', 'Dùng VNeID, nộp hồ sơ trực tuyến, phản ánh kiến nghị', 3),
  ('M4', 'Tài chính và thương mại số', 'Thanh toán số, ngân hàng, mua bán trực tuyến', 4),
  ('M5', 'An toàn, quyền riêng tư và sức khỏe số', 'Chống lừa đảo, bảo vệ tài khoản và dữ liệu cá nhân, sức khỏe số', 5),
  ('M6', 'Công cụ số và sáng tạo nội dung', 'Email, lưu trữ đám mây, quét giấy tờ, soạn văn bản', 6),
  ('M7', 'Trí tuệ nhân tạo cơ bản', 'Hiểu AI, dùng trợ lý AI an toàn, nhận diện ảnh và giọng nói giả', 7);

-- 4 mức thành thạo dùng chung (mục 3.3).
CREATE TABLE IF NOT EXISTS competency_levels (
  level       TINYINT      NOT NULL,
  name        VARCHAR(60)  NOT NULL,
  description VARCHAR(300) NOT NULL,
  PRIMARY KEY (level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO competency_levels (level, name, description) VALUES
  (0, 'Nhập môn', 'Làm được khi có người hướng dẫn từng bước'),
  (1, 'Cơ bản', 'Tự làm được các việc quen thuộc'),
  (2, 'Thành thạo', 'Tự làm được và xử lý được tình huống lạ đơn giản'),
  (3, 'Hỗ trợ được người khác', 'Hướng dẫn được người thân, hàng xóm; có thể làm đại sứ số của tổ dân phố');

-- Gói học. "An toàn số tối thiểu" bắt buộc cho mọi nhóm (khoảng 8 bài M5).
CREATE TABLE IF NOT EXISTS bundles (
  code        VARCHAR(40)  NOT NULL,
  name        VARCHAR(160) NOT NULL,
  description VARCHAR(500) NOT NULL,
  area_code   CHAR(2)      NULL,
  required    TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (code),
  CONSTRAINT fk_bundle_area FOREIGN KEY (area_code) REFERENCES competency_areas (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO bundles (code, name, description, area_code, required) VALUES
  ('AN_TOAN_TOI_THIEU', 'An toàn số tối thiểu', 'Chống lừa đảo, giữ mã OTP, bảo vệ tài khoản, biết làm gì khi lỡ bị lừa. Mọi lộ trình đều bắt đầu từ gói này.', 'M5', 1);

CREATE TABLE IF NOT EXISTS bundle_lessons (
  bundle_code VARCHAR(40) NOT NULL,
  lesson_no   INT         NOT NULL,
  sort_order  INT         NOT NULL,
  PRIMARY KEY (bundle_code, lesson_no),
  CONSTRAINT fk_bundle_lesson_bundle FOREIGN KEY (bundle_code) REFERENCES bundles (code) ON DELETE CASCADE,
  CONSTRAINT fk_bundle_lesson_lesson FOREIGN KEY (lesson_no) REFERENCES lessons (lesson_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bài gắn miền năng lực; review_tag xác định cơ quan thẩm định đặc thù (ví dụ health → Trạm y tế phường).
ALTER TABLE lessons
  ADD COLUMN area_code CHAR(2) NULL AFTER group_no,
  ADD COLUMN review_tag VARCHAR(30) NULL AFTER area_code,
  ADD COLUMN audience ENUM('learner','volunteer') NOT NULL DEFAULT 'learner' AFTER review_tag,
  ADD CONSTRAINT fk_lesson_area FOREIGN KEY (area_code) REFERENCES competency_areas (code);

-- Cơ quan thẩm định theo thẻ chủ đề, ưu tiên hơn quy tắc theo nhóm bài.
CREATE TABLE IF NOT EXISTS review_tag_rules (
  tag VARCHAR(30) NOT NULL,
  org VARCHAR(30) NOT NULL,
  PRIMARY KEY (tag, org)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chủ dự án chốt 03/12/2026: bài y tế (đặt lịch khám, sổ sức khỏe điện tử, tin giả y tế) do Trạm y tế phường duyệt.
INSERT IGNORE INTO review_tag_rules (tag, org) VALUES ('health', 'health');

-- Tổ dân phố thí điểm Giai đoạn 1 (2–3 tổ).
ALTER TABLE residential_groups ADD COLUMN is_pilot TINYINT(1) NOT NULL DEFAULT 0 AFTER name;

-- Hồ sơ nhóm đối tượng: chỉ khoảng năm sinh, không ngày sinh đầy đủ; nhóm ưu tiên do người học tự khai.
ALTER TABLE learner_profiles
  ADD COLUMN persona ENUM('elder','low_digital','trader','parent','worker','student') NULL AFTER group_id,
  ADD COLUMN birth_year_band VARCHAR(9) NULL AFTER persona,
  ADD COLUMN priority_flag TINYINT(1) NOT NULL DEFAULT 0 AFTER birth_year_band;

-- Đăng ký lớp có thể gắn với hồ sơ học viên (để tính độ phủ theo tổ).
-- (class_registrations.account_id đã có từ migration 0003.)

-- Phiếu quan sát trước–sau: một phiên = một lần đo của một người học, idempotent theo client_id.
CREATE TABLE IF NOT EXISTS assessment_sessions (
  id          INT          NOT NULL AUTO_INCREMENT,
  learner_id  VARCHAR(40)  NOT NULL,
  assessor_id VARCHAR(40)  NOT NULL,
  group_id    INT          NULL,
  phase       ENUM('pre','post') NOT NULL,
  client_id   VARCHAR(64)  NOT NULL,
  note        VARCHAR(1000) NULL,
  created_at  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_session_client (learner_id, client_id),
  KEY idx_session_group (group_id, phase),
  CONSTRAINT fk_session_learner  FOREIGN KEY (learner_id)  REFERENCES accounts (id) ON DELETE CASCADE,
  CONSTRAINT fk_session_assessor FOREIGN KEY (assessor_id) REFERENCES accounts (id),
  CONSTRAINT fk_session_group    FOREIGN KEY (group_id)    REFERENCES residential_groups (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mức 0–3 theo miền; NULL = chưa đánh giá (Quy tắc 4.2: không ghi 0 thay cho "chưa đánh giá").
CREATE TABLE IF NOT EXISTS competency_results (
  session_id INT     NOT NULL,
  area_code  CHAR(2) NOT NULL,
  level      TINYINT NULL,
  PRIMARY KEY (session_id, area_code),
  CONSTRAINT fk_result_session FOREIGN KEY (session_id) REFERENCES assessment_sessions (id) ON DELETE CASCADE,
  CONSTRAINT fk_result_area    FOREIGN KEY (area_code)  REFERENCES competency_areas (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Thang tự tin 1–5 (người học tự đánh giá, TNV ghi lại).
CREATE TABLE IF NOT EXISTS confidence_ratings (
  session_id INT         NOT NULL,
  item_code  VARCHAR(20) NOT NULL,
  score      TINYINT     NOT NULL,
  PRIMARY KEY (session_id, item_code),
  CONSTRAINT fk_confidence_session FOREIGN KEY (session_id) REFERENCES assessment_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
