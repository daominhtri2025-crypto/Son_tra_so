/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bốn lối tắt tròn dưới ảnh trang chủ: hai trang của thành phố (mở thẻ mới) và hai trang trong Sơn Trà Số.
 */

import React from 'react';
import { BookUser, CalendarDays, ExternalLink, FileText, LucideIcon, MonitorSmartphone } from 'lucide-react';
import { navigate, PATHS } from '../../shared/navigation';

interface QuickLink {
  label: string;
  href: string;
  Icon: LucideIcon;
  external?: boolean;
}

const LINKS: QuickLink[] = [
  { label: 'Dịch vụ công trực tuyến', href: 'https://dichvucong.danang.gov.vn/vi/', Icon: MonitorSmartphone, external: true },
  { label: 'Thủ tục hành chính', href: 'https://dichvucong.danang.gov.vn/vi/thu-tuc-hanh-chinh', Icon: FileText, external: true },
  { label: 'Lịch công tác', href: PATHS.schedule, Icon: CalendarDays },
  { label: 'Danh bạ điện thoại', href: PATHS.directory, Icon: BookUser },
];

/** Bấm thường thì chuyển trang trong ứng dụng; bấm giữ phím hay chuột giữa vẫn mở thẻ mới như liên kết. */
const openInside = (e: React.MouseEvent, path: string) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(path);
};

export const QuickLinks: React.FC = () => (
  <nav aria-label="Lối tắt hành chính">
    <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {LINKS.map(({ label, href, Icon, external }) => (
        <li key={href}>
          <a
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: (e: React.MouseEvent) => openInside(e, href) })}
            className="card-link h-full rounded-2xl bg-white border border-slate-200 hover:border-marine-300 p-4 flex flex-col lg:flex-row items-center gap-3 text-center lg:text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            <span className="w-16 h-16 shrink-0 rounded-full bg-marine-700 text-white grid place-items-center ring-4 ring-marine-100">
              <Icon className="w-8 h-8" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold text-gray-900 leading-snug">
              {label}
              {external && (
                <>
                  {' '}
                  <ExternalLink className="inline w-4 h-4 text-marine-700" aria-hidden="true" />
                  <span className="sr-only"> (mở trang ngoài trong thẻ mới)</span>
                </>
              )}
            </span>
          </a>
        </li>
      ))}
    </ul>
  </nav>
);
