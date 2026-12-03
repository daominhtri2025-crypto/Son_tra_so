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
  BookOpen,
  UserCheck,
  Shield,
  LogIn,
  LogOut,
  User,
  Footprints,
  AlertTriangle,
  ShieldCheck,
  PhoneCall,
  PhoneIncoming,
} from 'lucide-react';
import { telHref, useSupportInfo } from '../shared/support';

interface HeaderProps {
  currentRole: Role;
  currentUser: UserContext | null;
  onSelectRole: (role: Role) => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenProfileSettings?: () => void;
  fontScale: FontScale;
  onFontScale: (scale: FontScale) => void;
}

const PORTAL_LABEL: Record<Role, string> = {
  learner: 'Học viên',
  volunteer: 'Tình nguyện viên',
  admin: 'Quản trị viên (Admin)',
  reviewer: 'Người thẩm định',
};

/** Khi đã đăng nhập: chỉ một nút là cổng của chính tài khoản; nếu đang ở giao diện khác thì có nút quay về. */
const OwnPortalButton: React.FC<{ role: Role; currentRole: Role; onSelectRole: (r: Role) => void }> = ({
  role,
  currentRole,
  onSelectRole,
}) => {
  const isActive = currentRole === role;
  const label = isActive ? PORTAL_LABEL[role] : `Về ${PORTAL_LABEL[role]}`;
  const icon =
    role === 'learner' ? <BookOpen className="w-4 h-4" /> : role === 'volunteer' ? <UserCheck className="w-4 h-4" /> : role === 'reviewer' ? <ShieldCheck className="w-4 h-4" /> : <Shield className="w-4 h-4" />;
  return (
    <button
      type="button"
      onClick={() => onSelectRole(role)}
      className={`min-h-[44px] px-4 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 whitespace-nowrap transition focus:outline-none focus:ring-2 focus:ring-amber-300 ${
        isActive ? 'bg-amber-400 text-emerald-950 shadow' : 'bg-emerald-700/70 hover:bg-emerald-700 text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  currentUser,
  onSelectRole,
  onOpenLogin,
  onLogout,
  onOpenProfileSettings,
  fontScale,
  onFontScale,
}) => {
  const { phone: supportPhone } = useSupportInfo();
  return (
    <>
      <header
        // Không cố định (fixed): khi phóng chữ 125–150% trên điện thoại, header cố định che gần nửa màn hình.
        // B4: nền đặc để chữ trắng luôn đạt tương phản ≥ 4,5:1.
        className="relative z-40 text-white shadow-md border-b-4 border-amber-400 bg-emerald-900"
      >
      <div className="max-w-7xl mx-auto px-4 py-3 sm:py-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Logo & Title: bấm để về giao diện học viên (kể cả với quản trị viên, tình nguyện viên) */}
          <button
            type="button"
            onClick={() => {
              navigate(PATHS.home);
              onSelectRole('learner');
            }}
            className="flex items-center gap-3 text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-300"
            title="Về giao diện học viên"
            aria-label="Về giao diện học viên"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-400 text-emerald-900 flex items-center justify-center font-black text-2xl shadow-inner shrink-0">
              ST
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  SƠN TRÀ SỐ
                </h1>
                <span className="bg-emerald-950 border border-emerald-500 text-amber-300 text-sm font-semibold px-2.5 py-0.5 rounded-full">
                  Đà Nẵng
                </span>
              </div>
              <p className="text-sm text-emerald-100">
                Chuyển đổi số & Phổ cập kỹ năng số cho cộng đồng phường Sơn Trà
              </p>
            </div>
          </button>

          {/* User Session & Accessibility Controls */}
          <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
            {/* B3: cỡ chữ cho toàn trang (100% / 125% / 150%), nút đang chọn có aria-pressed */}
            <div role="group" aria-label="Cỡ chữ" className="inline-flex rounded-lg overflow-hidden border-2 border-emerald-600">
              {FONT_SCALES.map((scale, i) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => onFontScale(scale)}
                  aria-pressed={fontScale === scale}
                  title={FONT_SCALE_LABEL[scale]}
                  aria-label={FONT_SCALE_LABEL[scale]}
                  className={`min-h-[44px] min-w-[44px] px-2 font-black transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-400 ${
                    fontScale === scale ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-800 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <span style={{ fontSize: `${0.9 + i * 0.2}rem` }}>A</span>
                </button>
              ))}
            </div>

            {/* Thông tin tài khoản & Đăng nhập/Đăng xuất */}
            {currentUser ? (
              <div className="flex items-center gap-2 bg-emerald-900/80 px-3 py-1.5 rounded-xl border border-emerald-700 text-sm">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-300" />
                  <div className="leading-tight">
                    <div className="font-bold text-white truncate max-w-[140px]">
                      {currentUser.fullName}
                    </div>
                    <div className="text-sm text-emerald-100">
                      {currentUser.role === 'learner' ? 'Học viên' : PORTAL_LABEL[currentUser.role].replace(' (Admin)', '')}
                    </div>
                  </div>
                </div>

                {(currentUser.role === 'admin' || currentUser.role === 'volunteer') && onOpenProfileSettings && (
                  <button
                    type="button"
                    onClick={onOpenProfileSettings}
                    className="min-h-[36px] px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg font-bold text-sm flex items-center gap-1 transition ml-1"
                    title="Cài đặt tài khoản & Đổi mật khẩu cá nhân"
                  >
                    <User className="w-3.5 h-3.5 text-amber-300" />
                    <span>Hồ sơ & Đổi MK</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[36px] px-2.5 py-1 bg-rose-700/80 hover:bg-rose-700 text-white rounded-lg font-bold text-sm flex items-center gap-1 transition ml-1"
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
                className="min-h-[44px] px-4 py-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-sm rounded-xl flex items-center gap-2 shadow-sm transition"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {/* Lối tắt cho mọi người: học từng bước, khẩn cấp, quyền riêng tư */}
        <nav aria-label="Lối tắt" className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate(PATHS.easy)}
            className="min-h-[44px] px-3 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white font-bold text-sm flex items-center gap-2"
          >
            <Footprints className="w-4 h-4 text-amber-300" aria-hidden="true" /> Học từng bước
          </button>
          <button
            type="button"
            onClick={() => navigate(PATHS.emergency)}
            className="min-h-[44px] px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-bold text-sm flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Tôi vừa bị lừa
          </button>
          <a
            href={telHref(supportPhone)}
            className="min-h-[44px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-sm flex items-center gap-2"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" /> Gọi hỗ trợ {supportPhone}
          </a>
          <button
            type="button"
            onClick={() => navigate(PATHS.callback)}
            className="min-h-[44px] px-3 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white font-bold text-sm flex items-center gap-2"
          >
            <PhoneIncoming className="w-4 h-4 text-amber-300" aria-hidden="true" /> Nhờ gọi lại
          </button>
          <button
            type="button"
            onClick={() => navigate(PATHS.privacy)}
            className="min-h-[44px] px-3 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white font-bold text-sm flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" /> Quyền riêng tư
          </button>
        </nav>

        {/* Thanh vai trò chỉ hiện khi đã đăng nhập: cổng của tài khoản. Khách chọn vai trò ở thẻ đăng nhập trên trang. */}
        {currentUser && (
          <nav
            className="mt-3 pt-3 border-t border-emerald-700/60 flex items-center gap-1.5 overflow-x-auto pb-1"
            aria-label="Phân hệ người dùng"
          >
            <OwnPortalButton role={currentUser.role as Role} currentRole={currentRole} onSelectRole={onSelectRole} />
          </nav>
        )}
      </div>
    </header>
    </>
  );
};
