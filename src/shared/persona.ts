/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * "Tôi là ai" — gợi ý lộ trình theo nhóm người học, không cần tài khoản. Lựa chọn lưu trên máy trong phiên trình duyệt hiện tại (khách mới thì chọn lại).
 * Thứ tự nhóm bài theo GROUPS_META (1 Thiết bị, 2 Dịch vụ công, 3 Giao tiếp, 4 Thanh toán, 5 An toàn số).
 */

import { FontScale } from './a11y/fontScale';
import { readJson, removeKey, writeJson } from './storage';

export type PersonaId = 'elder' | 'low_vision' | 'new_phone' | 'worker' | 'parent';

export interface Persona {
  id: PersonaId;
  label: string;
  hint: string;
  /** Nhóm bài nên học trước, theo thứ tự ưu tiên. */
  groups: number[];
  /** Cỡ chữ gợi ý; người học vẫn đổi được bất cứ lúc nào. */
  fontScale: FontScale;
  /** Gợi ý dùng Chế độ dễ dùng (chữ và nút lớn, cả bài trên một trang). */
  suggestEasyMode: boolean;
}

export const PERSONAS: Persona[] = [
  { id: 'elder', label: 'Tôi là người cao tuổi', hint: 'Học chậm, chữ to, từng bước rõ ràng', groups: [1, 5, 3, 2, 4], fontScale: 115, suggestEasyMode: true },
  { id: 'low_vision', label: 'Tôi nhìn kém', hint: 'Chữ rất to, nghe giọng đọc khi bài có ghi âm', groups: [1, 5, 3, 2, 4], fontScale: 132, suggestEasyMode: true },
  { id: 'new_phone', label: 'Tôi mới dùng điện thoại thông minh', hint: 'Bắt đầu từ cách dùng máy và Zalo', groups: [1, 3, 5, 2, 4], fontScale: 115, suggestEasyMode: false },
  { id: 'worker', label: 'Tôi buôn bán, đi làm', hint: 'Thanh toán QR, dịch vụ công, tránh lừa đảo', groups: [4, 5, 2, 3, 1], fontScale: 115, suggestEasyMode: false },
  { id: 'parent', label: 'Tôi là phụ huynh, học sinh', hint: 'Mạng xã hội an toàn, dịch vụ công trực tuyến', groups: [3, 5, 2, 4, 1], fontScale: 115, suggestEasyMode: false },
];

export const PERSONA_KEY = 'st.persona';
const KEY = PERSONA_KEY;

export function loadPersona(): Persona | null {
  const id = readJson<string | null>(KEY, null);
  return PERSONAS.find((p) => p.id === id) ?? null;
}

export function savePersona(persona: Persona | null): void {
  if (persona) writeJson(KEY, persona.id);
  else removeKey(KEY);
}
