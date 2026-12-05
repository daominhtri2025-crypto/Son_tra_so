/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Khung trang Quản trị: thanh bên chia nhóm (màn hình hẹp: nút mở menu), đường dẫn và tiêu đề trang.
 * Chỉ lo bố cục; nội dung từng mục do AdminPortal truyền vào.
 */

import React, { useState } from 'react';
import { BarChart3, BookOpen, ChevronDown, ClipboardCheck, Gauge, Headset, Image, LucideIcon, Newspaper, UserCog, Users } from 'lucide-react';

export type AdminTab = 'reports' | 'volunteers' | 'groups' | 'lessons' | 'editorial' | 'support' | 'pilot' | 'news' | 'hero';

interface Item {
  tab: AdminTab;
  /** Tên đầy đủ: tiêu đề trang và đường dẫn. */
  label: string;
  /** Tên trong menu bên trái: đủ ngắn để nằm trên một dòng (nhóm đã nói rõ ngữ cảnh). */
  short: string;
  description: string;
  Icon: LucideIcon;
}

const NAV: { title: string; items: Item[] }[] = [
  {
    title: 'Tổng quan',
    items: [
      { tab: 'reports', label: 'Thống kê & Báo cáo Chuyên sâu', short: 'Thống kê & Báo cáo', description: 'Tình hình học tập, đối chiếu năng lực trước và sau khóa học.', Icon: BarChart3 },
      { tab: 'pilot', label: 'Chỉ số Giai đoạn 1', short: 'Chỉ số Giai đoạn 1', description: 'Chỉ tiêu của các tổ dân phố thí điểm.', Icon: Gauge },
    ],
  },
  {
    title: 'Quản lý cộng đồng',
    items: [
      { tab: 'support', label: 'Hỗ trợ & Lớp học', short: 'Hỗ trợ & Lớp học', description: 'Số hỗ trợ, yêu cầu nhờ gọi lại, câu hỏi gửi trợ lý và lịch lớp.', Icon: Headset },
      { tab: 'volunteers', label: 'Quản lý Tình nguyện viên', short: 'Tình nguyện viên', description: 'Thêm, khóa và cấp lại quyền truy cập cho tình nguyện viên.', Icon: UserCog },
      { tab: 'groups', label: 'Tổ dân phố & Thẻ học viên', short: 'Tổ dân phố & Thẻ học viên', description: 'Tổ dân phố, phân công và thẻ học viên.', Icon: Users },
    ],
  },
  {
    title: 'Quản lý học tập',
    items: [
      { tab: 'lessons', label: 'Quản lý Bài học & Xóa mềm', short: 'Bài học & Xóa mềm', description: 'Soạn, sửa, đăng, ẩn và khôi phục bài học.', Icon: BookOpen },
      { tab: 'editorial', label: 'Biên tập & Thẩm định', short: 'Biên tập & Thẩm định', description: 'Theo dõi bài từ bản nháp tới khi được duyệt và đăng.', Icon: ClipboardCheck },
    ],
  },
  {
    title: 'Truyền thông',
    items: [
      { tab: 'news', label: 'Bản tin Sơn Trà', short: 'Bản tin Sơn Trà', description: 'Tin và dữ liệu lấy từ cổng phường, tin đăng tay, nguồn RSS.', Icon: Newspaper },
      { tab: 'hero', label: 'Ảnh trang chủ', short: 'Ảnh trang chủ', description: 'Khung trình chiếu hiện trên trang chủ.', Icon: Image },
    ],
  },
];

interface Props {
  active: AdminTab;
  onSelect: (tab: AdminTab) => void;
  /** Số đi kèm tên mục, ví dụ số tài khoản tình nguyện viên. */
  counts?: Partial<Record<AdminTab, number>>;
  children: React.ReactNode;
}

export const AdminShell: React.FC<Props> = ({ active, onSelect, counts = {}, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const current = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))).find((i) => i.tab === active)!;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-6 space-y-4 lg:space-y-0 items-start">
      <nav aria-label="Menu quản trị" className="rounded-2xl bg-white border border-slate-200 p-2">
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="admin-menu"
          onClick={() => setMenuOpen((o) => !o)}
          className="lg:hidden w-full min-h-[48px] px-3 rounded-xl flex items-center justify-between gap-2 text-left font-bold text-gray-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
        >
          <span>Menu quản trị: {current.label}</span>
          <ChevronDown className={`w-5 h-5 shrink-0 ${menuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <div id="admin-menu" className={`${menuOpen ? 'block' : 'hidden'} lg:block space-y-3 pt-2 lg:pt-0`}>
          {NAV.map((group) => (
            <div key={group.title}>
              <p className="px-3 py-1 text-sm font-bold uppercase tracking-wide text-gray-600">{group.title}</p>
              <ul className="space-y-1">
                {group.items.map(({ tab, label, short, Icon }) => (
                  <li key={tab}>
                    <button
                      type="button"
                      aria-current={active === tab ? 'page' : undefined}
                      onClick={() => {
                        onSelect(tab);
                        setMenuOpen(false);
                      }}
                      title={label}
                      className={`nav-item w-full min-h-[48px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left text-sm xl:text-[0.9375rem] leading-snug font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                        active === tab ? 'bg-ocean-100 text-ocean-900' : 'text-gray-800 hover:bg-sand-100'
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                      {/* Một dòng: tên ngắn, không ngắt từng chữ; nếu cỡ chữ rất lớn thì cắt bằng "…" và tên đầy đủ ở title. */}
                      <span className="min-w-0 flex-1 truncate">
                        {short}
                      </span>
                      {counts[tab] !== undefined && (
                        <span className="shrink-0 min-w-[1.75rem] px-1.5 rounded-full bg-ocean-700 text-white text-sm text-center" aria-label={`${counts[tab]} mục`}>
                          {counts[tab]}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0 space-y-6">
        <header className="space-y-1">
          <p className="text-sm text-gray-700">
            Quản trị <span aria-hidden="true">›</span> {current.group} <span aria-hidden="true">›</span> <strong>{current.label}</strong>
          </p>
          <h2 className="text-2xl font-black text-gray-900">{current.label}</h2>
          <p className="text-base text-gray-700">{current.description}</p>
        </header>
        {children}
      </div>
    </div>
  );
};
