-- =====================================================================
-- Migration 0011: bài #20 "Cuộc gọi video và giọng nói giả mạo người thân" thuộc phạm vi miền M7
-- ("Hiểu AI, dùng trợ lý AI an toàn, nhận diện ảnh và giọng nói giả"). Chỉ đổi khi bài còn ở M5,
-- không đụng nội dung, trạng thái hay gói "An toàn số tối thiểu". Quản trị đổi lại được ở trình soạn bài.
-- =====================================================================

UPDATE lessons SET area_code = 'M7' WHERE lesson_no = 20 AND area_code = 'M5';
