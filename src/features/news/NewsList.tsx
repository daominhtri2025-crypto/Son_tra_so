/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lưới thẻ tin kèm hộp đọc tin, dùng chung cho khối tin trên trang chủ và trang Tin tức.
 */

import React, { useState } from 'react';
import { NewsItem } from '../../types';
import { NewsDetailModal } from '../../components/NewsDetailModal';
import { NewsCard } from './NewsCard';

export const NewsList: React.FC<{ items: NewsItem[]; compact?: boolean }> = ({ items, compact }) => {
  const [open, setOpen] = useState<NewsItem | null>(null);
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <NewsCard key={item.id} item={item} compact={compact} onOpen={() => setOpen(item)} />
        ))}
      </div>
      {open && <NewsDetailModal item={open} onClose={() => setOpen(null)} />}
    </>
  );
};
