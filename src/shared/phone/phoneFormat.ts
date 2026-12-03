/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cách trình bày số điện thoại để người dân tự bấm trên điện thoại (không dùng liên kết tel:, vì trên máy tính
 * nó bật hộp thoại chọn ứng dụng).
 */

export interface PhoneDisplay {
  /** Số hiển thị lớn. */
  primary: string;
  /** Cách bấm khác (nếu có). */
  alternative: string | null;
  /** Chuỗi đưa vào bộ nhớ tạm khi bấm "Sao chép số". */
  copyValue: string;
}

/** Số có mã vùng và cách bấm tắt riêng. Tổng đài 1022 Đà Nẵng: (0236) 1022 hoặc *1022. */
const KNOWN: Record<string, PhoneDisplay> = {
  '1022': { primary: '(0236) 1022', alternative: '*1022', copyValue: '02361022' },
};

export function describePhone(phone: string): PhoneDisplay {
  const trimmed = phone.trim();
  return KNOWN[trimmed] ?? { primary: trimmed, alternative: null, copyValue: trimmed.replace(/[^\d+*#]/g, '') };
}
