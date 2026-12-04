#!/usr/bin/env bash
# Chặn phát hành khi kho mã chứa tệp cấu hình thật hoặc bí mật rõ ràng.
# Chạy từ thư mục gốc dự án:  bash deploy/check-secrets.sh
# Không thay thế công cụ quét chuyên dụng (gitleaks…), chỉ là hàng rào tối thiểu không cần cài thêm gì.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "    bỏ qua kiểm tra bí mật (không phải kho git)"
  exit 0
fi

fail=0

# 1. Tệp .env thật không được nằm trong kho (chỉ cho phép *.env.example).
tracked_env="$(git ls-files | grep -E '(^|/)\.env(\..+)?$' | grep -vE '\.env\.example$' || true)"
if [ -n "$tracked_env" ]; then
  echo "    LỖI: tệp cấu hình thật đang nằm trong kho:"
  echo "$tracked_env" | sed 's/^/      /'
  fail=1
fi

# 2. Mật khẩu hoặc khóa có giá trị trong các tệp mẫu/cấu hình được commit.
secret_lines="$(git grep -nE '^(DB_PASS|SMTP_PASS|ADMIN_PASSWORD|JOBS_TOKEN|[A-Z_]*SECRET[A-Z_]*|[A-Z_]*API_KEY)=.+' -- '*.env*' '*.ini' '*.htaccess' 2>/dev/null || true)"
if [ -n "$secret_lines" ]; then
  echo "    LỖI: có giá trị bí mật trong tệp được commit:"
  echo "$secret_lines" | sed -E 's/=.*/=<đã ẩn>/; s/^/      /'
  fail=1
fi

# 3. Khóa riêng tư.
if git grep -qE -- '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----' 2>/dev/null; then
  echo "    LỖI: phát hiện khóa riêng tư (PRIVATE KEY) trong kho."
  fail=1
fi

if [ "$fail" -ne 0 ]; then
  echo "    Kiểm tra bí mật: THẤT BẠI. Gỡ tệp khỏi kho (git rm --cached <tệp>) và đổi mật khẩu đã lộ."
  exit 1
fi
echo "    kiểm tra bí mật: đạt"
