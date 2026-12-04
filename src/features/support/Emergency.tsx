/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B6/B5 — Trang khẩn cấp "Tôi vừa bị lừa" (/khan-cap). Hiển thị được khi mất mạng (Service Worker lưu sẵn),
 * không gọi máy chủ. Số tổng đài ngân hàng của người học chỉ lưu trên chính máy này.
 * Nội dung các bước cần Công an phường thẩm định trước khi đưa vào thí điểm (xem PR).
 */

import React, { useState } from 'react';
import { HOTLINES, supportHotline, useSupportInfo } from '../../shared/support';
import { PhoneCard } from '../../shared/phone/PhoneNumber';
import { readJson, writeJson } from '../../shared/storage';
import { navigate, PATHS } from '../../shared/navigation';
import { AlertTriangle, Save, Home, PhoneIncoming } from 'lucide-react';
import { ChecklistProgress, CheckToggle, useChecklist } from '../../shared/ui/checklist';

const BANK_KEY = 'st.myBankHotline';

const STEPS: { title: string; text: string; action?: 'bank' | 'phones' | 'callback' }[] = [
  { title: 'Dừng lại ngay', text: 'Không chuyển thêm tiền, không đọc mã OTP cho bất kỳ ai, kể cả người xưng là công an, ngân hàng.' },
  { title: 'Khóa tài khoản, thẻ', text: 'Gọi ngay tổng đài ngân hàng của mình (số in ở mặt sau thẻ) để khóa tài khoản và thẻ.', action: 'bank' },
  { title: 'Trình báo', text: 'Gọi 113 hoặc đến Công an phường gần nhất để trình báo.', action: 'phones' },
  { title: 'Giữ bằng chứng', text: 'Giữ lại tin nhắn, số điện thoại, số tài khoản đã chuyển tiền. Không xóa cuộc trò chuyện.' },
  { title: 'Nhờ người giúp', text: 'Báo cho người thân và tình nguyện viên của tổ dân phố để được giúp đỡ.', action: 'callback' },
];

const ACTION_LABEL = { bank: 'Số ngân hàng của tôi', phones: 'Xem số cần gọi', callback: 'Nhờ gọi lại' } as const;

/** Đưa tới phần có sẵn trên trang này, hoặc trang Nhờ gọi lại. */
const goTo = (action: keyof typeof ACTION_LABEL) => {
  if (action === 'callback') return navigate(PATHS.callback);
  const target = document.getElementById(action === 'bank' ? 'bank-title' : 'phones');
  target?.scrollIntoView({ block: 'start' });
  target?.focus();
};

