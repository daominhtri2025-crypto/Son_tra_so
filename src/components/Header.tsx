/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thanh tiêu đề và điều hướng vai trò của Sơn Trà Số
 * Tích hợp trạng thái phiên đăng nhập, vai trò xác thực và bảo mật
 */

import React from 'react';
import { Role } from '../types';
import { UserContext } from '../types';
import { FONT_SCALES, FONT_SCALE_LABEL, FontScale } from '../shared/a11y/fontScale';
import { navigate, PATHS } from '../shared/navigation';
import {
  UserCheck,
  Shield,
  LogIn,
  LogOut,
  User,
  Footprints,
  AlertTriangle,
  ShieldCheck,
  Phone,
  PhoneIncoming,
  Home,
  BookOpen,
  Newspaper,
} from 'lucide-react';
import { useSupportInfo } from '../shared/support';
import { describePhone } from '../shared/phone/phoneFormat';
import { CopyButton, PhoneInline } from '../shared/phone/PhoneNumber';

/** Trang học nằm trong phân hệ học viên nên nhân viên bấm vào thì chuyển về phân hệ đó. */
const LEARNER_PAGES: string[] = [PATHS.home, PATHS.lessons];

/** Menu chức năng cho mọi người; mục đang mở được tô nền và đánh dấu aria-current. */
const SHORTCUTS = [
  { path: PATHS.home, label: 'Trang chủ', Icon: Home, danger: false },
  { path: PATHS.lessons, label: 'Bài học', Icon: BookOpen, danger: false },
  { path: PATHS.easy, label: 'Học từng bước', Icon: Footprints, danger: false },
  { path: PATHS.news, label: 'Tin tức', Icon: Newspaper, danger: false },
  { path: PATHS.emergency, label: 'Tôi vừa bị lừa', Icon: AlertTriangle, danger: true },
  { path: PATHS.callback, label: 'Nhờ gọi lại', Icon: PhoneIncoming, danger: false },
] as const;

const shortcutClass = (active: boolean, danger: boolean): string => {
  const tone = danger
    ? active
      ? 'bg-rose-700 text-white border-rose-700'
      : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
    : active
      ? 'bg-ocean-100 text-ocean-900 border-ocean-300'
      : 'bg-white text-gray-800 border-slate-200 hover:bg-ocean-50 hover:border-ocean-300';
  // Sáu nút rộng bằng nhau: dưới 1024 px là lưới 3 cột (điện thoại để biểu tượng trên chữ), từ 1024 px nằm một hàng.
  return `min-h-[56px] sm:min-h-[48px] px-1 sm:px-3 lg:px-1 py-1 text-center sm:text-left lg:text-center rounded-xl border font-bold text-sm leading-tight flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 lg:gap-1.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${tone}`;
};

interface HeaderProps {
  currentUser: UserContext | null;
  onSelectRole: (role: Role) => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenProfileSettings?: () => void;
  fontScale: FontScale;
  onFontScale: (scale: FontScale) => void;
  /** Đường dẫn hiện tại, để đánh dấu lối tắt đang mở. */
  path: string;
  /** Đang đứng ở trang làm việc của chính tài khoản. */
  portalOpen: boolean;
  /** Chế độ Học từng bước đã có số ở khung cuối màn hình, không lặp lại trên đầu trang. */
  hideSupportNumber?: boolean;
}

const ROLE_NAME: Record<Role, string> = {
  learner: 'Học viên',
  volunteer: 'Tình nguyện viên',
  admin: 'Quản trị viên',
  reviewer: 'Người thẩm định',
};

/** Trang làm việc riêng của từng vai trò; học viên về trang học bằng cách bấm tên Sơn Trà Số. */
const PORTAL: Partial<Record<Role, { label: string; Icon: React.ElementType }>> = {
  admin: { label: 'Trang Quản trị', Icon: Shield },
  volunteer: { label: 'Trang Tình nguyện', Icon: UserCheck },
  reviewer: { label: 'Trang Thẩm định', Icon: ShieldCheck },
};

const ACCOUNT_BUTTON =
  'min-h-[44px] px-3 py-1 rounded-lg font-bold text-sm flex items-center gap-1.5 whitespace-nowrap transition focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

