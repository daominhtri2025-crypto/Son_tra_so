/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phần tổng quan đầu trang Thống kê. Mọi con số đếm trực tiếp từ dữ liệu đã tải về trang quản trị
 * (không suy diễn tỷ lệ, không có số mẫu).
 */

import React from 'react';
import { BookOpen, CheckCircle2, UserCheck, Users } from 'lucide-react';
import { Account, LearnerProgress, Lesson } from '../../types';
import { StatCard } from '../../shared/ui/StatCard';
import { ProgressBar } from '../../shared/ui/ProgressBar';
import { lessonState, PENDING_LABEL } from '../../shared/lessonState';
import { buildSections, sectionLabel } from '../learn/lessonCatalog';

interface Props {
  lessons: Lesson[];
  progress: LearnerProgress[];
  accounts: Account[];
  learnerCount: number;
  onOpenEditorial: () => void;
}

export const AdminOverview: React.FC<Props> = ({ lessons, progress, accounts, learnerCount, onOpenEditorial }) => {
  const live = lessons.filter((l) => lessonState(l) === 'live');
  const pending = lessons.filter((l) => lessonState(l) === 'pending');
  const volunteers = accounts.filter((a) => a.role === 'volunteer');
  const finished = progress.filter((p) => p.done === 1);
  const byArea = buildSections(live).map((s) => ({
    key: s.key,
    label: sectionLabel(s),
    count: finished.filter((p) => s.lessons.some((l) => l.lesson === p.lesson)).length,
  }));
  const top = Math.max(1, ...byArea.map((a) => a.count));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard label="Học viên có hồ sơ" value={learnerCount} Icon={Users} />
        <StatCard label="Bài đang hiện cho người học" value={live.length} hint={`${pending.length} bài nháp hoặc chờ thẩm định`} Icon={BookOpen} tone="secondary" />
        <StatCard
          label="Tình nguyện viên đang hoạt động"
          value={volunteers.filter((a) => a.active === 1).length}
          hint={`Trên ${volunteers.length} tài khoản`}
          Icon={UserCheck}
        />
        <StatCard label="Lượt hoàn thành bài" value={finished.length} hint="Của học viên có tài khoản" Icon={CheckCircle2} tone="warning" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-start">
        <section aria-labelledby="by-area" className="xl:col-span-3 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <h3 id="by-area" className="text-lg font-black text-gray-900">
              Lượt hoàn thành bài theo miền năng lực
            </h3>
            <p className="text-sm text-gray-700">Độ dài thanh so với miền có nhiều lượt nhất.</p>
          </div>
          <ul className="space-y-3">
            {byArea.map((a) => (
              <li key={a.key} className="space-y-1" title={`${a.label}: ${a.count} lượt hoàn thành`}>
                <p className="flex justify-between gap-3 text-sm text-gray-900">
                  <span>{a.label}</span>
                  <strong className="shrink-0">{a.count} lượt</strong>
                </p>
                <ProgressBar value={a.count} max={top} label={a.label} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="queue" className="xl:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 id="queue" className="text-lg font-black text-gray-900">
            Bài chờ biên tập, thẩm định ({pending.length})
          </h3>
          {pending.length === 0 ? (
            <p className="text-base text-gray-700">Không có bài nào đang chờ.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.slice(0, 4).map((l) => (
                <li key={l.lesson} className="py-2">
                  <p className="font-bold text-gray-900">{l.title}</p>
                  <p className="text-sm text-gray-700">
                    Bài #{l.lesson} · {PENDING_LABEL[l.status ?? 'draft'] ?? 'Đang chờ'}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenEditorial}
            className="w-full min-h-[48px] rounded-xl bg-marine-700 hover:bg-marine-800 text-white font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
          >
            Mở màn biên tập
          </button>
        </section>
      </div>
    </div>
  );
};
