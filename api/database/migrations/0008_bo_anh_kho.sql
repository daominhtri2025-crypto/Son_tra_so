-- =====================================================================
-- Migration 0008 (bản vá lần 3): biên tập viên bỏ được ảnh có sẵn trong kho ở từng bước.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

ALTER TABLE lesson_steps ADD COLUMN hide_stock_photo TINYINT(1) NOT NULL DEFAULT 0 AFTER image_alt;
