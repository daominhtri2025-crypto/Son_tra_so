/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Tiến độ và lộ trình học trên trang chủ: đủ 8 miền năng lực M0–M7, tiến độ lấy từ tiến độ thật của người học
 * (khách: lưu trên máy). Bấm một ô mở bài chưa xong đầu tiên của miền; miền chưa có bài được ghi rõ.
 */

import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileText, Landmark, LucideIcon, MessageCircle, Newspaper, QrCode, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { LearnerProgress, Lesson } from '../../types';
import { buildSections, LessonSection } from '../learn/lessonCatalog';
import { ProgressBar } from '../../shared/ui/ProgressBar';

const ICONS: Record<string, LucideIcon> = {
  M0: Smartphone,
  M1: Newspaper,
  M2: MessageCircle,
  M3: Landmark,
  M4: QrCode,
  M5: ShieldCheck,
  M6: FileText,
  M7: Sparkles,
};

interface Props {
  lessons: Lesson[];
  progress: LearnerProgress[];
  onOpenLesson: (lessonNo: number) => void;
}

export const PathwayCards: React.FC<Props> = ({ lessons, progress, onOpenLesson }) => {
  if (lessons.length === 0) return null;
  const sections = buildSections(lessons, { keepEmptyAreas: true });
  const done = new Set(progress.filter((p) => p.done === 1).map((p) => p.lesson));
  const finished = lessons.filter((l) => done.has(l.lesson)).length;
  return (
    <section aria-labelledby="pathway-title" className="space-y-4">
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-2">
        <h2 id="pathway-title" className="text-2xl font-black text-gray-900">
          Tiến độ và lộ trình học
        </h2>
        <p className="text-lg text-gray-900">
          Bác đã hoàn thành <strong>{finished}</strong>/{lessons.length} bài. Chọn một miền bên dưới để học tiếp.
        </p>
        <ProgressBar value={finished} max={lessons.length} label="Tiến độ tất cả bài học" complete={finished === lessons.length} />
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {sections.map((s) => (
          <AreaTile key={s.key} section={s} done={done} onOpenLesson={onOpenLesson} />
        ))}
      </ul>
    </section>
  );
};

const AreaTile: React.FC<{ section: LessonSection; done: Set<number>; onOpenLesson: (no: number) => void }> = ({ section, done, onOpenLesson }) => {
  const total = section.lessons.length;
  const finished = section.lessons.filter((l) => done.has(l.lesson)).length;
  const next = section.lessons.find((l) => !done.has(l.lesson));
  const label = !next ? 'Ôn tập lại' : finished > 0 ? 'Tiếp tục học' : 'Bắt đầu học';
  const Icon = (section.code && ICONS[section.code]) || BookOpen;
  const safety = section.code === 'M5';

  const head = (
    <span className="flex flex-col sm:flex-row items-start gap-2 sm:gap-3">
      <span className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center ${safety ? 'bg-rose-50 text-rose-700' : 'bg-ocean-100 text-ocean-800'}`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-gray-700">{section.code ? `${section.code} · ` : ''}{total} bài</span>
        {/* Điện thoại hiện tên ngắn để 2 ô nằm cạnh nhau, trang chủ đỡ phải cuộn. */}
        <span className="block sm:hidden text-base font-black text-gray-900 leading-snug">{section.shortTitle}</span>
        <span className="hidden sm:block text-base font-black text-gray-900 leading-snug">{section.title}</span>
      </span>
    </span>
  );

  if (total === 0) {
    return (
      <li className="rounded-2xl border border-dashed border-slate-400 bg-white p-4 flex flex-col gap-3">
        {head}
        <p className="mt-auto text-base text-gray-800">Chưa có bài, đang chờ biên soạn.</p>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpenLesson((next ?? section.lessons[0]).lesson)}
        aria-label={`${label}: ${section.title}, ${finished}/${total} bài`}
        className={`card-link w-full h-full text-left rounded-2xl border p-4 flex flex-col gap-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
          next ? 'bg-white border-slate-200 hover:border-ocean-400' : 'bg-ocean-50 border-ocean-300'
        }`}
      >
        {head}
        <span className="mt-auto block w-full space-y-2">
          <span className="block h-2.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
            <span className="block h-full rounded-full bg-ocean-700" style={{ width: `${(finished / total) * 100}%` }} />
          </span>
          <span className="flex flex-wrap items-center justify-between gap-x-2 text-base font-bold text-ocean-900">
            <span className="flex items-center gap-1">
              {!next && <CheckCircle2 className="pop w-5 h-5" aria-hidden="true" />}
              {label}
              <ArrowRight className="card-arrow w-5 h-5" aria-hidden="true" />
            </span>
            <span className="text-gray-800">{finished}/{total}</span>
          </span>
        </span>
      </button>
    </li>
  );
};
