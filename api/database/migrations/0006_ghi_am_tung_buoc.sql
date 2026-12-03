-- =====================================================================
-- Migration 0006 (bản vá lần 2): tệp âm thanh ghi âm/tải lên cho từng bước của bài học.
-- Âm thanh cho cả bài đã có sẵn ở cột lessons.audio_url.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

ALTER TABLE lesson_steps ADD COLUMN audio_url VARCHAR(500) NULL AFTER image_alt;
