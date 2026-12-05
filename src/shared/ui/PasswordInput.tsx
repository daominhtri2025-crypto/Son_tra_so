/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ô mật khẩu có nút xem lại chữ đã gõ. Mọi thuộc tính khác chuyển thẳng cho <input>.
 * Chính sách: không để trình duyệt hay trình quản lý mật khẩu tự điền/lưu mật khẩu (buộc gõ lại mỗi lần).
 * Mặc định autocomplete="off" và đánh dấu bỏ qua cho LastPass, 1Password, Bitwarden. Đây là yêu cầu gửi tới
 * trình duyệt, không phải bảo đảm: Chrome, Edge, Safari vẫn có thể đề nghị lưu nếu người dùng tự bấm "Lưu".
 */

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const PasswordInput: React.FC<Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>> = ({ className = '', ...props }) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        autoComplete="off"
        data-lpignore="true"
        data-1p-ignore="true"
        data-bwignore="true"
        data-form-type="other"
        {...props}
        type={shown ? 'text' : 'password'}
        className={`${className} !pr-14`}
      />
      <button
        type="button"
        aria-pressed={shown}
        aria-label={shown ? 'Ẩn chữ đã gõ' : 'Hiện chữ đã gõ'}
        onClick={() => setShown((v) => !v)}
        className="absolute inset-y-0 right-0 w-12 grid place-items-center rounded-r-xl text-gray-700 hover:text-ocean-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
      >
        {shown ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
      </button>
    </div>
  );
};
