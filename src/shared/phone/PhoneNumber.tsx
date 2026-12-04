/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thành phần dùng chung cho mọi số điện thoại hỗ trợ: thẻ thông tin, dòng số trong câu và nút "Sao chép số".
 */

import React, { useEffect, useState } from 'react';
import { Check, Copy, Phone } from 'lucide-react';
import { describePhone } from './phoneFormat';
import { createPortal } from 'react-dom';

/** Bộ nhớ tạm hiện đại cần https hoặc localhost; nơi khác dùng cách chép cũ. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export const CopyButton: React.FC<{ value: string; className?: string }> = ({ value, className = '' }) => {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 3000);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <>
    {state === 'copied' &&
      createPortal(
        // Chỉ để nhìn: trình đọc màn hình đã nghe "Đã chép" ở chính nút.
        <p aria-hidden="true" className="copy-toast fade-up fixed top-3 inset-x-3 z-[60] mx-auto w-fit max-w-full rounded-xl bg-gray-900 text-white px-4 py-3 text-lg font-bold flex items-center gap-2 shadow-lg pointer-events-none">
          <Check className="pop w-5 h-5 shrink-0" /> Đã chép số {value}
        </p>,
        document.body,
      )}
    <button
      type="button"
      onClick={async () => setState((await copyText(value)) ? 'copied' : 'failed')}
      className={`min-h-[44px] px-3 rounded-xl border-2 border-ocean-800 bg-white text-ocean-900 hover:bg-ocean-50 text-sm font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400 ${className}`}
    >
      {state === 'copied' ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
      <span aria-live="polite">{state === 'copied' ? 'Đã chép' : state === 'failed' ? 'Chưa chép được' : 'Sao chép số'}</span>
    </button>
    </>
  );
};

/** Số điện thoại nằm trong một câu: "(0236) 1022 hoặc *1022". */
export const PhoneInline: React.FC<{ phone: string; compact?: boolean }> = ({ phone, compact = false }) => {
  const { primary, alternative } = describePhone(phone);
  return (
    <>
      <strong className="font-bold select-all whitespace-nowrap">{primary}</strong>
      {alternative && (
        // compact: màn hình hẹp chỉ hiện số chính để khung cố định không chiếm chỗ bài học.
        <span className={compact ? 'hidden sm:inline' : undefined}>
          {' '}
          hoặc <strong className="font-bold select-all whitespace-nowrap">{alternative}</strong>
        </span>
      )}
    </>
  );
};

const TONES = {
  default: 'border-ocean-700 bg-white',
  accent: 'border-amber-500 bg-amber-50',
  danger: 'border-rose-700 bg-rose-50',
} as const;

export const PhoneCard: React.FC<{ label: string; phone: string; note?: string; tone?: keyof typeof TONES }> = ({
  label,
  phone,
  note,
  tone = 'default',
}) => {
  const { primary, alternative, copyValue } = describePhone(phone);
  return (
    <div className={`rounded-2xl border-2 p-4 flex flex-col gap-2 ${TONES[tone]}`}>
      <p className="text-lg font-bold text-gray-900 flex items-center gap-2">
        <Phone className="w-6 h-6 shrink-0" aria-hidden="true" /> {label}
      </p>
      <p className="text-3xl font-black text-gray-950 select-all">{primary}</p>
      {alternative && (
        <p className="text-lg text-gray-900">
          hoặc bấm <strong className="font-black select-all">{alternative}</strong>
        </p>
      )}
      {note && <p className="text-base text-gray-800">{note}</p>}
      <CopyButton value={copyValue} className="mt-auto self-start" />
    </div>
  );
};
