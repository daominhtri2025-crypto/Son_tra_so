/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kiểu dữ liệu và cách đọc phần lấy từ Cổng thông tin phường Sơn Trà.
 */

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';

export interface PortalSnapshot {
  sourceUrl: string;
  fetchedAt: string | null;
  /** Lần lấy gần nhất bị lỗi, đang hiện bản cũ. */
  stale: boolean;
}

export interface ScheduleData extends PortalSnapshot {
  items: { title: string; date: string | null; url: string; fileUrl: string | null }[];
}

export interface DirectoryData extends PortalSnapshot {
  showPhones: boolean;
  groups: { name: string; people: { name: string; title: string; phone?: string }[] }[];
}

/** "2026-09-14" → "14/09/2026". */
export const shortDate = (iso: string): string => iso.slice(0, 10).split('-').reverse().join('/');

export const dateTimeVn = (iso: string): string =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

export function usePortal<T extends PortalSnapshot>(path: '/portal/schedule' | '/portal/directory') {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await apiClient.request<T>({ method: 'GET', path });
    if (res.status === 200) setData(res.body);
    else setError(res.body.error || 'Không tải được dữ liệu.');
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, reload: load };
}
