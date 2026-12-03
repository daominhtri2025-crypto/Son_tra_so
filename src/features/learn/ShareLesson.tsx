/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Chia sẻ nhanh một bài vào nhóm Zalo của tổ dân phố. Mỗi bài có đường dẫn riêng /bai/<số>.
 * Trên điện thoại dùng bảng chia sẻ của máy (chọn Zalo); máy không hỗ trợ thì sao chép liên kết để dán vào Zalo.
 */

import React, { useState } from 'react';
import { PATHS } from '../../shared/navigation';
import { Check, Share2 } from 'lucide-react';

export function lessonUrl(lessonNo: number): string {
  return `${window.location.origin}${PATHS.lesson}/${lessonNo}`;
}

export const ShareLesson: React.FC<{ lessonNo: number; title: string }> = ({ lessonNo, title }) => {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = lessonUrl(lessonNo);
    const text = `Bài học Sơn Trà Số: ${title}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url });
        return;
      } catch {
        // Người dùng đóng bảng chia sẻ: không làm gì thêm.
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 4000);
    } catch {
      window.prompt('Sao chép liên kết này rồi dán vào nhóm Zalo:', url);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className="min-h-[48px] px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold flex items-center gap-2"
    >
      {copied ? <Check className="w-5 h-5" aria-hidden="true" /> : <Share2 className="w-5 h-5" aria-hidden="true" />}
      {copied ? 'Đã sao chép, dán vào nhóm Zalo' : 'Chia sẻ vào Zalo'}
    </button>
  );
};
