/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Khối tin gọn trên trang chủ: 3 tin mới nhất trong 180 ngày gần đây và lối sang trang Tin tức.
 * Tin cũ hơn (ví dụ tin bầu cử đã qua) không đưa lên trang chủ nhưng vẫn xem được ở trang Tin tức.
 */

import React from 'react';
import { ArrowRight, Newspaper } from 'lucide-react';
import { NewsItem } from '../../types';
import { navigate, PATHS } from '../../shared/navigation';
import { NewsList } from './NewsList';

const HIGHLIGHTS = 3;
/** Tin nổi bật trên trang chủ chỉ lấy tin đăng trong khoảng này. */
export const HIGHLIGHT_MAX_AGE_DAYS = 180;

export function isRecentNews(item: Pick<NewsItem, 'published_at'>, now: Date = new Date()): boolean {
  const t = Date.parse(item.published_at.replace(' ', 'T'));
  return Number.isFinite(t) && now.getTime() - t <= HIGHLIGHT_MAX_AGE_DAYS * 86_400_000;
}

export const NewsHighlights: React.FC<{ news: NewsItem[] }> = ({ news }) => {
  const visible = news.filter((n) => n.hidden === 0);
  const recent = visible.filter((n) => isRecentNews(n));
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="highlights-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="highlights-title" className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <Newspaper className="w-6 h-6 text-ocean-700" aria-hidden="true" /> Tin nổi bật
        </h2>
        <button
          type="button"
          onClick={() => navigate(PATHS.news)}
          className="min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-ocean-50 text-gray-900 font-bold text-base inline-flex items-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
        >
          Xem tất cả {visible.length} tin <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      <NewsList items={recent.slice(0, HIGHLIGHTS)} compact />
    </section>
  );
};
