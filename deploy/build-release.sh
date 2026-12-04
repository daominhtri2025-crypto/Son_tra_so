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

echo "3/6 Kiểm tra cú pháp PHP và kiểm thử API"
# Kiểm thử API XÓA SẠCH CSDL nó dùng. Vì vậy kịch bản KHÔNG đọc thông tin CSDL từ api/.env
# (tệp này có thể đang chứa tài khoản của hosting) mà dùng cấu hình kiểm thử riêng:
#   1. tệp api/.env.test nếu có (không commit; mẫu: api/.env.example), hoặc
#   2. các biến SONTRA_TEST_DB_HOST/PORT/USER/PASS/NAME, mặc định theo XAMPP:
#      127.0.0.1 / 3306 / root / (mật khẩu trống) / sontra_test.
# Chỉ chạy trên MySQL của chính máy này (localhost) và CSDL có tên kết thúc bằng _test.
# Bỏ qua kiểm thử (không khuyến nghị):  SKIP_API_TESTS=1 bash deploy/build-release.sh
mkdir -p release
rm -rf release/public_html release/son-tra-so-release.tar.gz
TEST_LOG="release/kiem-thu.log"
if ! command -v php >/dev/null 2>&1; then
  echo "    bỏ qua (không có php trên máy này)"
else
  find api -name '*.php' -not -path 'api/tests/*' -print0 | xargs -0 -n1 php -l >/dev/null
  echo "    cú pháp PHP: đạt"
  if [ "${SKIP_API_TESTS:-0}" = "1" ]; then
    echo "    kiểm thử API: BỎ QUA theo yêu cầu (SKIP_API_TESTS=1). Gói chưa được kiểm thử tự động."
  else
    TEST_ENV="$(mktemp)"
    trap 'rm -f "$TEST_ENV"' EXIT
    if [ -f api/.env.test ]; then
      cp api/.env.test "$TEST_ENV"
      echo "    cấu hình kiểm thử: api/.env.test"
    else
      grep -vE '^(DB_HOST|DB_PORT|DB_USER|DB_PASS|DB_NAME)=' api/.env.example > "$TEST_ENV"
      {
        echo "DB_HOST=${SONTRA_TEST_DB_HOST:-127.0.0.1}"
        echo "DB_PORT=${SONTRA_TEST_DB_PORT:-3306}"
        echo "DB_USER=${SONTRA_TEST_DB_USER:-root}"
        echo "DB_PASS=${SONTRA_TEST_DB_PASS:-}"
        echo "DB_NAME=${SONTRA_TEST_DB_NAME:-${SONTRA_TEST_DB:-sontra_test}}"
      } >> "$TEST_ENV"
      echo "    cấu hình kiểm thử: mặc định XAMPP (không dùng thông tin CSDL trong api/.env)"
    fi
    test_value() { grep -E "^$1=" "$TEST_ENV" | tail -1 | cut -d= -f2- | tr -d "\"'\r"; }
    T_HOST="$(test_value DB_HOST)"; T_NAME="$(test_value DB_NAME)"; T_USER="$(test_value DB_USER)"
    case "$T_HOST" in
      127.0.0.1|localhost|::1) ;;
      *) echo "    TỪ CHỐI: DB_HOST kiểm thử là '$T_HOST'. Kiểm thử xóa sạch CSDL nên chỉ chạy trên MySQL của máy này."
         exit 1 ;;
    esac
    case "$T_NAME" in
      *_test) ;;
      *) echo "    TỪ CHỐI: tên CSDL kiểm thử '$T_NAME' phải kết thúc bằng _test."
         exit 1 ;;
    esac
    echo "    CSDL kiểm thử: $T_USER@$T_HOST/$T_NAME"
    # SONTRA_ENV_FILE được ưu tiên trước api/.env; xóa các biến DB_* của shell để không ghi đè tệp kiểm thử.
    run_test_php() { env -u DB_HOST -u DB_PORT -u DB_USER -u DB_PASS -u DB_NAME SONTRA_ENV_FILE="$TEST_ENV" php "$@"; }
    if ! run_test_php api/bin/create_database.php; then
      echo "    không tạo/kết nối được CSDL kiểm thử '$T_NAME' trên MySQL của máy này."
      echo "    Cách sửa: bật MySQL trong XAMPP Control Panel; nếu tài khoản root có mật khẩu thì chạy"
      echo "      SONTRA_TEST_DB_PASS='<mật-khẩu-root-cục-bộ>' bash deploy/build-release.sh"
      echo "    hoặc tạo tệp api/.env.test (chép từ api/.env.example, điền MySQL cục bộ, DB_NAME=sontra_test)."
      echo "    kiểm thử API: THẤT BẠI"
      exit 1
    fi
    if run_test_php api/tests/run.php > "$TEST_LOG" 2>&1; then
      echo "    kiểm thử API: đạt (nhật ký: $TEST_LOG)"
    else
      echo "    kiểm thử API: THẤT BẠI. Các kiểm thử lỗi (chi tiết đầy đủ trong $TEST_LOG):"
      grep -E "✗|Lỗi|Fatal|Warning" "$TEST_LOG" | head -30 | sed 's/^/      /'
      exit 1
    fi
  fi
fi

echo "4/6 Sắp xếp cấu trúc public_html"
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
echo "Lưu ý: gói không chứa api/.env. Giữ nguyên tệp cấu hình trên host khi cập nhật (xem HUONG_DAN_DEPLOY_LEN_HOST.md)."