/** Lối vào trang làm việc, nằm ngay trong cụm tài khoản. */
const PortalLink: React.FC<{ role: Role; active: boolean; onOpen: (r: Role) => void }> = ({ role, active, onOpen }) => {
  const portal = PORTAL[role];
  if (!portal) return null;
  const { label, Icon } = portal;
  return (
    <nav aria-label="Phân hệ người dùng">
      <button
        type="button"
        onClick={() => {
          navigate(PATHS.home);
          onOpen(role);
        }}
        aria-current={active ? 'page' : undefined}
        className={`${ACCOUNT_BUTTON} border border-ocean-800 ${active ? 'bg-ocean-800 text-white' : 'bg-white hover:bg-ocean-100 text-ocean-900'}`}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
        <span>{label}</span>
      </button>
    </nav>
  );
};

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onSelectRole,
  onOpenLogin,
  onLogout,
  onOpenProfileSettings,
  fontScale,
  onFontScale,
  portalOpen,
  path,
  hideSupportNumber = false,
}) => {
  const { phone: supportPhone } = useSupportInfo();
  return (
    <>
      <header
        // Không cố định (fixed): khi phóng chữ 125–150% trên điện thoại, header cố định che gần nửa màn hình.
        // B4: nền đặc, chữ đậm màu trên nền sáng để luôn đạt tương phản ≥ 4,5:1.
        className="relative z-40 text-gray-900 bg-white border-b border-slate-200"
      >
      {/* Thanh tiện ích: địa bàn và cỡ chữ */}
      <div className="bg-ocean-800 text-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-bold">Phường Sơn Trà · Thành phố Đà Nẵng</p>
          {/* B3: cỡ chữ cho toàn trang, hai mức ghi bằng chữ; nút đang chọn có aria-pressed */}
          <div role="group" aria-label="Cỡ chữ" className="flex flex-wrap items-center gap-1">
            {FONT_SCALES.map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => onFontScale(scale)}
                aria-pressed={fontScale === scale}
                className={`min-h-[48px] px-3 rounded-lg font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                  fontScale === scale ? 'bg-white text-ocean-900' : 'bg-ocean-900 hover:bg-ocean-950 text-white'
                }`}
              >
                {FONT_SCALE_LABEL[scale]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3">
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-3">
          {/* Logo & Title: bấm để về giao diện học viên (kể cả với quản trị viên, tình nguyện viên) */}
          <button
            type="button"
            onClick={() => {
              navigate(PATHS.home);
              onSelectRole('learner');
            }}
            className="flex items-center gap-3 text-left rounded-xl md:flex-1 md:basis-64 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-700"
            title="Về giao diện học viên"
            aria-label="Về giao diện học viên"
          >
            <span className="w-12 h-12 rounded-xl bg-ocean-800 text-white flex items-center justify-center font-black text-xl shrink-0">ST</span>
            <span className="block">
              <span className="block text-xl font-black tracking-tight text-ocean-900">SƠN TRÀ SỐ</span>
              <span className="hidden sm:block text-sm text-gray-700">Chuyển đổi số & Phổ cập kỹ năng số cho cộng đồng</span>
            </span>
          </button>

          {/* Thông tin phiên đăng nhập */}
          {/* Đã đăng nhập thì cụm tài khoản rộng: màn hình lớn để số hỗ trợ lên cạnh logo, tài khoản xuống hàng dưới. */}
          <div className={`flex flex-wrap items-center gap-2 md:ml-auto md:justify-end ${currentUser ? 'lg:contents' : ''}`}>
          {/* Số hỗ trợ để người dân tự bấm trên điện thoại: khung gọn đúng theo nội dung, số và nút thẳng hàng */}
          {!hideSupportNumber && (
            <div className={`order-last ${currentUser ? 'md:order-first lg:order-none' : 'md:order-first'} flex flex-wrap items-center justify-between gap-x-3 gap-y-1 w-full md:w-auto rounded-xl bg-ocean-50 border border-ocean-200 py-1 pl-3 pr-1 text-sm text-gray-900`}>
              <span className="flex items-center gap-2 flex-1 basis-[10rem] md:basis-auto">
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block md:inline">Số hỗ trợ: </span>
                  <PhoneInline phone={supportPhone} />
                </span>
              </span>
              <CopyButton value={describePhone(supportPhone).copyValue} className="grow md:grow-0 whitespace-nowrap" />
            </div>
          )}
          {/* Thông tin tài khoản & Đăng nhập/Đăng xuất */}
          {currentUser ? (
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto bg-ocean-50 px-3 py-1.5 rounded-xl border border-ocean-200 text-sm">
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-ocean-800" />
                <div className="leading-tight">
                  <div className="font-bold text-gray-900 truncate max-w-[140px]">
                    {currentUser.fullName}
                  </div>
                  <div className="text-sm text-gray-700">
                    {ROLE_NAME[currentUser.role as Role]}
                  </div>
                </div>
              </div>

              <PortalLink role={currentUser.role as Role} active={portalOpen} onOpen={onSelectRole} />

              {(currentUser.role === 'admin' || currentUser.role === 'volunteer') && onOpenProfileSettings && (
                <button
                  type="button"
                  onClick={onOpenProfileSettings}
                  className={`${ACCOUNT_BUTTON} bg-white border border-ocean-700 hover:bg-ocean-100 text-ocean-900`}
                  title="Cài đặt tài khoản & Đổi mật khẩu cá nhân"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Hồ sơ & Đổi MK</span>
                </button>
              )}

              <button
                type="button"
                onClick={onLogout}
                className={`${ACCOUNT_BUTTON} bg-rose-700 hover:bg-rose-800 text-white`}
                title="Đăng xuất và hủy phiên làm việc"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[54px] px-4 py-2 bg-ocean-800 hover:bg-ocean-900 text-white font-bold text-sm rounded-xl flex items-center gap-2 shadow-sm focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập</span>
            </button>
          )}
          </div>
        </div>

        {/* Menu chức năng: trang chủ, bài học, học từng bước, tin tức, khẩn cấp, nhờ gọi lại */}
        <nav aria-label="Lối tắt" className="mt-3 grid grid-cols-3 lg:grid-cols-6 gap-2">
          {SHORTCUTS.map(({ path: to, label, Icon, danger }) => {
            const active =
              to === PATHS.home
                ? path === to && !(currentUser && portalOpen)
                : path === to || path.startsWith(to + '/') || (to === PATHS.lessons && path.startsWith(PATHS.lesson + '/'));
            return (
              <button
                key={to}
                type="button"
                onClick={() => {
                  navigate(to);
                  if (currentUser && LEARNER_PAGES.includes(to)) onSelectRole('learner');
                }}
                aria-current={active ? 'page' : undefined} className={shortcutClass(active, danger)}>
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" /> {label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
    </>
  );
};
