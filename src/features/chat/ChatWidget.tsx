/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * "Hỏi trợ lý Sơn Trà Số": nút nổi góc phải và cửa sổ hỏi đáp (điện thoại: toàn màn hình). Cuộc trò chuyện chỉ
 * nằm trên trang đang mở. Ở chế độ Học từng bước, nút mở nằm trong thanh "Nhờ giúp" nên không có nút nổi.
 */

import React, { useEffect, useRef, useState } from 'react';
import { MessageCircleQuestion, Send, X } from 'lucide-react';
import { navigate, PATHS } from '../../shared/navigation';
import { ChatAnswerView, chatButton, HelpPhone, suggestionChip } from './ChatAnswerView';
import { askAssistant, ChatAnswer, FALLBACK_QUESTIONS, loadSuggestions, maskSecrets, onOpenAssistant, saveCallbackDraft } from './chatModel';

type Message = { id: number } & ({ from: 'me'; text: string; masked: boolean } | { from: 'bot'; answer: ChatAnswer });

interface ChatWidgetProps {
  /** Hiện nút nổi ở góc màn hình. */
  launcher: boolean;
  onOpenLesson: (lessonNo: number) => void;
  onOpenNews: (newsId: number) => void;
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({ launcher, onOpenLesson, onOpenNews }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [quickQuestions, setQuickQuestions] = useState(FALLBACK_QUESTIONS);
  const nextId = useRef(1);
  const dialog = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const show = () => {
    opener.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  };
  useEffect(() => onOpenAssistant(show), []);

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    // Lấy lại mỗi lần mở: bài, tin vừa đăng hay vừa ẩn thì gợi ý đổi theo.
    void loadSuggestions().then(setQuickQuestions);
  }, [open]);

  // Câu hỏi mới nhất nằm đầu khung, để đọc câu trả lời từ trên xuống.
  useEffect(() => {
    const mine = log.current?.querySelectorAll<HTMLElement>('[data-me]');
    const last = mine?.[mine.length - 1];
    if (log.current && last) log.current.scrollTop = last.offsetTop - 8;
  }, [messages, open]);

  const close = () => {
    setOpen(false);
    setTimeout(() => opener.current?.isConnected && opener.current.focus(), 0);
  };

  const leave = (go: () => void) => {
    setOpen(false);
    go();
  };

  const send = async (question: string, quick: boolean) => {
    const raw = question.trim();
    if (raw.length < 2 || busy) return;
    const safe = maskSecrets(raw);
    setMessages((m) => [...m, { id: nextId.current++, from: 'me', text: safe, masked: safe !== raw }]);
    setText('');
    setBusy(true);
    const answer = await askAssistant(safe, quick);
    setMessages((m) => [...m, { id: nextId.current++, from: 'bot', answer }]);
    setBusy(false);
  };

  /** Câu hỏi gần nhất trước câu trả lời, để tình nguyện viên biết bác cần gì. */
  const questionBefore = (index: number): string => {
    for (let i = index - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.from === 'me') return m.text;
    }
    return '';
  };

  // Câu trả lời cuối đã kèm gợi ý thì không lặp lại nhóm câu hỏi hay gặp bên dưới.
  const last = messages[messages.length - 1];
  const showQuick = !(last?.from === 'bot' && last.answer.suggestions.length > 0);

  if (!open) {
    return launcher ? (
      // Dải nền đặc ở đáy: chữ bài học cuộn khuất sau mép dải, không bị nút che giữa dòng.
      <div className="chat-dock fixed inset-x-0 bottom-0 z-[45] bg-white border-t border-slate-200 px-3 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-end gap-3">
          <p className="hidden sm:block text-base text-gray-800">Cần hỏi thêm về bài học hay tin nhắn lạ?</p>
          <button
            type="button"
            onClick={show}
            aria-label="Hỏi trợ lý Sơn Trà Số"
            className="min-h-[48px] px-4 rounded-full bg-ocean-800 hover:bg-ocean-900 text-white text-base font-bold inline-flex items-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <MessageCircleQuestion className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Hỏi trợ lý</span>
            <span className="hidden sm:inline">Hỏi trợ lý Sơn Trà Số</span>
          </button>
        </div>
      </div>
    ) : null;
  }

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-labelledby="chat-title"
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && close()}
      className="fixed inset-0 z-50 flex flex-col bg-sand-50 focus:outline-none sm:inset-auto sm:right-4 sm:bottom-4 sm:w-[27rem] sm:max-w-[calc(100vw-2rem)] sm:h-[min(44rem,calc(100dvh-2rem))] sm:rounded-3xl sm:border sm:border-slate-300 sm:shadow-2xl sm:overflow-hidden"
    >
      <div className="flex items-center gap-3 bg-ocean-800 text-white px-4 py-2">
        <MessageCircleQuestion className="w-7 h-7 shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <h2 id="chat-title" className="text-lg font-bold leading-snug">
            Trợ lý Sơn Trà Số
          </h2>
          <p className="text-sm text-ocean-50">
            Trả lời tự động<span className="hidden sm:inline"> theo nội dung đang có trên trang</span>
          </p>
        </div>
        <button type="button" onClick={close} aria-label="Đóng trợ lý" className={`${chatButton} min-w-[48px] !px-0 bg-white text-ocean-900`}>
          <X className="w-6 h-6" aria-hidden="true" />
        </button>
      </div>

      <div ref={log} tabIndex={0} aria-label="Nội dung trò chuyện" className="relative flex-1 overflow-y-auto p-3 space-y-3">
        <p className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 text-base text-slate-900">
          Chào bác. Bác chạm một câu hỏi bên dưới hoặc tự gõ. <strong>Đừng gõ mã OTP, mật khẩu, số thẻ</strong> vào đây.
        </p>
        <div role="log" aria-live="polite" className="space-y-3">
          {messages.map((m, i) =>
            m.from === 'me' ? (
              <div key={m.id} data-me className="flex flex-col items-end gap-1">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-ocean-100 text-ocean-950 px-4 py-2 text-base break-words">{m.text}</p>
                {m.masked && <p className="text-sm text-rose-800">Số hoặc mật khẩu đã được che trước khi gửi.</p>}
              </div>
            ) : (
              <ChatAnswerView
                key={m.id}
                answer={m.answer}
                onOpenLesson={(no) => leave(() => onOpenLesson(no))}
                onOpenNews={(id) => leave(() => onOpenNews(id))}
                onOpenPage={(path) => leave(() => navigate(path))}
                onAsk={(q) => void send(q, true)}
                onEmergency={() => leave(() => navigate(PATHS.emergency))}
                onCallback={() =>
                  leave(() => {
                    saveCallbackDraft(questionBefore(i));
                    navigate(PATHS.callback);
                  })
                }
              />
            ),
          )}
          {busy && <p className="text-base text-slate-700">Đang tìm câu trả lời…</p>}
        </div>
        {showQuick && (
          <div role="group" aria-label="Câu hỏi hay gặp" className="flex flex-wrap gap-2 pt-1">
            {quickQuestions.map((q) => (
              <button key={q} type="button" disabled={busy} onClick={() => send(q, true)} className={suggestionChip}>
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 bg-white p-3 space-y-2">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(text, false);
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            aria-label="Câu hỏi của bác"
            placeholder="Bác cần hỏi gì?"
            className="flex-1 min-w-0 min-h-[52px] px-4 text-base rounded-full border border-slate-300 bg-slate-100 text-slate-900 placeholder:text-slate-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-ocean-200"
          />
          <button type="submit" disabled={busy} className={`${chatButton} !rounded-full bg-ocean-800 hover:bg-ocean-900 text-white`}>
            <Send className="w-5 h-5" aria-hidden="true" /> Gửi
          </button>
        </form>
        <HelpPhone />
      </div>
    </div>
  );
};
