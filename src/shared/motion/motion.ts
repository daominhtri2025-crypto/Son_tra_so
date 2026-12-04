/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Hai hiệu ứng cần JavaScript: chuyển trang và đếm số. Cả hai đứng yên khi máy bật "giảm chuyển động".
 */

import { RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Mờ dần và trượt lên khi đổi màn hình. Dùng Web Animations để không phải gắn key (gắn key sẽ dựng lại
 * cả trang và mất dữ liệu đang nhập). shift = false khi trong vùng có thanh cố định cuối màn hình.
 */
export function usePageTransition(ref: RefObject<HTMLElement | null>, screen: string, shift: boolean) {
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (prefersReducedMotion()) return;
    const from: Keyframe = shift ? { opacity: 0, transform: 'translateY(10px)' } : { opacity: 0 };
    const to: Keyframe = shift ? { opacity: 1, transform: 'none' } : { opacity: 1 };
    ref.current?.animate([from, to], { duration: 220, easing: 'ease-out' });
  }, [ref, screen, shift]);
}

const counted = new Set<string>();

/** Đếm từ 0 tới số thật đúng một lần cho mỗi thẻ trong phiên; các lần vẽ lại hiện ngay số mới. */
export function useCountUp(id: string, target: number, duration = 600): number {
  const [shown, setShown] = useState<number | null>(() => (counted.has(id) || target === 0 || prefersReducedMotion() ? null : 0));

  useEffect(() => {
    if (shown === null) return;
    counted.add(id);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      if (t >= 1) return setShown(null);
      setShown(Math.round(target * t));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
    // Chỉ khởi động một lần; số đổi giữa chừng thì lượt đếm bắt đầu lại theo số mới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return shown ?? target;
}
