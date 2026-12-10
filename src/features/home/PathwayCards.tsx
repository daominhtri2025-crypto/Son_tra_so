/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Tiến độ và lộ trình học trên trang chủ. Phần đầu: "Đã học X/N bài", phần trăm và MỘT nút vào học ngay
 * (bài đang dở gần nhất, hoặc bài đầu tiên của lộ trình). Bên dưới: thẻ chuyên đề M0–M7 theo thứ tự lộ trình, mỗi thẻ
 * có mô tả một dòng, X/Y bài và trạng thái Chưa học / Đang học / Hoàn thành; thẻ chứa bài đang dở được làm nổi bật.
 * Tiến độ lấy từ tiến độ thật của người học (khách: chỉ trong phiên trình duyệt hiện tại).
 */

import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, CircleDashed, FileText, Landmark, LucideIcon, MessageCircle, Newspaper, PlayCircle, QrCode, RotateCcw, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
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

type AreaStatus = 'new' | 'reading' | 'done';

const AREA_STATUS: Record<AreaStatus, { label: string; icon: LucideIcon; badge: string }> = {
  new: { label: 'Chưa học', icon: CircleDashed, badge: 'bg-slate-100 text-slate-800' },
  reading: { label: 'Đang học', icon: BookOpen, badge: 'bg-amber-100 text-amber-900' },
  done: { label: 'Hoàn thành', icon: CheckCircle2, badge: 'bg-green-100 text-green-900' },
};

interface Props {
  lessons: Lesson[];
  progress: LearnerProgress[];
  onOpenLesson: (lessonNo: number) => void;
}

/** Nút chính của khối: một chạm vào đúng bài nên học bây giờ. */
interface NextStep {
  lesson: Lesson;
  label: string;
  hint: string;
  icon: LucideIcon;
}

function nextStep(ordered: Lesson[], byLesson: Map<number, LearnerProgress>): NextStep | null {
  if (ordered.length === 0) return null;
  const isDone = (l: Lesson) => byLesson.get(l.lesson)?.done === 1;
  // Bài đang dở: đã mở (read=1) nhưng chưa xong; nếu nhiều bài, lấy bài mở gần nhất.
  const unfinished = ordered
    .filter((l) => byLesson.get(l.lesson)?.read === 1 && !isDone(l))
    .sort((a, b) => (byLesson.get(b.lesson)?.updated ?? '').localeCompare(byLesson.get(a.lesson)?.updated ?? ''));
  if (unfinished.length > 0) return { lesson: unfinished[0], label: 'Học tiếp bài đang dở', hint: unfinished[0].title, icon: PlayCircle };
  const started = ordered.some((l) => byLesson.has(l.lesson));
  const firstNotDone = ordered.find((l) => !isDone(l));
  if (!started || !firstNotDone) {
    return firstNotDone
      ? { lesson: firstNotDone, label: 'Bắt đầu bài đầu tiên', hint: firstNotDone.title, icon: PlayCircle }
      : { lesson: ordered[0], label: 'Ôn tập lại từ đầu', hint: 'Bác đã học xong tất cả các bài', icon: RotateCcw };
  }
  return { lesson: firstNotDone, label: 'Học bài tiếp theo', hint: firstNotDone.title, icon: PlayCircle };
}

