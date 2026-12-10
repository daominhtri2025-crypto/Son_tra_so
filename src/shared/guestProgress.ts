/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B1 — Tiến độ của người học chưa đăng nhập, lưu trên trình duyệt. Khi đăng nhập, gửi lên
 * POST /progress/merge để máy chủ gộp theo Quy tắc 4.1 rồi xóa bản trên máy.
 * Điểm trắc nghiệm kèm "proof" do máy chủ ký nên không tự khai được.
 *
 * Khách vãng lai chỉ giữ tiến độ trong MỘT phiên trình duyệt: tắt hẳn trình duyệt rồi mở lại là khách mới.
 * Dấu phiên là một cookie phiên (không có hạn, trình duyệt tự xóa khi đóng) dùng chung cho mọi thẻ; mở trang
 * mà không thấy dấu phiên thì xóa mọi dữ liệu học tạm của lần trước (xem startGuestSession).
 */

import { LearnerProgress } from '../types';
import { readJson, removeKey, writeJson } from './storage';
import { PERSONA_KEY } from './persona';

export const GUEST_LEARNER_ID = 'guest';
const KEY = 'st.guestProgress';
const SESSION_COOKIE = 'st_guest_session';
const SESSION_FALLBACK = 'st.guestSession';

/**
 * Dữ liệu học tạm của khách, bị xóa khi bắt đầu phiên trình duyệt mới. Thiết lập trợ năng và thông tin riêng của
 * người dùng trên máy (cỡ chữ, bản Dễ/Đầy đủ, Android/iPhone, số tổng đài ngân hàng) KHÔNG nằm ở đây vì không phải
 * tiến trình học; người cao tuổi mở lại máy vẫn thấy chữ to như đã chọn.
 */
export const GUEST_SESSION_KEYS = [KEY, PERSONA_KEY, 'st.easy.closedSections'];

function hasSessionMark(): boolean {
  try {
    if (navigator.cookieEnabled) return document.cookie.split(';').some((c) => c.trim().startsWith(`${SESSION_COOKIE}=`));
    return window.sessionStorage.getItem(SESSION_FALLBACK) === '1';
  } catch {
    return false;
  }
}

function setSessionMark(): void {
  try {
    if (navigator.cookieEnabled) {
      // Không đặt Expires/Max-Age: cookie phiên, mất khi đóng trình duyệt; dùng chung giữa các thẻ.
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${SESSION_COOKIE}=1; Path=/; SameSite=Lax${secure}`;
    } else {
      window.sessionStorage.setItem(SESSION_FALLBACK, '1');
    }
  } catch {
    // Trình duyệt chặn cả cookie lẫn bộ nhớ phiên: dữ liệu khách chỉ còn trong trang đang mở.
  }
}

/**
 * Gọi MỘT lần trước khi dựng giao diện. Không có dấu phiên nghĩa là trình duyệt vừa được mở lại (hoặc lần đầu vào):
 * xóa sạch dữ liệu học tạm còn sót trên máy để giao diện hiện đúng trạng thái của khách mới.
 * Trả về true khi vừa bắt đầu phiên khách mới.
 */
export function startGuestSession(): boolean {
  if (hasSessionMark()) return false;
  GUEST_SESSION_KEYS.forEach(removeKey);
  setSessionMark();
  return true;
}

export type GuestProgress = LearnerProgress & { proof?: string };

export function loadGuestProgress(): GuestProgress[] {
  const rows = readJson<GuestProgress[]>(KEY, []);
  return Array.isArray(rows) ? rows.filter((r) => r && typeof r.lesson === 'number') : [];
}

export function saveGuestProgress(rows: GuestProgress[]): void {
  writeJson(KEY, rows);
}

export function clearGuestProgress(): void {
  removeKey(KEY);
}

/** Dữ liệu gửi lên máy chủ khi gộp. */
export function toMergeItems(rows: GuestProgress[]) {
  return rows.map((r) => ({ lesson: r.lesson, read: r.read, done: r.done, score: r.score, proof: r.proof }));
}