export const Emergency: React.FC = () => {
  const { phone: helpPhone } = useSupportInfo();
  const ward = supportHotline(helpPhone);
  const hotlines = ward ? [HOTLINES[0], ward, ...HOTLINES.slice(1)] : HOTLINES;
  const [bank, setBank] = useState<{ name: string; phone: string }>(() => readJson(BANK_KEY, { name: '', phone: '' }));
  const [draft, setDraft] = useState(bank);
  const [saved, setSaved] = useState(false);
  const check = useChecklist(STEPS.length);

  const saveBank = (e: React.FormEvent) => {
    e.preventDefault();
    const next = { name: draft.name.trim(), phone: draft.phone.replace(/[^\d+ ]/g, '').trim() };
    setBank(next);
    writeJson(BANK_KEY, next);
    setSaved(true);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-lg">
      <div className="rounded-3xl bg-white border-2 border-rose-300 p-6 space-y-3">
        <p className="inline-block rounded-full bg-rose-50 text-rose-800 text-sm font-bold px-3 py-1">Hỗ trợ an toàn số</p>
        <h2 className="text-3xl font-black text-gray-900 flex items-center gap-3">
          <AlertTriangle className="w-9 h-9 shrink-0 text-rose-700" aria-hidden="true" /> Tôi vừa bị lừa
        </h2>
        <p className="text-xl text-gray-800">Bình tĩnh. Làm ngay các bước dưới đây. Trang này mở được cả khi không có mạng.</p>
      </div>

      <section id="phones" tabIndex={-1} aria-label="Số điện thoại cần gọi" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {bank.phone && <PhoneCard label={`Ngân hàng ${bank.name}`.trim()} phone={bank.phone} tone="accent" />}
        {hotlines.map((h) => (
          <PhoneCard key={h.phone} label={h.label} phone={h.phone} note={h.note} tone={h.phone === '113' ? 'danger' : 'default'} />
        ))}
        <button
          type="button"
          onClick={() => navigate(PATHS.callback)}
          className="min-h-[72px] rounded-2xl border-2 border-ocean-800 bg-white text-ocean-900 hover:bg-ocean-50 p-4 text-xl font-black flex items-center justify-center gap-3 focus:outline-none focus:ring-4 focus:ring-amber-400"
        >
          <PhoneIncoming className="w-8 h-8 shrink-0" aria-hidden="true" /> Nhờ tình nguyện viên gọi lại
        </button>
      </section>

      <section aria-labelledby="steps-title" className="space-y-3">
        <h3 id="steps-title" className="text-2xl font-black text-gray-900">
          Làm theo thứ tự
        </h3>
        <p className="text-base text-gray-800">Làm xong bước nào thì đánh dấu để khỏi sót. Đánh dấu chỉ hiện trên màn hình này, không gửi trình báo cho ai.</p>
        <ChecklistProgress count={check.count} total={check.total} label="Các bước đã đánh dấu" />
        <ol className="space-y-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className={`nav-item rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap gap-4 sm:items-center ${check.isDone(i) ? 'bg-ocean-50 border-ocean-300' : 'bg-white border-slate-200'}`}>
              <div className="flex gap-4 flex-1 sm:basis-80">
                <span className={`w-12 h-12 rounded-full text-white text-2xl font-black flex items-center justify-center shrink-0 ${i < 2 ? 'bg-rose-700' : 'bg-ocean-800'}`}>
                  {i + 1}
                </span>
                <div>
                  <p className="text-xl font-black text-gray-900">{step.title}</p>
                  <p className="text-lg text-gray-800">{step.text}</p>
                </div>
              </div>
              {step.action && (
                <button
                  type="button"
                  onClick={() => goTo(step.action!)}
                  className={`min-h-[52px] px-4 rounded-xl text-base font-bold shrink-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                    i < 2 ? 'bg-rose-700 hover:bg-rose-800 text-white' : 'bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900'
                  }`}
                >
                  {ACTION_LABEL[step.action]}
                </button>
              )}
              <CheckToggle step={i + 1} checked={check.isDone(i)} onToggle={() => check.toggle(i)} />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="bank-title" className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h3 id="bank-title" tabIndex={-1} className="text-2xl font-black text-gray-900">
          Số tổng đài ngân hàng của tôi
        </h3>
        <p className="text-base text-gray-800">Chỉ lưu trên máy này, không gửi đi đâu. Lưu sẵn để khi cần thấy ngay số mà bấm.</p>
        <form onSubmit={saveBank} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-base font-bold text-gray-900 mb-1">Tên ngân hàng</span>
            <input
              value={draft.name}
              onChange={(e) => {
                setDraft({ ...draft, name: e.target.value });
                setSaved(false);
              }}
              placeholder="Ví dụ: Agribank"
              className="w-full min-h-[56px] px-4 text-xl border-2 border-slate-400 rounded-xl"
            />
          </label>
          <label className="block">
            <span className="block text-base font-bold text-gray-900 mb-1">Số tổng đài (mặt sau thẻ)</span>
            <input
              value={draft.phone}
              inputMode="tel"
              onChange={(e) => {
                setDraft({ ...draft, phone: e.target.value });
                setSaved(false);
              }}
              placeholder="Ví dụ: 1900 xxxx"
              className="w-full min-h-[56px] px-4 text-xl border-2 border-slate-400 rounded-xl"
            />
          </label>
          <button
            type="submit"
            className="sm:col-span-2 min-h-[64px] rounded-2xl bg-ocean-800 hover:bg-ocean-900 text-white text-xl font-black flex items-center justify-center gap-2"
          >
            <Save className="w-6 h-6" aria-hidden="true" /> {saved ? 'Đã lưu trên máy này' : 'Lưu số này'}
          </button>
        </form>
      </section>

      <button
        type="button"
        onClick={() => navigate(PATHS.home)}
        className="min-h-[56px] px-5 rounded-xl border border-slate-300 text-gray-900 font-bold flex items-center gap-2 bg-white hover:bg-ocean-50"
      >
        <Home className="w-6 h-6" aria-hidden="true" /> Về trang chủ
      </button>
    </div>
  );
};
