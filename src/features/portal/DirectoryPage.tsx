/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Trang Danh bạ điện thoại của phường, tìm được theo tên, chức vụ hoặc đơn vị. Số chỉ để xem và sao chép.
 */

import React, { useState } from 'react';
import { Search, UserRound } from 'lucide-react';
import { CopyButton } from '../../shared/phone/PhoneNumber';
import { fold } from '../../shared/text';
import { PortalPage } from './PortalPage';
import { Pagination, usePagination } from '../../shared/ui/Pagination';
import { DirectoryData, usePortal } from './usePortal';

function filterGroups(groups: DirectoryData['groups'], query: string): DirectoryData['groups'] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return groups;
  return groups
    .map((group) => ({
      ...group,
      people: group.people.filter((p) => {
        const haystack = fold(`${group.name} ${p.name} ${p.title}`);
        return words.every((w) => haystack.includes(w));
      }),
    }))
    .filter((group) => group.people.length > 0);
}

export const DirectoryPage: React.FC = () => {
  const { data, error, reload } = usePortal<DirectoryData>('/portal/directory');
  const [query, setQuery] = useState('');
  const [unit, setUnit] = useState('');
  const groups = data ? filterGroups(data.groups, query).filter((g) => !unit || g.name === unit) : [];
  const found = groups.reduce((sum, g) => sum + g.people.length, 0);
  const paged = usePagination(groups, 3, `${unit}|${query}`);

  return (
    <PortalPage title="Danh bạ điện thoại" data={data} error={error} onRetry={reload} empty={data?.groups.length === 0}>
      <label className="block space-y-1">
        <span className="text-base font-bold text-gray-900">Tìm theo tên, chức vụ hoặc đơn vị</span>
        <span className="relative block">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ví dụ: công an, văn hóa"
            className="w-full min-h-[52px] pl-12 pr-4 rounded-xl border-2 border-slate-400 bg-white text-lg"
          />
        </span>
      </label>
      <label className="block space-y-1">
        <span className="text-base font-bold text-gray-900">Đơn vị</span>
        <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full min-h-[52px] px-3 rounded-xl border-2 border-slate-400 bg-white text-lg">
          <option value="">Tất cả đơn vị</option>
          {data?.groups.map((g) => (
            <option key={g.name} value={g.name}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <p aria-live="polite" className="text-base text-gray-800">
        {query.trim() ? `Tìm thấy ${found} người.` : `${found} người trong ${groups.length} đơn vị.`}
      </p>
      {data && !data.showPhones && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-3 text-base">
          Số điện thoại cá nhân đang được ẩn. Bác xem trên trang gốc hoặc để lại số ở mục Nhờ gọi lại.
        </p>
      )}
      {paged.items.map((group) => (
        <section key={group.name} aria-label={group.name} className="space-y-2">
          <h3 className="text-xl font-black text-ocean-900 uppercase">{group.name}</h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {group.people.map((person) => (
              <li key={`${person.name}-${person.title}`} className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col gap-1">
                <p className="text-lg font-bold text-gray-900 flex items-start gap-2">
                  <UserRound className="w-5 h-5 mt-1 shrink-0 text-ocean-800" aria-hidden="true" /> {person.name}
                </p>
                <p className="text-base text-gray-800">{person.title}</p>
                {person.phone && (
                  <>
                    <p className="text-2xl font-black text-gray-950 select-all mt-1">{person.phone}</p>
                    <CopyButton value={person.phone.replace(/[^\d+*#]/g, '')} className="mt-auto self-start" />
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="danh bạ" />
    </PortalPage>
  );
};
