/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Danh sách tự đánh dấu "đã làm" cho các bước hướng dẫn. Chỉ nhớ trên màn hình đang mở: không lưu, không gửi đi,
 * không thay cho việc trình báo hay hoàn thành bài học.
 */

import React, { useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { ProgressBar } from './ProgressBar';

export function useChecklist(total: number, resetKey = '') {
  const [state, setState] = useState<{ key: string; done: number[] }>({ key: resetKey, done: [] });
  const done = state.key === resetKey ? state.done.filter((i) => i < total) : [];
  const toggle = (i: number) => setState({ key: resetKey, done: done.includes(i) ? done.filter((x) => x !== i) : [...done, i] });
  /** Bước đầu tiên chưa đánh dấu; -1 khi đã xong hết. */
  const current = Array.from({ length: total }, (_, i) => i).find((i) => !done.includes(i)) ?? -1;
  return { total, count: done.length, current, isDone: (i: number) => done.includes(i), toggle };
}

export const ChecklistProgress: React.FC<{ count: number; total: number; label: string }> = ({ count, total, label }) => (
  <div className="space-y-1">
    <p className="text-base font-bold text-gray-900" aria-live="polite">
      {count === total ? `Đã đánh dấu đủ ${total} bước` : `Đã đánh dấu ${count}/${total} bước`}
    </p>
    <ProgressBar value={count} max={total} label={label} complete={count === total} />
  </div>
);

export const CheckToggle: React.FC<{ checked: boolean; step: number; onToggle: () => void }> = ({ checked, step, onToggle }) => (
  <button
    type="button"
    aria-pressed={checked}
    aria-label={`Đã làm bước ${step}`}
    onClick={onToggle}
    className={`min-h-[48px] px-4 rounded-xl border-2 text-base font-bold inline-flex items-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
      checked ? 'bg-ocean-800 border-ocean-800 text-white' : 'bg-white border-slate-400 text-gray-900 hover:bg-ocean-50'
    }`}
  >
    {checked ? <Check className="pop w-5 h-5" aria-hidden="true" /> : <Circle className="w-5 h-5" aria-hidden="true" />}
    {checked ? 'Đã làm' : 'Đánh dấu đã làm'}
  </button>
);
