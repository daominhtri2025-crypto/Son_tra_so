/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B1 — Tiến độ của người học chưa đăng nhập, lưu trên trình duyệt. Khi đăng nhập, gửi lên
 * POST /progress/merge để máy chủ gộp theo Quy tắc 4.1 rồi xóa bản trên máy.
 * Điểm trắc nghiệm kèm "proof" do máy chủ ký nên không tự khai được.
 */

import { LearnerProgress } from '../types';
import { readJson, removeKey, writeJson } from './storage';

export const GUEST_LEARNER_ID = 'guest';
const KEY = 'st.guestProgress';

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
