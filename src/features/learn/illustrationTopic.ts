/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Chọn chủ đề cho hình minh họa của một bước từ chữ của bước (rồi tên bài, rồi miền năng lực).
 */

import {
  BatteryCharging, Camera, Download, HeartPulse, IdCard, LockKeyhole, LucideIcon, MessageCircle, Phone, QrCode, Search,
  Settings, ShieldAlert, Smartphone, Users, Video, Wallet, Wifi,
} from 'lucide-react';

/** Bố cục màn hình điện thoại vẽ trong hình. */
export type Scene = 'list' | 'call' | 'chat' | 'scan' | 'keypad' | 'alert' | 'form';

export interface Topic {
  label: string;
  scene: Scene;
  icon: LucideIcon;
}

const topic = (label: string, scene: Scene, icon: LucideIcon): Topic => ({ label, scene, icon });

const DEVICE = topic('Dùng điện thoại', 'list', Smartphone);
const SCAM = topic('Cảnh giác lừa đảo', 'alert', ShieldAlert);
const MONEY = topic('Thanh toán số', 'form', Wallet);
const PAPERS = topic('Giấy tờ, dịch vụ công', 'form', IdCard);
const CHAT = topic('Nhắn tin, Zalo', 'chat', MessageCircle);
const SEARCH = topic('Tra cứu thông tin', 'form', Search);

/** Thứ tự là mức ưu tiên: dấu hiệu nguy hiểm đứng trước, chủ đề chung đứng sau. */
const RULES: Array<[RegExp, Topic]> = [
  [/lừa|giả danh|giả mạo|đáng ngờ|tin giả|tin đồn|trúng thưởng|link lạ|đường link|quảng cáo/i, SCAM],
  [/wi-?fi|\b[345]G\b|dữ liệu di động|mạng internet/i, topic('Wifi và dữ liệu', 'list', Wifi)],
  [/otp|mật khẩu|mã pin|khóa màn hình|vân tay|xác thực|riêng tư/i, topic('Mật khẩu, mã bí mật', 'keypad', LockKeyhole)],
  [/\bQR\b|quét mã/i, topic('Quét mã QR', 'scan', QrCode)],
  [/vneid|căn cước|giấy tờ|hồ sơ|dịch vụ công|thủ tục/i, PAPERS],
  [/ngân hàng|chuyển khoản|thanh toán|hóa đơn|số tiền|tiền điện|tiền nước|ví điện tử/i, MONEY],
  [/khám bệnh|đặt lịch khám|sức khỏe|thuốc|y tế|bác sĩ/i, topic('Y tế số', 'form', HeartPulse)],
  [/vào cài đặt|âm lượng|cỡ chữ|xoay màn hình/i, topic('Cài đặt điện thoại', 'list', Settings)],
  [/gọi (có )?video|cuộc gọi video|video call|giọng nói/i, topic('Gọi video', 'call', Video)],
  [/tin nhắn|nhắn tin|zalo|nhóm|chia sẻ/i, CHAT],
  [/gọi|nghe máy|danh bạ|ống nghe|1022/i, topic('Gọi điện thoại', 'call', Phone)],
  [/chụp|camera|máy ảnh|xem lại ảnh/i, topic('Chụp và xem ảnh', 'scan', Camera)],
  [/(^|\s)pin(?=$|[\s,.])|sạc/, topic('Pin và sạc', 'list', BatteryCharging)],
  [/cài ứng dụng|kho ứng dụng|ch play|app store|cập nhật|bộ nhớ|tải ứng dụng/i, topic('Cài và cập nhật ứng dụng', 'list', Download)],
  [/cài đặt|cỡ chữ|âm thanh|âm lượng|màn hình/i, topic('Cài đặt điện thoại', 'list', Settings)],
  [/tra cứu|tìm kiếm|cổng thông tin|trang web|địa chỉ/i, SEARCH],
  [/người cao tuổi|lắng nghe|tình nguyện/i, topic('Hỗ trợ người dân', 'chat', Users)],
];

const BY_AREA: Record<string, Topic> = { M0: DEVICE, M1: SEARCH, M2: CHAT, M3: PAPERS, M4: MONEY, M5: SCAM };

export function topicFor(stepText: string, lessonTitle: string, areaCode?: string | null): Topic {
  for (const text of [stepText, lessonTitle]) {
    const found = RULES.find(([pattern]) => pattern.test(text));
    if (found) return found[1];
  }
  return BY_AREA[areaCode ?? ''] ?? DEVICE;
}
