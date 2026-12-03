/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Số điện thoại hỗ trợ cho người dân. Thứ tự ưu tiên: số của ca đang trực / số chung do quản trị đặt
 * (GET /api/support/info, lưu lại trên máy để dùng khi mất mạng) → VITE_SUPPORT_PHONE lúc build → tổng đài 1022.
 */

import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { readJson, writeJson } from './storage';

export interface Hotline {
  label: string;
  phone: string;
  note: string;
}

export interface PublicGroup {
  id: number;
  name: string;
}

const buildTimeSupport = (import.meta.env.VITE_SUPPORT_PHONE as string | undefined)?.trim() || null;
const CACHE_KEY = 'st.supportInfo';
const FALLBACK = '1022';

interface SupportInfo {
  phone: string | null;
  onShift: boolean;
  groups: PublicGroup[];
}

let pending: Promise<SupportInfo | null> | null = null;

/** Gọi API một lần cho cả trang; lỗi mạng thì dùng bản đã lưu trên máy. */
function fetchInfo(): Promise<SupportInfo | null> {
  pending ??= apiClient.request<SupportInfo>({ method: 'GET', path: '/support/info' }).then((res) => {
    if (res.status !== 200) return null;
    writeJson(CACHE_KEY, res.body);
    return res.body;
  });
  return pending;
}

export function useSupportInfo(): { phone: string; onShift: boolean; groups: PublicGroup[] } {
  const [info, setInfo] = useState<SupportInfo | null>(() => readJson<SupportInfo | null>(CACHE_KEY, null));
  useEffect(() => {
    let alive = true;
    void fetchInfo().then((fresh) => {
      if (alive && fresh) setInfo(fresh);
    });
    return () => {
      alive = false;
    };
  }, []);
  return {
    phone: info?.phone || buildTimeSupport || FALLBACK,
    onShift: info?.onShift ?? false,
    groups: info?.groups ?? [],
  };
}

/** Các số khẩn cấp cố định (trang "Tôi vừa bị lừa"). Số hỗ trợ của phường được thêm vào lúc hiển thị. */
export const HOTLINES: Hotline[] = [
  { label: 'Công an (khẩn cấp)', phone: '113', note: 'Báo ngay khi bị lừa chuyển tiền hoặc bị đe dọa' },
  { label: 'Tổng đài Đà Nẵng', phone: '1022', note: 'Hỏi đáp, phản ánh về dịch vụ công của thành phố' },
];

export function supportHotline(phone: string): Hotline | null {
  return phone === FALLBACK ? null : { label: 'Tổ hỗ trợ số phường Sơn Trà', phone, note: 'Tình nguyện viên hướng dẫn qua điện thoại' };
}

export function telHref(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}
