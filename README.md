# Sơn Trà Số

Nền tảng chuyển đổi số và nâng cao năng lực số cho người dân phường Sơn Trà, Đà Nẵng.

- **Giao diện:** React 19 + TypeScript + Vite + Tailwind CSS (thư mục `src/`).
- **Máy chủ:** PHP 8.1+ với PDO MySQL, không framework (thư mục `api/`).
- **CSDL:** MySQL 8.0 hoặc MariaDB 10.6+ (các migration đánh số trong `api/database/migrations/`).
- **Triển khai mục tiêu:** Hostinger hoặc iNET (gói chia sẻ PHP + MySQL).

## Chạy trên máy của bạn

Làm theo **[docs/HUONG_DAN_CHAY_LOCAL.md](docs/HUONG_DAN_CHAY_LOCAL.md)** (khoảng 15 phút).

## Chạy cục bộ (tóm tắt cho người phát triển)

```bash
bun install            # hoặc: npm install
bun run typecheck      # kiểm tra kiểu
bun run build          # build giao diện vào dist/
DB_NAME=sontra_test php api/tests/run.php  # kiểm thử API trên CSDL riêng (tên kết thúc bằng _test)
```

Bộ kiểm thử xóa sạch dữ liệu. Vì vậy, luôn chạy với biến `DB_NAME` trỏ tới CSDL có tên kết thúc bằng `_test`. Không chạy trên CSDL thật.

## Cấu hình và bí mật

- Sao chép `api/.env.example` thành `api/.env` (máy phát triển) hoặc đặt tệp cấu hình ngoài `public_html` trên hosting (`<thư mục gốc tài khoản>/sontra-config/son-tra.env`). **Không commit tệp `.env` thật.**
- `bash deploy/check-secrets.sh` (chạy tự động trong `deploy/build-release.sh`) chặn phát hành nếu kho chứa tệp `.env` thật hoặc giá trị mật khẩu/khóa.

## Cơ sở dữ liệu và migration

- Lược đồ nằm trong `api/database/migrations/NNNN_ten.sql`, chạy theo thứ tự bằng `php api/bin/migrate.php` (xem trạng thái: `php api/bin/migrate.php --status`).
- Mỗi migration chỉ chạy một lần và được ghi vào bảng `schema_migrations` kèm mã băm. **Không sửa migration đã chạy**; thay đổi lược đồ phải là một migration mới.
- `0001_baseline.sql` là lược đồ trước khi có migration (an toàn chạy trên CSDL đang có dữ liệu).

## Triển khai

Xem **[docs/HUONG_DAN_TRIEN_KHAI.md](docs/HUONG_DAN_TRIEN_KHAI.md)**. Tóm tắt: `bash deploy/build-release.sh` tạo `release/public_html/`, tải lên hosting, rồi chạy `php api/bin/migrate.php`, `php api/bin/seed.php` và `php api/bin/create_admin.php`.

## Tài liệu

- `docs/SUA_LOI.md`: ánh xạ phát hiện → cách sửa → bằng chứng kiểm thử.
- `docs/BAO_CAO_PHAN_TICH_SON_TRA_SO.md`: phân tích mã nguồn ban đầu.
- `docs/spec/MASTER_SPEC_SON_TRA_SO_d7642915.md`: đặc tả chính thức (lưu ý: mô tả kiến trúc Next.js/D1 khác với mã hiện tại).
