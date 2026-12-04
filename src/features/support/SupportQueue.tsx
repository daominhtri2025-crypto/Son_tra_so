/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Hàng đợi "Nhờ người gọi lại" của tình nguyện viên (tổ được giao + yêu cầu chưa rõ tổ) và quản trị viên (mọi tổ).
 * Ghi lại kết quả từng cuộc gọi để tính tỷ lệ ca hỗ trợ được giải quyết.
 */

import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { CopyButton } from '../../shared/phone/PhoneNumber';
import { StatCard } from '../../shared/ui/StatCard';
import { RefreshCw } from 'lucide-react';
import { Pagination, usePagination } from '../../shared/ui/Pagination';

export interface SupportRequest {
  id: number;
  fullName: string;
  phone: string;
  groupName: string | null;
  lesson: number | null;
  lessonTitle: string | null;
  topic: string;
  status: 'new' | 'assigned' | 'contacted' | 'resolved' | 'unreachable' | 'closed';
  assigneeName: string | null;
  note: string | null;
  createdAt: string;
}

const STATUS_LABEL: Record<SupportRequest['status'], string> = {
  new: 'Mới',
  assigned: 'Đã nhận',
  contacted: 'Đã gọi, đang hỗ trợ',
  resolved: 'Đã giải quyết',
  unreachable: 'Không liên lạc được',
  closed: 'Đóng',
};

const ACTIONS: { status: SupportRequest['status']; label: string; tone: string }[] = [
  { status: 'assigned', label: 'Tôi nhận', tone: 'border border-ocean-700 text-ocean-900 bg-white' },
  { status: 'contacted', label: 'Đã gọi', tone: 'border-2 border-marine-700 text-marine-900 bg-white' },
  { status: 'unreachable', label: 'Không nghe máy', tone: 'border-2 border-amber-700 text-amber-900 bg-white' },
  { status: 'resolved', label: 'Đã giải quyết', tone: 'bg-ocean-800 text-white' },
];

export const SupportQueue: React.FC = () => {
  const [items, setItems] = useState<SupportRequest[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const paged = usePagination(items, 5);

  const load = async () => {
    const res = await apiClient.request<{ requests: SupportRequest[] }>({ method: 'GET', path: '/volunteer/support-requests' });
    if (res.status === 200) setItems(res.body.requests);
    else setError(res.body.error || 'Không tải được hàng đợi.');
  };

  useEffect(() => {
    void load();
  }, []);

  const update = async (id: number, status: SupportRequest['status']) => {
    setError(null);
    const res = await apiClient.request<{ request: SupportRequest }>({
      method: 'PUT',
      path: `/volunteer/support-requests/${id}`,
      body: { status, note: notes[id] || null },
    });
    if (res.status !== 200) {
      setError(res.body.error || 'Không cập nhật được.');
      return;
    }
    setItems((prev) =>
      ['resolved', 'closed'].includes(status) ? prev.filter((r) => r.id !== id) : prev.map((r) => (r.id === id ? res.body.request : r))
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-black text-gray-900">Nhờ người gọi lại ({items.length} yêu cầu đang mở)</h3>
        <button type="button" onClick={load} className="min-h-[44px] px-4 rounded-xl border border-slate-500 font-bold flex items-center gap-2">
          <RefreshCw className="w-4 h-4" aria-hidden="true" /> Tải lại
        </button>
      </div>
      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard label="Mới, chưa ai nhận" value={items.filter((r) => r.status === 'new').length} />
          <StatCard label="Đã có người nhận" value={items.filter((r) => r.status === 'assigned' || r.status === 'contacted').length} />
          <StatCard label="Không liên lạc được" value={items.filter((r) => r.status === 'unreachable').length} />
        </div>
      )}
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-gray-700">Không có yêu cầu nào đang chờ.</p>
      ) : (
        <ul className="space-y-3">
          {paged.items.map((r) => (
            <li key={r.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-black text-gray-900">
                    {r.fullName} · {r.groupName ?? 'Chưa rõ tổ'}
                  </p>
                  <p className="text-gray-900">{r.topic}</p>
                  <p className="text-sm text-gray-800">
                    {new Date(r.createdAt).toLocaleString('vi-VN')} · {STATUS_LABEL[r.status]}
                    {r.assigneeName && ` · ${r.assigneeName}`}
                    {r.lessonTitle && ` · Bài: ${r.lessonTitle}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-black text-gray-900 select-all">{r.phone}</span>
                  <CopyButton value={r.phone.replace(/[^\d+]/g, '')} />
                </div>
              </div>
              <input
                className="w-full min-h-[44px] px-3 border border-slate-500 rounded-xl"
                placeholder={r.note ?? 'Ghi chú kết quả cuộc gọi'}
                value={notes[r.id] ?? ''}
                onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
              />
              <div className="flex flex-wrap gap-2">
                {ACTIONS.map((a) => (
                  <button key={a.status} type="button" onClick={() => update(r.id, a.status)} className={`min-h-[44px] px-4 rounded-xl font-bold ${a.tone}`}>
                    {a.label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="yêu cầu gọi lại" />
    </section>
  );
};
