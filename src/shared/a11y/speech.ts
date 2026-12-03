/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Đọc to bằng giọng tiếng Việt của máy (Web Speech). Máy không có giọng vi-* thì báo để giao diện
 * gợi ý dùng tệp âm thanh của bài (nếu có) thay vì đọc bằng giọng nước ngoài khó nghe.
 */

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function hasVietnameseVoice(): boolean {
  return canSpeak() && window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith('vi'));
}

export function speak(text: string, onEnd?: () => void): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
  utterance.rate = 0.9;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('vi'));
  if (voice) utterance.voice = voice;
  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}
