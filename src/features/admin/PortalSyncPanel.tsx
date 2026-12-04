/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Quản trị: lấy lịch công tác, danh bạ, tin nổi bật từ cổng phường ngay, xem kết quả thật, ẩn/hiện số di động.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { dateTimeVn } from '../portal/usePortal';

interface Status {
  feeds: { feed: string; label: string; sourceUrl: string; count: number; fetchedAt: string | null; attemptedAt: string | null; lastError: string | null }[];
  showPhones: boolean;
  backgroundEnabled: boolean;
  results?: { feed: string; label: string; ok: boolean; message: string }[];
}

const button =
  'min-h-[48px] px-4 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

export const PortalSyncPanel: React.FC<{ onNewsChanged: () => void }> = ({ onNewsChanged }) => {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiClient.request<Status>({ method: 'GET', path: '/admin/portal' });
    if (res.status === 200) setStatus(res.body);
    else setError(res.body.error || 'Không tải được trạng thái.');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sync = async (feed: string) => {
    if (busy) return;
    setBusy(feed);
    setError(null);
    const res = await apiClient.request<Status>({ method: 'POST', path: '/admin/portal/sync', body: { feed } });
    setBusy(null);
    if (res.status !== 200) {
      setError(res.body.error || 'Không lấy được dữ liệu.');
      return;
    }
    setStatus(res.body);
    if (res.body.results?.some((r) => r.feed === 'news' && r.ok)) onNewsChanged();
  };

  const setShowPhones = async (showPhones: boolean) => {
    setError(null);
    const res = await apiClient.request<Status>({ method: 'PUT', path: '/admin/portal/settings', body: { showPhones } });
    if (res.status === 200) setStatus((prev) => ({ ...res.body, results: prev?.results }));
    else setError(res.body.error || 'Không lưu được lựa chọn.');
  };

  return (
    <section aria-labelledby="portal-sync-title" className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h3 id="portal-sync-title" className="text-xl font-black text-gray-900">
            Dữ liệu từ Cổng phường Sơn Trà
          </h3>
          <p className="text-base text-gray-800">
            Lịch công tác, danh bạ điện thoại và tin nổi bật (kèm ảnh, tóm tắt ngắn, liên kết bài gốc). Tin đã có hoặc đã ẩn được giữ nguyên.
            {status && (status.backgroundEnabled ? ' Máy chủ tự lấy mỗi 6 giờ.' : ' Tự lấy định kỳ đang tắt (PORTAL_SYNC_ENABLED).')}
          </p>
        </div>
        <button type="button" disabled={busy !== null} onClick={() => sync('all')} className={`${button} shrink-0 bg-ocean-800 hover:bg-ocean-900 text-white`}>
          <RefreshCw className={`w-5 h-5 ${busy === 'all' ? 'animate-spin' : ''}`} aria-hidden="true" />
          {busy === 'all' ? 'Đang lấy, vui lòng chờ…' : 'Lấy dữ liệu ngay'}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-900 p-3 text-base">
          {error}
        </p>
      )}
      {status?.results && (
        <div role="status">
        <ul className="fade-up space-y-1">
          {status.results.map((r) => (
            <li key={r.feed} className={`rounded-xl border p-3 text-base flex items-start gap-2 ${r.ok ? 'bg-ocean-50 border-ocean-200 text-ocean-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
              {r.ok ? <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" /> : <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />}
              <span>
                <strong>{r.label}:</strong> {r.message}
              </span>
            </li>
          ))}
        </ul>
        </div>
      )}

      <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {status?.feeds.map((f) => (
          <li key={f.feed} className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-2">
            <p className="text-lg font-bold text-gray-900">{f.label}</p>
            <p className="text-base text-gray-800">
              {f.fetchedAt ? `${f.count} mục, cập nhật ${dateTimeVn(f.fetchedAt)}` : 'Chưa lấy lần nào.'}
            </p>
            {f.lastError && <p className="text-base text-rose-800">Lần gần nhất lỗi: {f.lastError}</p>}
            <div className="mt-auto flex flex-wrap gap-2">
              <button type="button" disabled={busy !== null} onClick={() => sync(f.feed)} aria-label={`Lấy lại ${f.label}`} className={`${button} bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900`}>
                {busy === f.feed ? 'Đang lấy…' : 'Lấy lại'}
              </button>
              <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Trang gốc: ${f.label}`} className={`${button} text-ocean-800 underline`}>
                Trang gốc <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>

      {status && (
        <label className="flex items-start gap-3 min-h-[48px] cursor-pointer">
          <input type="checkbox" checked={status.showPhones} onChange={(e) => setShowPhones(e.target.checked)} className="mt-1 w-6 h-6 accent-ocean-800" />
          <span className="text-base text-gray-900">
            <strong>Hiện số điện thoại di động trong Danh bạ.</strong> Số lấy từ trang công khai của phường. Bỏ chọn thì trang chỉ hiện họ tên và chức vụ.
          </span>
        </label>
      )}
    </section>
  );
};
