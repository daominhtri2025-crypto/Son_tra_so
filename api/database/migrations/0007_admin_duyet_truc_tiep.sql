-- Quản trị viên phê duyệt và đăng trực tiếp: ghi rõ phương thức "admin" (chưa có xác nhận của cơ quan chuyên môn).
ALTER TABLE review_requests MODIFY COLUMN method ENUM('self','proxy','admin') NULL;

-- Gỡ liên kết video giữ chỗ trong dữ liệu mẫu cũ (không phải video hướng dẫn, trình phát nhúng báo lỗi).
UPDATE lessons SET video_url = NULL, video_type = NULL, video_filename = NULL WHERE video_url LIKE '%dQw4w9WgXcQ%';
