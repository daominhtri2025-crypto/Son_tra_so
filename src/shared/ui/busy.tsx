/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Trạng thái "đang gửi" dùng chung cho mọi biểu mẫu: chặn bấm hai lần, đổi nhãn và hiện vòng quay trong lúc chờ
 * máy chủ. Kết quả thành công hay lỗi vẫn do nơi gọi hiển thị từ phản hồi thật.
 */

import React, { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

export function useBusy<A extends unknown[]>(task: (...args: A) => Promise<unknown>) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (...args: A) => {
    // Biểu mẫu vẫn phải được chặn tải lại trang kể cả ở lần bấm thừa.
    (args[0] as { preventDefault?: () => void } | undefined)?.preventDefault?.();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task(...args);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

export const BusyButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; busyLabel?: string }> = ({
  busy,
  busyLabel = 'Đang lưu…',
  disabled,
  className = '',
  children,
  ...props
}) => (
  <button type="submit" {...props} disabled={busy || disabled} aria-busy={busy} className={`${className} inline-flex items-center justify-center gap-2 disabled:opacity-70`}>
    {busy ? (
      <>
        <Loader2 className="w-5 h-5 shrink-0 motion-safe:animate-spin" aria-hidden="true" /> {busyLabel}
      </>
    ) : (
      children
    )}
  </button>
);
