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
} from 'lucide-react';
import { useSupportInfo } from '../shared/support';
import { describePhone } from '../shared/phone/phoneFormat';
import { CopyButton, PhoneInline } from '../shared/phone/PhoneNumber';

const SHORTCUT =
  'min-h-[44px] px-3 py-1 text-left rounded-lg bg-ocean-50 hover:bg-ocean-100 border border-ocean-200 text-ocean-900 font-bold text-sm flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-ocean-700';

interface HeaderProps {
  currentUser: UserContext | null;
  onSelectRole: (role: Role) => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenProfileSettings?: () => void;
  fontScale: FontScale;
  onFontScale: (scale: FontScale) => void;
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
  hideSupportNumber = false,
}) => {
  const { phone: supportPhone } = useSupportInfo();
  return (
    <>
      <header
        // Không cố định (fixed): khi phóng chữ 125–150% trên điện thoại, header cố định che gần nửa màn hình.
        // B4: nền đặc, chữ đậm màu trên nền sáng để luôn đạt tương phản ≥ 4,5:1.
        className="relative z-40 text-gray-900 bg-white border-b border-slate-100 shadow-[0_2px_14px_rgba(15,23,42,0.05)]"
      >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4">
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
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-ocean-700 text-white flex items-center justify-center font-black text-2xl shadow-sm shrink-0">
              ST
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-ocean-900">
                  SƠN TRÀ SỐ
                </h1>
                <span className="hidden sm:inline-block bg-amber-100 border border-amber-500 text-amber-950 text-sm font-semibold px-2.5 py-0.5 rounded-full">
                  Đà Nẵng
                </span>
              </div>
              <p className="hidden sm:block text-sm text-gray-700">
                Chuyển đổi số & Phổ cập kỹ năng số cho cộng đồng phường Sơn Trà
              </p>
            </div>
          </button>

          {/* User Session & Accessibility Controls */}
          <div className="flex items-center gap-2 self-start md:self-auto md:ml-auto flex-wrap">
            {/* B3: cỡ chữ cho toàn trang (100% / 125% / 150%), nút đang chọn có aria-pressed */}
            <div role="group" aria-label="Cỡ chữ" className="inline-flex rounded-lg overflow-hidden border-2 border-ocean-700">
              {FONT_SCALES.map((scale, i) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => onFontScale(scale)}
                  aria-pressed={fontScale === scale}
                  title={FONT_SCALE_LABEL[scale]}
                  aria-label={FONT_SCALE_LABEL[scale]}
                  className={`min-h-[44px] min-w-[44px] px-2 font-bold transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-500 ${
                    fontScale === scale ? 'bg-ocean-700 text-white' : 'bg-white hover:bg-ocean-50 text-ocean-900'
                  }`}
                >
                  <span style={{ fontSize: `${0.95 + i * 0.15}rem` }}>A</span>
                </button>
              ))}
            </div>

            {/* Thông tin tài khoản & Đăng nhập/Đăng xuất */}
            {currentUser ? (
              <div className="flex flex-wrap items-center gap-2 bg-ocean-50 px-3 py-1.5 rounded-xl border border-ocean-200 text-sm">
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
                className="min-h-[44px] px-3 sm:px-4 py-2 bg-amber-400 hover:bg-amber-300 text-ocean-950 font-bold text-sm rounded-xl flex items-center gap-2 shadow-sm transition"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {/* Lối tắt cho mọi người: học từng bước, khẩn cấp, nhờ gọi lại, quyền riêng tư */}
        <nav aria-label="Lối tắt" className="mt-3 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate(PATHS.easy)} className={SHORTCUT}>
            <Footprints className="w-4 h-4" aria-hidden="true" /> Học từng bước
          </button>
          <button
            type="button"
            onClick={() => navigate(PATHS.emergency)}
            className="min-h-[44px] px-3 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-sm flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400"
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Tôi vừa bị lừa
          </button>
          <button type="button" onClick={() => navigate(PATHS.callback)} className={SHORTCUT}>
            <PhoneIncoming className="w-4 h-4" aria-hidden="true" /> Nhờ gọi lại
          </button>
          <button type="button" onClick={() => navigate(PATHS.privacy)} className={SHORTCUT}>
            <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Quyền riêng tư
          </button>
          {/* Số hỗ trợ để người dân tự bấm trên điện thoại */}
          {!hideSupportNumber && (
            <div className="col-span-2 lg:ml-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-amber-50 border border-amber-400 px-3 py-2 text-sm text-gray-900">
              <span>
                <Phone className="inline w-4 h-4 mr-1.5 align-[-2px]" aria-hidden="true" />
                Số hỗ trợ: <PhoneInline phone={supportPhone} />
              </span>
              <CopyButton value={describePhone(supportPhone).copyValue} />
            </div>
          )}
        </nav>
      </div>
    </header>
    </>
  );
};
