/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phân trang dùng chung cho mọi danh sách dài: một hook cắt danh sách và một thanh "Trang trước / Trang sau".
 */

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** resetKey đổi (bộ lọc, ô tìm) thì tự về trang 1; danh sách ngắn lại thì lùi về trang cuối còn lại. */
export function usePagination<T>(items: readonly T[], pageSize: number, resetKey = '') {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(state.key === resetKey ? state.page : 1, pageCount);
  const setPage = (next: number) => setState({ key: resetKey, page: Math.max(1, next) });
  return { page, pageCount, setPage, items: items.slice((page - 1) * pageSize, page * pageSize), pageSize };
}

const button =
  'min-h-[48px] min-w-[48px] px-3 rounded-xl border border-slate-300 bg-white font-bold text-base text-gray-900 inline-flex items-center justify-center gap-1 enabled:hover:bg-ocean-50 disabled:text-slate-600 disabled:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

interface Props {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  /** Tên của danh sách, ví dụ "tin tức": dùng cho trình đọc màn hình. */
  label: string;
  /** Cột hẹp thì chỉ hiện mũi tên, chữ dành cho trình đọc màn hình. */
  compact?: boolean;
}

/** Đổi trang khi đầu danh sách đã trôi khỏi màn hình thì cuộn về đầu khung chứa. */
const scrollBackToList = (from: HTMLElement) => {
  const list = from.closest('nav')?.parentElement;
  requestAnimationFrame(() => {
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView({ block: 'start' });
  });
};

export const Pagination: React.FC<Props> = ({ page, pageCount, onPage, label, compact }) => {
  if (pageCount <= 1) return null;
  const go = (next: number) => (e: React.MouseEvent<HTMLButtonElement>) => {
    onPage(next);
    scrollBackToList(e.currentTarget);
  };
  const word = compact ? 'sr-only' : 'sr-only sm:not-sr-only';
  return (
    <nav aria-label={`Phân trang ${label}`} className="flex items-center justify-center gap-4 px-2 pt-1 flex-wrap">
      <button type="button" disabled={page <= 1} onClick={go(page - 1)} className={button}>
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        <span className={word}>Trang trước</span>
      </button>
      <p role="status" className="text-base font-bold text-gray-900 whitespace-nowrap">
        Trang {page}/{pageCount}
      </p>
      <button type="button" disabled={page >= pageCount} onClick={go(page + 1)} className={button}>
        <span className={word}>Trang sau</span>
        <ChevronRight className="w-5 h-5" aria-hidden="true" />
      </button>
    </nav>
  );
};
