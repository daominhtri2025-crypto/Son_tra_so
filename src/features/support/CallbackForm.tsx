/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * "Nhờ người gọi lại" (/nho-goi-lai?bai=N): người dân để lại tên, số điện thoại, tổ dân phố và điều cần hỏi;
 * yêu cầu vào hàng đợi của tình nguyện viên. Mỗi lần gửi có clientId riêng nên bấm lại không tạo trùng.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { UserContext } from '../../types';
import { apiClient } from '../../services/apiClient';
import { navigate, PATHS } from '../../shared/navigation';
import { useSupportInfo } from '../../shared/support';
import { PhoneCard } from '../../shared/phone/PhoneNumber';
import { readCallbackDraft, saveCallbackDraft } from '../chat/chatModel';
import { CheckCircle2, PhoneIncoming, Loader2 } from 'lucide-react';

function newClientId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `cb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const field = 'w-full min-h-[56px] px-4 text-xl border-4 border-gray-400 rounded-2xl';

export const CallbackForm: React.FC<{ currentUser: UserContext | null }> = ({ currentUser }) => {
  const { phone: helpPhone, groups } = useSupportInfo();
  const lessonNo = useMemo(() => {
    const value = new URLSearchParams(window.location.search).get('bai');
    return value !== null && /^\d+$/.test(value) ? Number(value) : null;
  }, []);
  const [clientId] = useState(newClientId);
  // Câu đã hỏi trợ lý (nếu bác chuyển sang từ đó) được điền sẵn, bác sửa được trước khi gửi.
  const [draft] = useState(readCallbackDraft);
  useEffect(() => saveCallbackDraft(''), []);
  const [form, setForm] = useState({
    fullName: currentUser?.fullName ?? '',
    phone: currentUser?.phone ?? '',
    groupId: '',
    topic: draft,
    consent: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await apiClient.request({
      method: 'POST',
      path: '/support/requests',
      body: { ...form, groupId: form.groupId ? Number(form.groupId) : null, lessonNo, clientId },
    });
    setBusy(false);
    if (res.status === 200 || res.status === 201) setSent(true);
    else setError(res.body.error || 'Chưa gửi được. Bác thử lại hoặc gọi trực tiếp nhé.');
  };

  if (sent) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border-4 border-ocean-800 p-6 space-y-4 text-lg">
        <p className="text-2xl font-black text-ocean-900 flex items-center gap-3">
          <CheckCircle2 className="w-9 h-9" aria-hidden="true" /> Đã nhận yêu cầu
        </p>
        <p className="text-gray-900">Tình nguyện viên sẽ gọi lại cho bác theo số {form.phone}. Bác để ý điện thoại nhé.</p>
        <button type="button" onClick={() => navigate(PATHS.home)} className="min-h-[56px] px-6 rounded-2xl bg-ocean-800 text-white font-black">
          Về trang chủ
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-5 text-lg">
      <PhoneCard label="Bấm số này trên điện thoại để gọi" phone={helpPhone} />
      <form onSubmit={submit} className="bg-white rounded-3xl border-4 border-gray-300 p-6 space-y-4">
        <h2 className="text-2xl font-black text-gray-900 flex items-center gap-3">
          <PhoneIncoming className="w-8 h-8 text-ocean-800" aria-hidden="true" /> Nhờ người gọi lại
        </h2>
        <label className="block">
          <span className="block font-bold text-gray-900 mb-1">Họ tên</span>
          <input className={field} required minLength={2} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        </label>
        <label className="block">
          <span className="block font-bold text-gray-900 mb-1">Số điện thoại để gọi lại</span>
          <input className={field} required inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        {groups.length > 0 && (
          <label className="block">
            <span className="block font-bold text-gray-900 mb-1">Tổ dân phố (nếu biết)</span>
            <select className={field} value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              <option value="">Không rõ</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          <span className="block font-bold text-gray-900 mb-1">Bác cần giúp việc gì?</span>
          <textarea
            className={`${field} py-3`}
            rows={3}
            required
            minLength={3}
            maxLength={500}
            placeholder="Ví dụ: không quét được mã QR để trả tiền"
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
          />
        </label>
        {lessonNo !== null && <p className="text-base text-gray-800">Đính kèm bài học số {lessonNo} để tình nguyện viên biết bác đang học bài nào.</p>}
        <label className="flex items-start gap-3 text-base text-gray-900">
          <input type="checkbox" className="w-7 h-7 mt-0.5 shrink-0" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          <span>Tôi đồng ý để tình nguyện viên dùng số điện thoại này gọi lại cho tôi.</span>
        </label>
        <button type="submit" disabled={busy} className="w-full min-h-[64px] rounded-2xl bg-rose-700 hover:bg-rose-800 text-white text-xl font-black">
          {busy && <Loader2 className="inline w-6 h-6 mr-2 align-[-0.2em] motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
        </button>
        {error && (
          <p role="alert" className="font-bold text-rose-800">
            {error}
          </p>
        )}
      </form>
    </div>
  );
};
