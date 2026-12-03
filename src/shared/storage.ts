/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Đọc/ghi localStorage an toàn: chế độ riêng tư hoặc trình duyệt chặn lưu trữ thì trả về giá trị mặc định,
 * không làm hỏng trang.
 */

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Không lưu được (bộ nhớ đầy, chế độ riêng tư): bỏ qua, dữ liệu chỉ còn trong phiên hiện tại.
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // bỏ qua
  }
}
