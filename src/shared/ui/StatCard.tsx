/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Thẻ số liệu dùng chung cho các trang quản trị. Chỉ hiển thị; cách tính nằm ở nơi gọi.
 */

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { useCountUp } from '../motion/motion';

const TONES = {
  primary: 'bg-ocean-100 text-ocean-800',
  secondary: 'bg-marine-100 text-marine-800',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-rose-50 text-rose-800',
} as const;

interface Props {
  label: string;
  value: React.ReactNode;
  hint?: string;
  Icon?: LucideIcon;
  tone?: keyof typeof TONES;
}

const CountUp: React.FC<{ id: string; value: number }> = ({ id, value }) => <>{useCountUp(id, value)}</>;

export const StatCard: React.FC<Props> = ({ label, value, hint, Icon, tone = 'primary' }) => (
  <div className="stat-card fade-up rounded-2xl bg-white border border-slate-200 p-4 flex flex-col gap-1">
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm text-gray-700">{label}</p>
      {Icon && (
        <span className={`w-9 h-9 shrink-0 rounded-lg grid place-items-center ${TONES[tone]}`}>
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
      )}
    </div>
    <p className="text-3xl font-black text-gray-900">{typeof value === 'number' ? <CountUp id={label} value={value} /> : value}</p>
    {hint && <p className="text-sm text-gray-700">{hint}</p>}
  </div>
);
