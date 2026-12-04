/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thanh tiến độ dùng chung. Số liệu luôn do nơi gọi truyền vào từ dữ liệu thật.
 */

import React from 'react';

export const ProgressBar: React.FC<{ value: number; max: number; label: string; complete?: boolean }> = ({ value, max, label, complete = false }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2.5 rounded-full bg-ocean-100 overflow-hidden">
    <div className={`progress-fill h-full rounded-full ${complete ? 'bg-ocean-800' : 'bg-ocean-500'}`} style={{ width: `${max > 0 ? Math.round((value / max) * 100) : 0}%` }} />
  </div>
);
