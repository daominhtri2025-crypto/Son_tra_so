/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lời chào đầu trang chủ và hai lối đi chính của người dân. Ảnh bên cạnh là khung trình chiếu do quản trị đăng
 * (không có ảnh thì phần chữ chiếm cả hàng, không dùng ảnh minh họa giả).
 */

import React from 'react';
import { Headset, PlayCircle } from 'lucide-react';
import { navigate, PATHS } from '../../shared/navigation';

const action =
  'min-h-[52px] px-5 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

export const HomeHero: React.FC<{ media?: React.ReactNode }> = ({ media }) => (
  <section aria-labelledby="home-title" className={`rounded-3xl bg-white border border-slate-200 p-5 sm:p-8 grid gap-6 items-center ${media ? 'lg:grid-cols-2' : ''}`}>
    <div className="space-y-4 max-w-2xl">
      <p className="inline-block rounded-full bg-ocean-100 text-ocean-900 text-sm font-bold px-3 py-1">Học kỹ năng số cùng phường Sơn Trà</p>
      <h2 id="home-title" className="text-3xl font-black leading-tight text-gray-900">
        Chuyển đổi số bắt đầu từ những điều nhỏ nhất
      </h2>
      <p className="text-lg text-gray-700">Học, thực hành và dùng công nghệ số an toàn trong cuộc sống hằng ngày, từng bước một.</p>
      <div className="flex flex-col sm:flex-row gap-3">
        <button type="button" onClick={() => navigate(PATHS.easy)} className={`${action} bg-ocean-800 hover:bg-ocean-900 text-white`}>
          <PlayCircle className="w-5 h-5" aria-hidden="true" /> Bắt đầu học
        </button>
        <button type="button" onClick={() => navigate(PATHS.callback)} className={`${action} bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900`}>
          <Headset className="w-5 h-5" aria-hidden="true" /> Hỗ trợ tôi
        </button>
      </div>
    </div>
    {media && <div className="min-w-0">{media}</div>}
  </section>
);

/** Lời mời để lại số cho tình nguyện viên, đặt cuối trang chủ. */
export const VolunteerInvite: React.FC = () => (
  <section aria-labelledby="invite-title" className="rounded-3xl bg-ocean-100 border border-ocean-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
    <div className="max-w-2xl">
      <h2 id="invite-title" className="text-xl font-black text-gray-900">
        Cần tình nguyện viên hướng dẫn trực tiếp?
      </h2>
      <p className="text-base text-gray-800">Bác gặp khó khi thao tác trên điện thoại thì để lại số, tình nguyện viên của tổ sẽ gọi lại.</p>
    </div>
    <button type="button" onClick={() => navigate(PATHS.callback)} className={`${action} shrink-0 bg-ocean-800 hover:bg-ocean-900 text-white`}>
      Đăng ký nhờ gọi lại
    </button>
  </section>
);
