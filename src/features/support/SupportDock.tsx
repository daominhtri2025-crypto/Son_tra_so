/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thanh hỗ trợ cố định ở đáy: bên trái là số hỗ trợ để người dân tự bấm trên điện thoại (không dùng tel:),
 * bên phải là nút mở trợ lý khi trang hiện tại cho phép. Chế độ Học từng bước có thanh "Nhờ giúp" riêng.
 */

import React from 'react';
import { MessageCircleQuestion, Phone } from 'lucide-react';
import { useSupportInfo } from '../../shared/support';
import { describePhone } from '../../shared/phone/phoneFormat';
import { CopyButton, PhoneInline } from '../../shared/phone/PhoneNumber';

export const SupportDock: React.FC<{ onAsk?: () => void }> = ({ onAsk }) => {
  const { phone } = useSupportInfo();
  return (
    // Dải nền đặc: chữ bài học cuộn khuất sau mép dải, không bị nút che giữa dòng.
    // Lớp "chat-dock" chừa chỗ cuộn (index.css).
    <aside aria-label="Hỗ trợ" className="chat-dock fixed inset-x-0 bottom-0 z-[45] bg-white border-t border-slate-200 px-3 sm:px-4 py-2">
      {/* Điện thoại: số một dòng, hai nút chia đôi hàng dưới. Màn hình rộng: tất cả một hàng. */}
      <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-x-2 md:gap-x-3 gap-y-1">
        <p className="w-full md:w-auto flex items-center justify-center gap-2 text-base text-gray-900">
          <Phone className="w-5 h-5 shrink-0 text-ocean-800" aria-hidden="true" />
          <span>
            {/* Màn hình hẹp: biểu tượng thay cho nhãn để số nằm gọn một dòng. */}
            <span className="sr-only lg:not-sr-only">Số hỗ trợ: </span>
            <PhoneInline phone={phone} />
          </span>
        </p>
        <CopyButton value={describePhone(phone).copyValue} className="min-h-[48px] grow md:grow-0 whitespace-nowrap max-sm:!px-2 max-sm:[&>svg]:hidden" />
        {onAsk && (
          <>
            <p className="hidden xl:block flex-1 basis-0 min-w-0 text-right text-base leading-snug text-gray-800">Cần hỏi thêm về bài học hay tin nhắn lạ?</p>
            <button
              type="button"
              onClick={onAsk}
              aria-label="Hỏi trợ lý Sơn Trà Số"
              className="min-h-[48px] grow md:grow-0 whitespace-nowrap md:ml-auto xl:ml-0 px-2 sm:px-4 rounded-full bg-ocean-800 hover:bg-ocean-900 text-white text-base font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
            >
              <MessageCircleQuestion className="hidden sm:block w-6 h-6 shrink-0" aria-hidden="true" />
              <span className="lg:hidden">Hỏi trợ lý</span>
              <span className="hidden lg:inline">Hỏi trợ lý Sơn Trà Số</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
};
