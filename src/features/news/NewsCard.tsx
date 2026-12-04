/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thẻ một tin ở mục Tin nổi bật. Tin lấy từ cổng phường luôn ghi nguồn và có nút đọc bài gốc.
 */

import React, { useState } from 'react';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { NewsItem } from '../../types';
import { shortDate } from '../portal/usePortal';
import { newsSource } from './newsSource';

const action =
  'min-h-[48px] px-4 rounded-xl text-base font-bold inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

/** compact: khối gọn trên trang chủ (ảnh thấp hơn, tóm tắt 2 dòng). */
export const NewsCard: React.FC<{ item: NewsItem; onOpen: () => void; compact?: boolean }> = ({ item, onOpen, compact }) => {
  const [broken, setBroken] = useState(false);
  return (
    <article className="rounded-3xl border border-slate-200 bg-white hover:border-ocean-300 flex flex-col overflow-hidden">
      {item.image_url && !broken && (
        <img src={item.image_url} alt="" loading="lazy" onError={() => setBroken(true)} className={`${compact ? 'h-28 sm:h-40' : 'h-48'} w-full object-cover bg-gray-100`} />
      )}
      <div className="p-5 space-y-2 flex-1">
        <p className="text-sm text-gray-700">
          {shortDate(item.published_at)} · Nguồn: {newsSource(item)}
        </p>
        <h4 className="font-bold text-gray-900 text-lg leading-snug">{item.title}</h4>
        <p className={`text-base text-gray-700 ${compact ? 'hidden sm:[display:-webkit-box] line-clamp-2' : 'line-clamp-3'} leading-relaxed`}>{item.summary}</p>
      </div>
      <div className="px-5 pb-5 flex flex-wrap gap-2">
        <button type="button" onClick={onOpen} aria-label={`Xem tin: ${item.title}`} className={`${action} bg-ocean-800 hover:bg-ocean-900 text-white`}>
          Xem tin <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
        {item.source_url && (
          <a href={item.source_url} target="_blank" rel="noopener noreferrer" aria-label={`Đọc bài gốc: ${item.title}`} className={`${action} border border-slate-300 bg-white hover:bg-ocean-50 text-gray-900`}>
            Đọc bài gốc <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
};
