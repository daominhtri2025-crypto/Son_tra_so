/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Giữ an toàn phiên đăng nhập khi người dùng quên đăng xuất.
 *  - Trang còn mở: mỗi chu kỳ (mặc định 2 phút) báo máy chủ. Có thao tác thì gọi /me (tính là thao tác),
 *    không thì gọi /auth/heartbeat (chỉ báo "trang còn mở"). Tắt trình duyệt, tắt máy là tín hiệu dừng,
 *    máy chủ tự hủy phiên sau vài phút.
 *  - Không thao tác quá thời gian rảnh do máy chủ quy định: tự đăng xuất ngay trên giao diện.
 *  - Máy chủ trả 401 ở bất kỳ yêu cầu nào (SESSION_EXPIRED_EVENT): đưa về trạng thái chưa đăng nhập.
 */

import { useEffect, useRef } from 'react';
import { apiClient, SESSION_EXPIRED_EVENT } from '../../services/apiClient';
import type { UserContext } from '../../types';

export type SessionEndReason = 'idle' | 'expired';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
const DEFAULT_IDLE_MINUTES = 30;
const DEFAULT_HEARTBEAT_SECONDS = 120;

export function useSessionGuard(user: UserContext | null, onEnd: (reason: SessionEndReason) => void): void {
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    if (!user) return;
    const idleMs = (user.session?.idleMinutes ?? DEFAULT_IDLE_MINUTES) * 60_000;
    const beatMs = (user.session?.heartbeatSeconds ?? DEFAULT_HEARTBEAT_SECONDS) * 1000;
    let lastActivity = Date.now();
    let lastReported = Date.now();
    let ended = false;
    let busy = false;

    const end = (reason: SessionEndReason) => {
      if (ended) return;
      ended = true;
      onEndRef.current(reason);
    };
    const markActive = () => {
      lastActivity = Date.now();
    };
    const tick = async () => {
      if (ended || busy) return;
      const now = Date.now();
      if (now - lastActivity >= idleMs) {
        busy = true;
        await apiClient.request({ method: 'POST', path: '/auth/logout', body: {} });
        end('idle');
        return;
      }
      busy = true;
      const active = lastActivity > lastReported;
      const res = active
        ? await apiClient.request<{ authenticated: boolean }>({ method: 'GET', path: '/me' })
        : await apiClient.request<{ authenticated: boolean }>({ method: 'POST', path: '/auth/heartbeat', body: {} });
      busy = false;
      if (res.status === 0) return; // Mất mạng tạm thời: thử lại ở chu kỳ sau.
      if (res.status === 401 || res.body.authenticated === false) {
        end('expired');
        return;
      }
      if (active) lastReported = now;
    };
    // Điện thoại tạm dừng trang ở nền: quay lại thì kiểm tra ngay, không chờ hết chu kỳ.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    const onExpired = () => end('expired');

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, markActive, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const timer = window.setInterval(() => void tick(), beatMs);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, markActive, { capture: true }));
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.clearInterval(timer);
    };
  }, [user?.id, user?.session?.idleMinutes, user?.session?.heartbeatSeconds]);
}
