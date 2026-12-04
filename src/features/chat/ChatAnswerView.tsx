/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Một câu trả lời của trợ lý: cảnh báo (nếu có), các bước ngắn, thẻ bài học, số hỗ trợ và nút chuyển người thật.
 */

import React from 'react';
import { AlertTriangle, ArrowRight, Newspaper, PhoneIncoming, ShieldAlert } from 'lucide-react';
import { CopyButton, PhoneInline } from '../../shared/phone/PhoneNumber';
import { describePhone } from '../../shared/phone/phoneFormat';
import { ChatAnswer } from './chatModel';

export const chatButton =
  'min-h-[48px] px-4 rounded-2xl text-base font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

/** Số tổng đài hiện dạng chữ để bác tự bấm trên điện thoại (không dùng liên kết tel:). */
export const HelpPhone: React.FC<{ phone?: string; label?: string }> = ({ phone = '1022', label = 'Gọi hỗ trợ:' }) => (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <p className="text-base text-slate-900">
      {label} <PhoneInline phone={phone} />
    </p>
    <CopyButton value={describePhone(phone).copyValue} className="min-h-[48px]" />
  </div>
);

const row = `${chatButton} w-full !justify-start text-left py-2 bg-white border border-slate-200 text-slate-900 hover:border-ocean-500 hover:bg-ocean-50`;
export const suggestionChip = `${chatButton} !justify-start text-left py-2 !rounded-full bg-slate-100 border border-slate-200 text-slate-900 hover:bg-ocean-50 hover:border-ocean-300`;

interface Props {
  answer: ChatAnswer;
  onOpenLesson: (lessonNo: number) => void;
  onOpenNews: (newsId: number) => void;
  onOpenPage: (path: string) => void;
  onAsk: (question: string) => void;
  onEmergency: () => void;
  onCallback: () => void;
}

export const ChatAnswerView: React.FC<Props> = ({ answer, onOpenLesson, onOpenNews, onOpenPage, onAsk, onEmergency, onCallback }) => {
  const alarm = answer.kind === 'emergency' || answer.kind === 'warning';
  const ward = answer.supportPhone && answer.supportPhone !== '1022' ? answer.supportPhone : null;
  return (
    <div className={`rounded-2xl p-4 space-y-3 border shadow-sm ${alarm ? 'bg-rose-50 border-rose-300' : 'bg-white border-slate-200'}`}>
      <p className={`text-base flex items-start gap-2 ${alarm ? 'font-bold text-rose-900' : 'text-slate-900'}`}>
        {alarm && <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />}
        <span>{answer.text}</span>
      </p>
      {answer.steps.length > 0 && (
        <ol className="space-y-2">
          {answer.steps.map((step, i) => {
            // Dòng "M0 Tên miền: …" dùng mã miền làm nhãn, khỏi đánh số trùng nghĩa.
            const area = /^(M[0-7]) (.*)$/.exec(step);
            return (
              <li key={i} className="flex gap-3 text-base text-slate-900">
                <span className={`min-w-7 h-7 px-1 shrink-0 rounded-full grid place-items-center text-sm font-bold ${alarm ? 'bg-rose-700 text-white' : 'bg-ocean-100 text-ocean-900'}`}>
                  {area ? area[1] : i + 1}
                </span>
                <span>{area ? area[2] : step}</span>
              </li>
            );
          })}
        </ol>
      )}
      {answer.note && (
        <p className="flex gap-2 rounded-xl bg-amber-50 border border-amber-300 p-3 text-base text-slate-900">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-1" aria-hidden="true" />
          <span>
            <strong>Lưu ý an toàn:</strong> {answer.note}
          </span>
        </p>
      )}
      {(answer.kind === 'emergency' || answer.kind === 'offline') && (
        <button type="button" onClick={onEmergency} className={`${chatButton} w-full bg-rose-700 hover:bg-rose-800 text-white`}>
          <AlertTriangle className="w-5 h-5" aria-hidden="true" /> Mở trang "Tôi vừa bị lừa"
        </button>
      )}
      {answer.lessons.length > 0 && (
        <ul className="space-y-2" aria-label="Bài học liên quan">
          {answer.lessons.map((l) => (
            <li key={l.lesson}>
              <button type="button" onClick={() => onOpenLesson(l.lesson)} className={row}>
                {l.area && <span className="px-2 rounded-lg bg-ocean-100 text-ocean-900 text-sm">{l.area}</span>}
                <span className="flex-1">Mở bài: {l.title}</span>
                <ArrowRight className="w-5 h-5 shrink-0 text-ocean-800" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {answer.news.length > 0 && (
        <ul className="space-y-2" aria-label="Tin liên quan">
          {answer.news.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => onOpenNews(n.id)} className={row}>
                <Newspaper className="w-5 h-5 shrink-0 text-ocean-800" aria-hidden="true" />
                <span className="flex-1">{n.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {answer.links.map((link) => (
        <button key={link.path} type="button" onClick={() => onOpenPage(link.path)} className={`${row} !justify-between`}>
          {link.label} <ArrowRight className="w-5 h-5 shrink-0 text-ocean-800" aria-hidden="true" />
        </button>
      ))}
      {answer.suggestions.length > 0 && (
        <div role="group" aria-label="Câu hỏi gợi ý" className="flex flex-wrap gap-2">
          {answer.suggestions.map((q) => (
            <button key={q} type="button" onClick={() => onAsk(q)} className={suggestionChip}>
              {q}
            </button>
          ))}
        </div>
      )}
      {(alarm || answer.kind === 'contact') && (
        <div className="space-y-2">
          <HelpPhone />
          <HelpPhone phone="113" label="Công an (khẩn cấp):" />
          {ward && <HelpPhone phone={ward} label="Tổ hỗ trợ số phường:" />}
        </div>
      )}
      {answer.offerCallback && (
        <button type="button" onClick={onCallback} className={`${chatButton} w-full bg-ocean-800 hover:bg-ocean-900 text-white`}>
          <PhoneIncoming className="w-5 h-5" aria-hidden="true" /> Nhờ người gọi lại
        </button>
      )}
    </div>
  );
};
