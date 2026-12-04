/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cổng người thẩm định (Công an phường, ngân hàng…): xem các bài cơ quan mình cần duyệt, đọc đúng phiên bản
 * đã chụp, rồi "Duyệt" hoặc "Yêu cầu sửa" (bắt buộc ghi nội dung cần sửa).
 */

import React, { useEffect, useState } from 'react';
import { UserContext } from '../../types';
import { apiClient } from '../../services/apiClient';
import { formatDate, ORG_LABEL, ReviewRequest, reviewOutcome } from './model';
import { SnapshotPreview } from './SnapshotPreview';
import { CheckCircle2, ClipboardCheck, MessageSquareWarning } from 'lucide-react';
import { useBusy } from '../../shared/ui/busy';

export const ReviewerPortal: React.FC<{ currentUser: UserContext }> = ({ currentUser }) => {
  const [requests, setRequests] = useState<ReviewRequest[]>([]);
  const [open, setOpen] = useState<ReviewRequest | null>(null);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    const res = await apiClient.request<{ requests: ReviewRequest[] }>({ method: 'GET', path: '/reviews' });
    if (res.status === 200) setRequests(res.body.requests);
  };

  useEffect(() => {
    void load();
  }, []);

  const openRequest = async (id: number) => {
    setMessage(null);
    setNote('');
    const res = await apiClient.request<{ request: ReviewRequest }>({ method: 'GET', path: `/reviews/${id}` });
    if (res.status === 200) setOpen(res.body.request);
  };

  const [deciding, decide] = useBusy(async (decision: 'approved' | 'changes_requested', publish: boolean = false) => {
    if (!open) return;
    const res = await apiClient.request<{ request: ReviewRequest & { published?: boolean } }>({
      method: 'POST',
      path: `/reviews/${open.id}/decision`,
      body: { decision, note: note || null, publish },
    });
    if (res.status === 200) {
      const approved = publish
        ? res.body.request.published
          ? 'Đã duyệt và đăng bài cho người dân.'
          : 'Đã duyệt phần của cơ quan mình. Bài chỉ đăng được khi các cơ quan còn lại cũng duyệt.'
        : 'Đã duyệt phiên bản này.';
      setMessage({ ok: true, text: decision === 'approved' ? approved : 'Đã gửi yêu cầu sửa cho người biên tập.' });
      setOpen(null);
      void load();
    } else setMessage({ ok: false, text: res.body.error || 'Không ghi nhận được kết quả.' });
  });

  const pending = requests.filter((r) => r.status === 'pending');
  const done = requests.filter((r) => r.status !== 'pending');

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2">
        <h2 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <ClipboardCheck className="w-7 h-7 text-ocean-800" aria-hidden="true" /> Thẩm định chuyên môn
        </h2>
        <p className="text-gray-800">
          {currentUser.fullName} · {ORG_LABEL[currentUser.reviewerOrg ?? ''] ?? currentUser.organization}. Mỗi yêu cầu gắn với một phiên bản cố
          định; bài sửa sau khi gửi sẽ thành yêu cầu mới.
        </p>
        {message && (
          <p role="status" className={`fade-up font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
            {message.text}
          </p>
        )}
      </section>

      {open ? (
        <section className="bg-white rounded-3xl border border-ocean-700 p-5 space-y-4">
          <button type="button" onClick={() => setOpen(null)} className="min-h-[44px] font-bold text-ocean-900 underline">
            ← Quay lại danh sách
          </button>
          <p className="text-sm text-gray-800">
            Bài #{open.lesson} · phiên bản {open.versionId} · gửi ngày {formatDate(open.createdAt)}
          </p>
          {open.snapshot && <SnapshotPreview snapshot={open.snapshot} />}
          {open.status === 'pending' && (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <label className="block">
                <span className="block font-bold text-gray-900 mb-1">Ghi chú (bắt buộc khi yêu cầu sửa)</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="w-full border border-slate-500 rounded-xl p-3" />
              </label>
              <div className="flex flex-wrap gap-3" aria-busy={deciding}>
                {deciding && <p role="status" className="w-full font-bold text-gray-900">Đang ghi nhận…</p>}
                <button
                  type="button"
                  onClick={() => decide('approved', true)}
                  disabled={deciding}
                  className="min-h-[48px] px-5 rounded-xl bg-ocean-800 hover:bg-ocean-900 text-white font-black flex items-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> Phê duyệt &amp; Đăng bài
                </button>
                <button
                  type="button"
                  onClick={() => decide('approved')}
                  disabled={deciding}
                  className="min-h-[48px] px-5 rounded-xl border border-ocean-700 text-ocean-900 bg-white font-black flex items-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> Duyệt phiên bản này
                </button>
                <button
                  type="button"
                  onClick={() => decide('changes_requested')}
                  disabled={deciding}
                  className="min-h-[48px] px-5 rounded-xl border-2 border-rose-700 text-rose-800 bg-white font-black flex items-center gap-2"
                >
                  <MessageSquareWarning className="w-5 h-5" aria-hidden="true" /> Yêu cầu sửa
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          <RequestList title={`Đang chờ duyệt (${pending.length})`} items={pending} onOpen={openRequest} empty="Không có bài nào đang chờ." />
          <RequestList title="Đã xử lý" items={done} onOpen={openRequest} empty="Chưa có." />
        </>
      )}
    </div>
  );
};

const RequestList: React.FC<{ title: string; items: ReviewRequest[]; onOpen: (id: number) => void; empty: string }> = ({ title, items, onOpen, empty }) => (
  <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
    <h3 className="text-lg font-black text-gray-900">{title}</h3>
    {items.length === 0 ? (
      <p className="text-gray-700">{empty}</p>
    ) : (
      <ul className="divide-y divide-gray-200">
        {items.map((r) => (
          <li key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-gray-900">
              <strong>{r.lessonTitle}</strong> · phiên bản {r.versionId} · {reviewOutcome(r)}
              {r.method === 'proxy' && ' (điều phối viên xác nhận thay)'}
            </span>
            <button type="button" onClick={() => onOpen(r.id)} className="min-h-[44px] px-4 rounded-xl border border-ocean-700 text-ocean-900 font-bold">
              Xem
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
);
