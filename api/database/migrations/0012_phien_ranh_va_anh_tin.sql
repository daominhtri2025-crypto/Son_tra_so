-- =====================================================================
-- Migration 0012: an toàn phiên đăng nhập và sửa ảnh tin.
--  * sessions.last_active_at: lần thao tác cuối của người dùng (không tính tín hiệu duy trì trang),
--    để tự đăng xuất khi rảnh quá lâu. Phiên cũ (NULL) tính từ lúc tạo.
--  * news.images_edited_at: Quản trị đã tự chọn ảnh cho tin. Lần lấy tin tự động sau đó không ghi đè ảnh.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

ALTER TABLE sessions ADD COLUMN last_active_at DATETIME NULL;

ALTER TABLE news ADD COLUMN images_edited_at DATETIME NULL;