export const PathwayCards: React.FC<Props> = ({ lessons, progress, onOpenLesson }) => {
  if (lessons.length === 0) return null;
  const sections = buildSections(lessons);
  const ordered = sections.flatMap((s) => s.lessons);
  const byLesson = new Map(progress.map((p) => [p.lesson, p]));
  const done = new Set(progress.filter((p) => p.done === 1).map((p) => p.lesson));
  const finished = lessons.filter((l) => done.has(l.lesson)).length;
  const percent = Math.round((finished / lessons.length) * 100);
  const step = nextStep(ordered, byLesson);
  const resumeKey = step && step.label === 'Học tiếp bài đang dở' ? sections.find((s) => s.lessons.includes(step.lesson))?.key : undefined;

  return (
    <section aria-labelledby="pathway-title" className="space-y-4">
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h2 id="pathway-title" className="text-2xl font-black text-gray-900">
              Tiến độ và lộ trình học
            </h2>
            <p className="text-lg text-gray-900 mt-1">
              Đã học <strong className="text-2xl font-black">{finished}</strong>/{lessons.length} bài
              <span className="ml-2 inline-block px-2.5 py-0.5 rounded-full bg-ocean-50 text-ocean-900 text-base font-bold align-middle">{percent}%</span>
            </p>
          </div>
          {step && (
            <button
              type="button"
              onClick={() => onOpenLesson(step.lesson.lesson)}
              className="w-full sm:w-auto sm:max-w-[24rem] shrink-0 min-h-[60px] px-5 py-3 rounded-2xl bg-ocean-700 hover:bg-ocean-800 text-white text-left flex items-center gap-3 shadow-sm transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
            >
              <step.icon className="w-8 h-8 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-black leading-snug">{step.label}</span>
                <span className="block text-base text-ocean-50 leading-snug line-clamp-2 sm:truncate">{step.hint}</span>
              </span>
              <ArrowRight className="w-6 h-6 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
        <ProgressBar value={finished} max={lessons.length} label={`Đã học ${finished}/${lessons.length} bài`} complete={finished === lessons.length} />
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {sections.map((s) => (
          <AreaCard key={s.key} section={s} byLesson={byLesson} highlight={s.key === resumeKey} onOpenLesson={onOpenLesson} />
        ))}
      </ul>
    </section>
  );
};

const AreaCard: React.FC<{ section: LessonSection; byLesson: Map<number, LearnerProgress>; highlight: boolean; onOpenLesson: (no: number) => void }> = ({
  section,
  byLesson,
  highlight,
  onOpenLesson,
}) => {
  const total = section.lessons.length;
  const finished = section.lessons.filter((l) => byLesson.get(l.lesson)?.done === 1).length;
  const touched = section.lessons.some((l) => byLesson.has(l.lesson));
  const status: AreaStatus = total > 0 && finished === total ? 'done' : touched ? 'reading' : 'new';
  const unfinished = section.lessons.filter((l) => byLesson.get(l.lesson)?.done !== 1);
  // Mở bài đang dở của nhóm nếu có, không thì bài chưa xong đầu tiên, nhóm đã xong thì ôn lại bài đầu.
  const target = unfinished.find((l) => byLesson.get(l.lesson)?.read === 1) ?? unfinished[0] ?? section.lessons[0];
  const Icon = (section.code && ICONS[section.code]) || BookOpen;
  const { label, icon: StatusIcon, badge } = AREA_STATUS[status];
  const action = status === 'done' ? 'Ôn tập lại' : status === 'reading' ? 'Học tiếp' : 'Bắt đầu học';

  if (!target) return null;

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpenLesson(target.lesson)}
        aria-label={`${action}: ${section.code ? `${section.code} ` : ''}${section.title}. ${label}, đã học ${finished}/${total} bài${highlight ? '. Có bài đang dở' : ''}`}
        className={`card-link w-full h-full text-left rounded-2xl border p-4 flex flex-col gap-2 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
          highlight
            ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300'
            : status === 'done'
              ? 'bg-ocean-50 border-ocean-300 hover:border-ocean-500'
              : 'bg-white border-slate-200 hover:border-ocean-400'
        }`}
      >
        <span className="flex items-start gap-3">
          <span className={`w-11 h-11 shrink-0 rounded-xl grid place-items-center ${section.code === 'M5' ? 'bg-rose-50 text-rose-700' : 'bg-ocean-100 text-ocean-800'}`}>
            <Icon className="w-6 h-6" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-ocean-800">{section.code ?? 'Nhóm bài'}</span>
            <span className="block text-base sm:text-lg font-black text-gray-900 leading-snug">{section.title}</span>
          </span>
        </span>
        {section.summary && <span className="block text-base text-gray-700 leading-snug line-clamp-2">{section.summary}</span>}
        <span className="mt-auto pt-1 block space-y-2">
          <span className="flex items-center gap-3">
            <span className="flex-1 block h-2.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
              <span className={`block h-full rounded-full ${status === 'done' ? 'bg-green-700' : 'bg-ocean-700'}`} style={{ width: `${total > 0 ? (finished / total) * 100 : 0}%` }} />
            </span>
            <span className="shrink-0 text-base font-bold text-gray-900">
              {finished}/{total} bài
            </span>
          </span>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-bold ${badge}`}>
              <StatusIcon className="w-4 h-4" aria-hidden="true" /> {label}
            </span>
            <span className="flex items-center gap-1 text-base font-bold text-ocean-900">
              {highlight ? 'Bài đang dở' : action}
              <ArrowRight className="card-arrow w-5 h-5" aria-hidden="true" />
            </span>
          </span>
        </span>
      </button>
    </li>
  );
};
