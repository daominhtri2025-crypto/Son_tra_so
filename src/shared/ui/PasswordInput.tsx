/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ô mật khẩu có nút xem lại chữ đã gõ. Mọi thuộc tính khác chuyển thẳng cho <input>.
 */

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const PasswordInput: React.FC<Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>> = ({ className = '', ...props }) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? 'text' : 'password'} className={`${className} !pr-14`} />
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
