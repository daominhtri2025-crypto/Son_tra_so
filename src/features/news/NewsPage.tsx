/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Trang Tin tức: toàn bộ tin đang hiện (gồm tin lấy từ cổng phường), lọc theo nguồn, tìm kiếm và phân trang.
 */

import React, { useState } from 'react';
import { ArrowLeft, ExternalLink, Search } from 'lucide-react';
import { NewsItem } from '../../types';
import { navigate, PATHS } from '../../shared/navigation';
import { fold } from '../../shared/text';
import { Pagination, usePagination } from '../../shared/ui/Pagination';
import { chip } from '../../shared/ui/chip';
import { NewsList } from './NewsList';

const PER_PAGE = 6;
const SOURCES = [
  { key: 'all', label: 'Tất cả tin', match: () => true },
  { key: 'ward', label: 'Cổng phường Sơn Trà', match: (n: NewsItem) => n.source === 'sontra_gov' },
  { key: 'other', label: 'Tin khác', match: (n: NewsItem) => n.source !== 'sontra_gov' },
];

export const NewsPage: React.FC<{ news: NewsItem[] }> = ({ news }) => {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const visible = news.filter((n) => n.hidden === 0);
  const words = fold(query).split(/\s+/).filter(Boolean);
  const bySource = SOURCES.find((s) => s.key === source) ?? SOURCES[0];
  const found = visible.filter((n) => bySource.match(n) && words.every((w) => fold(`${n.title} ${n.summary}`).includes(w)));
  const paged = usePagination(found, PER_PAGE, `${source}|${query}`);

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate(PATHS.home)}
        className="min-h-[48px] px-3 -ml-2 rounded-xl font-bold text-ocean-800 hover:bg-ocean-100 inline-flex items-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Về trang chủ
      </button>
      <header className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-3">
        <h2 className="text-3xl font-black text-gray-900">Tin tức</h2>
        <p className="text-base text-gray-800">
          Tin từ cổng phường chỉ gồm tiêu đề, tóm tắt ngắn và ảnh; bác bấm “Đọc bài gốc” để xem đầy đủ.
        </p>
        <a
          href="https://sontra.danang.gov.vn/"
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] inline-flex items-center gap-2 font-bold text-ocean-800 underline"
        >
          sontra.danang.gov.vn <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
        <label className="relative block">
          <span className="sr-only">Tìm trong tin tức</span>
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trong tin tức…"
            className="w-full min-h-[52px] pl-12 pr-4 rounded-xl border border-slate-400 bg-white text-lg"
          />
        </label>
        <div role="group" aria-label="Lọc theo nguồn tin" className="flex flex-wrap gap-2">
          {SOURCES.map((s) => (
            <button key={s.key} type="button" aria-pressed={source === s.key} onClick={() => setSource(s.key)} className={chip(source === s.key)}>
              {s.label} ({visible.filter(s.match).length})
            </button>
          ))}
        </div>
      </header>

      <div className="space-y-4 scroll-mt-4">
        <p role="status" className="sr-only">
          Có {found.length} tin
        </p>
        {found.length === 0 ? (
          <p className="rounded-2xl bg-white border border-slate-200 p-5 text-lg text-gray-800">Không có tin phù hợp.</p>
        ) : (
          <NewsList items={paged.items} />
        )}
        <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="tin tức" />
      </div>
    </div>
  );
};
