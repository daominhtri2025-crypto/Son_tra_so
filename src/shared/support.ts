/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Số điện thoại hỗ trợ hiển thị cho người dân. Số của tổ hỗ trợ phường đặt lúc build bằng VITE_SUPPORT_PHONE
 * (thông tin công khai, không phải bí mật); chưa đặt thì không hiện nút đó.
 */

export interface Hotline {
  label: string;
  phone: string;
  note: string;
}

const localSupport = (import.meta.env.VITE_SUPPORT_PHONE as string | undefined)?.trim();

export const HOTLINES: Hotline[] = [
  { label: 'Công an (khẩn cấp)', phone: '113', note: 'Báo ngay khi bị lừa chuyển tiền hoặc bị đe dọa' },
  ...(localSupport ? [{ label: 'Tổ hỗ trợ số phường Sơn Trà', phone: localSupport, note: 'Tình nguyện viên hướng dẫn qua điện thoại' }] : []),
  { label: 'Tổng đài Đà Nẵng', phone: '1022', note: 'Hỏi đáp, phản ánh về dịch vụ công của thành phố' },
];

/** Số để nút "Nhờ người giúp" gọi: ưu tiên tổ hỗ trợ của phường, nếu chưa có thì tổng đài 1022. */
export const HELP_PHONE = localSupport || '1022';

export function telHref(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}
