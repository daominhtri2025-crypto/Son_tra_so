/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Khung chờ có hình dạng gần giống nội dung. Chỉ hiện trong lúc thật sự đang tải; lời "Đang tải…" dành cho
 * trình đọc màn hình và người đang bật giảm chuyển động.
 */

import React from 'react';

const block = 'skeleton rounded-2xl bg-slate-200';

const SHAPES = {
  /** Cả trang: một khối đầu trang và ba thẻ. */
  page: (
    <>
      <div className={`${block} h-40`} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${block} h-32`} />
        <div className={`${block} h-32`} />
        <div className={`${block} h-32`} />
      </div>
    </>
  ),
  /** Số liệu rồi tới bảng. */
  stats: (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`${block} h-28`} />
        <div className={`${block} h-28`} />
        <div className={`${block} h-28`} />
      </div>
      <div className={`${block} h-48`} />
    </>
  ),
  list: (
    <>
      <div className={`${block} h-16`} />
      <div className={`${block} h-16`} />
      <div className={`${block} h-16`} />
    </>
  ),
} as const;

export const Skeleton: React.FC<{ shape?: keyof typeof SHAPES; label: string }> = ({ shape = 'list', label }) => (
  <div role="status" className="space-y-4">
    <p className="text-center text-gray-700">{label}</p>
    <div aria-hidden="true" className="space-y-4">
      {SHAPES[shape]}
    </div>
  </div>
);
