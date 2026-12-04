-- =====================================================================
-- Migration 0010: dữ liệu lấy từ Cổng thông tin điện tử phường Sơn Trà và ảnh trình chiếu trang chủ.
--  * portal_snapshots: bản lưu đệm lịch công tác và danh bạ điện thoại. Nguồn lỗi thì giữ bản cũ.
--  * news.gallery_json: ảnh trong bài viết lấy kèm tin nổi bật (đường dẫn tệp đã lưu trên máy chủ).
--  * hero_slides: thêm 3 ảnh Sơn Trà do chủ dự án cung cấp, chỉ khi bảng đang trống.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

CREATE TABLE IF NOT EXISTS portal_snapshots (
  feed         VARCHAR(30)  NOT NULL,
  source_url   VARCHAR(500) NOT NULL,
  data_json    MEDIUMTEXT   NULL,
  item_count   INT          NOT NULL DEFAULT 0,
  fetched_at   DATETIME     NULL,
  attempted_at DATETIME     NULL,
  last_error   VARCHAR(300) NULL,
  PRIMARY KEY (feed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE news ADD COLUMN gallery_json TEXT NULL;

INSERT INTO hero_slides (title, body, image_url, button_label, button_url, sort_order, hidden, created_at, updated_at)
SELECT seed.title, NULL, seed.image_url, NULL, NULL, seed.sort_order, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP()
FROM (
  SELECT 'Cảng Tiên Sa nhìn từ trên cao' AS title, '/slides/cang-tien-sa.webp' AS image_url, 1 AS sort_order
  UNION ALL SELECT 'Voọc chà vá chân nâu trên bán đảo Sơn Trà', '/slides/vooc-cha-va.webp', 2
  UNION ALL SELECT 'Bán đảo Sơn Trà và chùa Linh Ứng', '/slides/ban-dao-son-tra.webp', 3
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM (SELECT id FROM hero_slides LIMIT 1) AS existing);
