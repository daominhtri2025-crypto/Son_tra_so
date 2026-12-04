/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lộ trình học trên trang chủ: mỗi miền năng lực có bài đã đăng là một thẻ, tiến độ lấy từ tiến độ thật
 * của người học (khách: lưu trên máy). Bấm nút mở bài chưa xong đầu tiên của miền.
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
  const sections = buildSections(lessons);
  if (sections.length === 0) return null;
  const done = new Set(progress.filter((p) => p.done === 1).map((p) => p.lesson));
  return (
    <section aria-labelledby="pathway-title" className="space-y-4">
      <div>
        <h2 id="pathway-title" className="text-2xl font-black text-gray-900">
          Lộ trình học kỹ năng số từng bước
        </h2>
        <p className="text-base text-gray-700">Chọn chủ đề bác quan tâm. Mỗi bài chia thành các bước ngắn, dễ làm theo.</p>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {sections.map((s) => (
          <PathwayCard key={s.key} section={s} done={done} onOpenLesson={onOpenLesson} />
        ))}
      </ul>
    </section>
  );
};

const PathwayCard: React.FC<{ section: LessonSection; done: Set<number>; onOpenLesson: (no: number) => void }> = ({ section, done, onOpenLesson }) => {
  const total = section.lessons.length;
  const finished = section.lessons.filter((l) => done.has(l.lesson)).length;
  const next = section.lessons.find((l) => !done.has(l.lesson));
  const label = !next ? 'Ôn tập lại' : finished > 0 ? 'Tiếp tục học' : 'Bắt đầu học';
  const Icon = (section.code && ICONS[section.code]) || BookOpen;
  const safety = section.code === 'M5';
  return (
    <li className={`card-link rounded-2xl border p-5 flex flex-col gap-3 ${next ? 'bg-white border-slate-200 hover:border-ocean-400' : 'bg-ocean-50 border-ocean-300'}`}>
      <div className="flex items-center justify-between gap-3">
        <span className={`w-12 h-12 rounded-xl grid place-items-center ${safety ? 'bg-rose-50 text-rose-700' : 'bg-ocean-100 text-ocean-800'}`}>
          <Icon className="w-6 h-6" aria-hidden="true" />
        </span>
        <span className="rounded-lg bg-sand-100 text-gray-800 text-sm font-bold px-2.5 py-0.5">{total} bài học</span>
      </div>
      <h3 className="text-lg font-black text-gray-900 leading-snug">{section.title}</h3>
      {section.summary && <p className="text-base text-gray-700">{section.summary}</p>}
      <div className="mt-auto pt-3 border-t border-slate-100 space-y-1.5">
        <p className="flex justify-between gap-2 text-sm text-gray-700">
          {next ? (
            <span>Tiến độ của bác</span>
          ) : (
            <span className="font-bold text-ocean-900 flex items-center gap-1">
              <CheckCircle2 className="pop w-5 h-5" aria-hidden="true" /> Đã học xong
            </span>
          )}
          <span>
            {finished}/{total} bài
          </span>
        </p>
        <ProgressBar value={finished} max={total} label={`Tiến độ ${section.title}`} complete={!next} />
      </div>
      <button
        type="button"
        onClick={() => onOpenLesson((next ?? section.lessons[0]).lesson)}
        aria-label={`${label}: ${section.title}`}
        className={`min-h-[48px] rounded-xl font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
          next ? 'bg-ocean-800 hover:bg-ocean-900 text-white' : 'bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900'
        }`}
      >
        {label} <ArrowRight className="card-arrow inline w-5 h-5 ml-1 align-[-0.2em]" aria-hidden="true" />
      </button>
    </li>
  );
};
