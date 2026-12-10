-- =====================================================================
-- Migration 0014: bài #0 thống nhất cách ghi tên mục theo xác nhận của Anh Béo (10/12/2026):
-- "Mục Màn hình, Chọn Cỡ chữ và độ phóng to" (đáp án), "chọn Màn hình, chọn Cỡ chữ và độ phóng to" (bước 1, giải thích).
-- Chỉ thay đúng cụm chữ do migration 0013 tạo ra; chỗ Quản trị đã viết khác thì giữ nguyên. Không đụng ảnh.
-- =====================================================================

UPDATE lessons SET quiz_json = REPLACE(REPLACE(quiz_json, 'Mục Màn hình, rồi Cỡ chữ và độ phóng to', 'Mục Màn hình, Chọn Cỡ chữ và độ phóng to'), 'chọn Màn hình, rồi Cỡ chữ và độ phóng to', 'chọn Màn hình, chọn Cỡ chữ và độ phóng to'), updated_at = UTC_TIMESTAMP() WHERE lesson_no = 0 AND quiz_json LIKE '%Màn hình, rồi Cỡ chữ và độ phóng to%';
UPDATE lessons SET body = REPLACE(body, 'chọn Màn hình, rồi chọn Cỡ chữ và độ phóng to', 'chọn Màn hình, chọn Cỡ chữ và độ phóng to'), updated_at = UTC_TIMESTAMP() WHERE lesson_no = 0 AND body LIKE '%chọn Màn hình, rồi chọn Cỡ chữ và độ phóng to%';
UPDATE lesson_steps SET text = REPLACE(text, 'Màn hình, rồi chọn Cỡ chữ và độ phóng to', 'Màn hình, chọn Cỡ chữ và độ phóng to') WHERE lesson_no = 0 AND text LIKE '%Màn hình, rồi chọn Cỡ chữ và độ phóng to%';
UPDATE lesson_steps SET photo_brief = REPLACE(photo_brief, 'Màn hình, rồi chọn Cỡ chữ và độ phóng to', 'Màn hình, chọn Cỡ chữ và độ phóng to') WHERE lesson_no = 0 AND photo_brief LIKE '%Màn hình, rồi chọn Cỡ chữ và độ phóng to%';
