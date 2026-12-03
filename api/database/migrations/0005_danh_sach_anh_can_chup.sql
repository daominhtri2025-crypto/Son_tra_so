-- =====================================================================
-- Migration 0005 (hoàn thiện Đợt 1): mô tả ảnh cần chụp cho từng bước của bài học.
-- photo_brief = hướng dẫn cho người chụp ảnh Android thật (chụp cái gì, khoanh/che chỗ nào).
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

ALTER TABLE lesson_steps ADD COLUMN photo_brief VARCHAR(500) NULL AFTER image_alt;
