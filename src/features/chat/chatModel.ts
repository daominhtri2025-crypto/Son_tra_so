/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Dữ liệu và hành động của trợ lý hỏi đáp, tách khỏi phần hiển thị.
 */

import { apiClient } from '../../services/apiClient';

export interface ChatLesson {
  lesson: number;
  title: string;
  area: string | null;
}

export interface ChatAnswer {
  kind: 'answer' | 'emergency' | 'warning' | 'contact' | 'greeting' | 'fallback' | 'offline';
  text: string;
  steps: string[];
  /** Lưu ý an toàn của bài được tóm tắt. */
  note: string | null;
  lessons: ChatLesson[];
  news: { id: number; title: string; date: string | null }[];
  /** Trang trong website, ví dụ /tin-tuc. */
  links: { label: string; path: string }[];
  /** Câu hỏi gợi ý bấm được. */
  suggestions: string[];
  offerCallback: boolean;
  supportPhone: string | null;
}

/** Dùng khi chưa tải được gợi ý theo dữ liệu hiện hành (mất mạng). */
export const FALLBACK_QUESTIONS = ['Gặp cuộc gọi lừa đảo thì làm sao?', 'Liên hệ hỗ trợ 1022'];

export async function loadSuggestions(): Promise<string[]> {
  const res = await apiClient.request<{ suggestions: string[] }>({ method: 'GET', path: '/chat/suggestions' });
  return res.status === 200 && res.body.suggestions.length > 0 ? res.body.suggestions : FALLBACK_QUESTIONS;
}

/**
 * Che dãy từ 4 chữ số trở lên (OTP, số thẻ, tài khoản, điện thoại) và mật khẩu ngay trên máy người dân,
 * trước khi gửi đi. Máy chủ che thêm một lần nữa.
 */
export function maskSecrets(text: string): string {
  return text
    .replace(/(mật khẩu|mat khau|password|mã pin|ma pin)(\s*(?:là|la|:|=)\s*)\S+/giu, '$1$2[đã che]')
    .replace(/\d(?:[ .-]?\d){3,}/g, (digits) => (['1022', '0236', '02361022'].includes(digits.replace(/\D/g, '')) ? digits : '[số đã che]'));
}

export async function askAssistant(question: string, quick: boolean): Promise<ChatAnswer> {
  const res = await apiClient.request<{ answer: ChatAnswer }>({ method: 'POST', path: '/chat/ask', body: { question, quick } });
  if (res.status === 200) return res.body.answer;
  return {
    kind: 'offline',
    text:
      res.status === 429
        ? res.body.error || 'Bác chờ vài phút rồi hỏi tiếp nhé.'
        : 'Trợ lý chưa trả lời được lúc này. Nếu bác nghi bị lừa, mở trang "Tôi vừa bị lừa" ngay. Cần hỏi, bác bấm số bên dưới.',
    steps: [],
    note: null,
    lessons: [],
    news: [],
    links: [],
    suggestions: [],
    offerCallback: true,
    supportPhone: null,
  };
}

const DRAFT_KEY = 'st.callbackDraft';

/** Tóm tắt câu hỏi chuyển sang trang "Nhờ gọi lại"; chỉ nằm trong thẻ trình duyệt này, không đưa lên địa chỉ trang. */
export function saveCallbackDraft(question: string): void {
  try {
    if (question) sessionStorage.setItem(DRAFT_KEY, `Câu hỏi gửi trợ lý: ${question}`.slice(0, 500));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Trình duyệt chặn lưu tạm: bác tự gõ lại nội dung.
  }
}

export function readCallbackDraft(): string {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? '';
  } catch {
    return '';
  }
}

const OPEN_EVENT = 'st:open-chat';

/** Mở cửa sổ trợ lý từ nơi khác (ví dụ thanh "Nhờ giúp" ở chế độ Học từng bước). */
export const openAssistant = (): void => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

export function onOpenAssistant(handler: () => void): () => void {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}
