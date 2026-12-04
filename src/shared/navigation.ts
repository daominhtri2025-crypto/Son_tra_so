/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Điều hướng tối thiểu bằng History API cho các trang có đường dẫn riêng (/de, /khan-cap, /quyen-rieng-tu,
 * /dang-nhap). Máy chủ (.htaccess) và Vite đều trả index.html cho mọi đường dẫn nên tải lại trang vẫn đúng.
 * Router đầy đủ (ADR-3) sẽ thay thế mô-đun này ở bước sau.
 */

import { useEffect, useState } from 'react';

const EVENT = 'st:navigate';

export function navigate(path: string): void {
  if (window.location.pathname + window.location.hash === path) return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new Event(EVENT));
  window.scrollTo({ top: 0 });
}

/** Đường dẫn hiện tại; cập nhật khi bấm liên kết nội bộ hoặc nút Quay lại của trình duyệt. */
export function usePath(): string {
  const [path, setPath] = useState<string>(() => window.location.pathname);
  useEffect(() => {
    const update = () => setPath(window.location.pathname);
    window.addEventListener('popstate', update);
    window.addEventListener(EVENT, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener(EVENT, update);
    };
  }, []);
  return path;
}

/** Các đường dẫn trang riêng. Giữ ở một chỗ để không gõ sai chuỗi trong component. */
export const PATHS = {
  home: '/',
  lessons: '/bai-hoc',
  news: '/tin-tuc',
  easy: '/de',
  emergency: '/khan-cap',
  privacy: '/quyen-rieng-tu',
  cardLogin: '/dang-nhap',
  callback: '/nho-goi-lai',
  schedule: '/lich-cong-tac',
  directory: '/danh-ba',
  /** Đường dẫn riêng của từng bài để chia sẻ vào nhóm Zalo: /bai/<số bài>. */
  lesson: '/bai',
} as const;

/** Số bài trong đường dẫn /bai/<số>, hoặc null. */
export function lessonNoFromPath(path: string): number | null {
  const match = /^\/bai\/(\d+)$/.exec(path);
  return match ? Number(match[1]) : null;
}
