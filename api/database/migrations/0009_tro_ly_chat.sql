-- =====================================================================
-- Migration 0009: trợ lý hỏi đáp. Chỉ lưu số liệu ẩn danh để biết người dân đang cần học gì:
-- không lưu tài khoản, địa chỉ IP hay phiên; chỉ giữ chữ của câu CHƯA trả lời được, sau khi đã che số và email;
-- tác vụ nền xóa sau 90 ngày.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

CREATE TABLE IF NOT EXISTS chat_questions (
  id        INT          NOT NULL AUTO_INCREMENT,
  asked_at  DATETIME     NOT NULL,
  intent    VARCHAR(40)  NOT NULL,
  lesson_no INT          NULL,
  matched   TINYINT(1)   NOT NULL,
  quick     TINYINT(1)   NOT NULL DEFAULT 0,
  question  VARCHAR(300) NULL,
  PRIMARY KEY (id),
  KEY idx_chat_asked (asked_at),
  KEY idx_chat_matched (matched, asked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
