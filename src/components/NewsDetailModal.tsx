/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Hộp thoại đọc toàn bộ bài viết tin tức (nội dung đầy đủ, không phải tóm tắt).
 */

import React, { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { NewsItem } from '../types';
import { shortDate } from '../features/portal/usePortal';
import { newsSource } from '../features/news/newsSource';

export const NewsDetailModal: React.FC<{ item: NewsItem; onClose: () => void }> = ({ item, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Ảnh không tải được (tệp mất trên máy chủ, mạng chập chờn) thì ẩn hẳn, không để khung ảnh hỏng.
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());
  const hide = (src: string) => setBroken((prev) => new Set(prev).add(src));
  const gallery = (item.gallery ?? []).filter((src) => !broken.has(src));

  const fullText = item.content?.trim() ?? '';
  // Nếu có nội dung đầy đủ thì hiện tóm tắt như đoạn dẫn; nếu không thì chỉ hiện tóm tắt một lần.
  const paragraphs = (fullText || item.summary).split(/\n+/).map((p) => p.trim()).filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 overflow-y-auto p-3 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-detail-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article className="bg-white rounded-3xl max-w-2xl mx-auto p-6 sm:p-8 space-y-4 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-4 top-4 text-gray-600 hover:text-gray-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>

        {item.image_url && !broken.has(item.image_url) && (
          <img src={item.image_url} alt="" onError={() => hide(item.image_url!)} className="w-full max-h-80 object-cover rounded-2xl" />
        )}

        <p className="text-base text-gray-700">
          {shortDate(item.published_at)} · Nguồn: {newsSource(item)}
        </p>
        <h2 id="news-detail-title" className="text-xl sm:text-2xl font-black text-gray-900 leading-snug pr-8">
          {item.title}
        </h2>

        {fullText ? (
          <>
            <p className="font-semibold text-gray-800 leading-relaxed">{item.summary}</p>
            {paragraphs.map((p, i) => (
              <p key={i} className="text-gray-700 leading-relaxed">
                {p}
              </p>
            ))}
          </>
        ) : (
          paragraphs.map((p, i) => (
            <p key={i} className="text-gray-700 leading-relaxed">
              {p}
            </p>
          ))
        )}

        {gallery.length > 0 && (
          <ul aria-label="Ảnh trong bài" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gallery.map((src, i) => (
              <li key={src}>
                <img src={src} alt={`Ảnh ${i + 1} trong bài`} loading="lazy" onError={() => hide(src)} className="w-full h-44 object-cover rounded-2xl bg-gray-100" />
              </li>
            ))}
          </ul>
        )}

        {item.source === 'sontra_gov' && (
          <p className="text-base text-gray-800">Đây là phần tóm tắt và ảnh lấy từ cổng phường. Nội dung đầy đủ nằm ở bài gốc.</p>
        )}

        {item.source_url && (
          <a
            href={item.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-xl bg-ocean-800 hover:bg-ocean-900 text-white text-base font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            Đọc bài gốc <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        )}
      </article>
    </div>
  );
};
