#!/usr/bin/env bash
# Đóng gói bản phát hành cho hosting chia sẻ: release/public_html + release/son-tra-so-release.tar.gz
# Chạy từ thư mục gốc dự án:  bash deploy/build-release.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "1/6 Kiểm tra kiểu TypeScript"
npx tsc --noEmit

echo "2/6 Build giao diện (Vite)"
npx vite build

echo "3/6 Kiểm tra cú pháp PHP"
if command -v php >/dev/null 2>&1; then
  find api -name '*.php' -not -path 'api/tests/*' -print0 | xargs -0 -n1 php -l >/dev/null
  TEST_DB="${SONTRA_TEST_DB:-sontra_test}"
  # Tự tạo CSDL kiểm thử nếu chưa có (không cần làm tay trong phpMyAdmin).
  if ! DB_NAME="$TEST_DB" php api/bin/create_database.php; then
    echo "    không tạo/kết nối được CSDL kiểm thử '$TEST_DB'. Kiểm tra MySQL đang chạy và thông tin DB trong api/.env."
    echo "    kiểm thử API: THẤT BẠI"
    exit 1
  fi
  mkdir -p release
  TEST_LOG="release/kiem-thu.log"
  if DB_NAME="$TEST_DB" php api/tests/run.php > "$TEST_LOG" 2>&1; then
    echo "    kiểm thử API: đạt"
  else
    echo "    kiểm thử API: THẤT BẠI. Các kiểm thử lỗi (chi tiết đầy đủ trong $TEST_LOG):"
    grep -E "✗|Lỗi|Fatal|Warning" "$TEST_LOG" | head -30 | sed 's/^/      /'
    exit 1
  fi
else
  echo "    bỏ qua (không có php trên máy này)"
fi

echo "4/6 Sắp xếp cấu trúc public_html"
rm -rf release
mkdir -p release/public_html/uploads/media
cp -R dist/. release/public_html/
mkdir -p release/public_html/api
cp -R api/. release/public_html/api/
rm -rf release/public_html/api/tests release/public_html/api/.env release/public_html/api/database/seed/.gitkeep
cp deploy/public.htaccess release/public_html/.htaccess
cp deploy/uploads.htaccess release/public_html/uploads/.htaccess
cp deploy/uploads.htaccess release/public_html/uploads/media/.htaccess
cp deploy/user.ini release/public_html/.user.ini
find release/public_html -name '.env*' ! -name '.htaccess' -delete || true

echo "5/6 Quét bí mật trong gói (gitleaks)"
if command -v gitleaks >/dev/null 2>&1; then
  if gitleaks dir release/public_html --redact --no-banner; then
    echo "    quét bí mật: đạt"
  else
    echo "    quét bí mật: PHÁT HIỆN bí mật trong gói. Gỡ tệp chứa bí mật khỏi gói rồi chạy lại."
    exit 1
  fi
elif [ "${SKIP_SECRET_SCAN:-0}" = "1" ]; then
  echo "    bỏ qua theo yêu cầu (SKIP_SECRET_SCAN=1). Không khuyến nghị khi phát hành thật."
else
  echo "    chưa cài gitleaks. Cài một lần: winget install Gitleaks.Gitleaks (Windows) rồi mở lại terminal."
  echo "    Muốn tạm bỏ qua (không khuyến nghị): SKIP_SECRET_SCAN=1 bash deploy/build-release.sh"
  exit 1
fi

echo "6/6 Nén gói phát hành"
# Nén NỘI DUNG của public_html (không kèm thư mục public_html) để khi giải nén trong public_html không bị lồng thư mục
tar -czf release/son-tra-so-release.tar.gz -C release/public_html .
echo "Hoàn tất: release/public_html và release/son-tra-so-release.tar.gz"
echo "Lưu ý: gói không chứa api/.env. Giữ nguyên tệp cấu hình trên host khi cập nhật (xem docs/HUONG_DAN_INET_A_Z.md)."
