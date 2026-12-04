/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Trang Lịch công tác của UBND phường (danh sách lịch tuần và tệp lịch trên cổng).
 */

import React from 'react';
import { CalendarDays, ExternalLink, FileText } from 'lucide-react';
import { externalLink, PortalPage } from './PortalPage';
import { Pagination, usePagination } from '../../shared/ui/Pagination';
import { ScheduleData, shortDate, usePortal } from './usePortal';

export const SchedulePage: React.FC = () => {
  const { data, error, reload } = usePortal<ScheduleData>('/portal/schedule');
  const paged = usePagination(data?.items ?? [], 5);
  return (
    <PortalPage title="Lịch công tác" data={data} error={error} onRetry={reload} empty={data?.items.length === 0}>
      <ul className="space-y-3">
        {paged.items.map((item, index) => (
          <li key={item.url} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <span className="w-12 h-12 shrink-0 rounded-xl bg-ocean-100 text-ocean-800 grid place-items-center">
                <CalendarDays className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                {paged.page === 1 && index === 0 && <p className="inline-block rounded-full bg-ocean-800 text-white text-sm font-bold px-3 py-0.5 mb-1">Mới nhất trên cổng</p>}
                <h3 className="text-lg font-bold text-gray-900">{item.title}</h3>
                {item.date && <p className="text-base text-gray-700">Đăng ngày {shortDate(item.date)}</p>}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 shrink-0">
              {item.fileUrl && (
                <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" aria-label={`Mở tệp lịch: ${item.title}`} className={`${externalLink} bg-ocean-800 hover:bg-ocean-900 text-white`}>
                  <FileText className="w-5 h-5" aria-hidden="true" /> Mở tệp lịch
                </a>
              )}
              <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Xem bài gốc: ${item.title}`} className={`${externalLink} bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900`}>
                Bài gốc <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
      <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="lịch công tác" />
    </PortalPage>
  );
};
