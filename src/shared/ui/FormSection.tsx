/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Một phần có đánh số trong biểu mẫu dài, bấm tiêu đề để thu gọn. Mặc định mở; ô bắt buộc còn trống nằm trong
 * phần đang đóng thì phần đó tự mở ra để trình duyệt chỉ được chỗ thiếu.
 */

import React from 'react';
import { ChevronDown } from 'lucide-react';

export const FormSection: React.FC<{ step: number; title: string; children: React.ReactNode }> = ({ step, title, children }) => (
  <details
    open
    className="form-section group rounded-2xl border border-slate-200 bg-white"
    onInvalidCapture={(e) => {
      e.currentTarget.open = true;
    }}
  >
    <summary className="min-h-[56px] px-4 py-2 flex items-center gap-3 cursor-pointer list-none rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
      <span className="w-8 h-8 shrink-0 rounded-full bg-ocean-100 text-ocean-900 font-bold grid place-items-center">{step}</span>
      <span className="flex-1 text-lg font-bold text-gray-900">{title}</span>
      <ChevronDown className="w-5 h-5 shrink-0 text-gray-700 group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="form-section-body px-4 pb-4 space-y-4">{children}</div>
  </details>
);
