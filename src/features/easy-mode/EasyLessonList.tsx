/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Danh sách bài của chế độ "Học từng bước": ô tìm kiếm và nút lọc theo miền, trạng thái ở đầu trang; bài xếp theo
 * miền năng lực M0 → M7, mỗi miền thu gọn / mở rộng được; mỗi bài là một thẻ có mô tả ngắn và trạng thái.
 */

import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, CircleDashed, Home, Search } from 'lucide-react';
import { LearnerProgress, Lesson } from '../../types';
import { navigate, PATHS } from '../../shared/navigation';
import { readJson, writeJson } from '../../shared/storage';
import { buildSections, LessonSection, matchesQuery } from '../learn/lessonCatalog';

type Status = 'done' | 'reading' | 'new';

const STATUS = {
  new: { label: 'Chưa học', icon: CircleDashed, badge: 'bg-gray-100 text-gray-800 border-gray-500', card: 'border-ocean-200 bg-white' },
  reading: { label: 'Đang học', icon: BookOpen, badge: 'bg-amber-100 text-amber-950 border-amber-600', card: 'border-amber-500 bg-white' },
  done: { label: 'Đã học', icon: CheckCircle2, badge: 'bg-green-100 text-green-900 border-green-700', card: 'border-green-700 bg-green-50' },
} as const;

interface Filters {
  query: string;
  section: string | null;
  status: Status | null;
}

const NO_FILTER: Filters = { query: '', section: null, status: null };
const CLOSED_KEY = 'st.easy.closedSections';
/** Giữ bộ lọc khi người học mở một bài rồi quay lại danh sách. */
let remembered: Filters = NO_FILTER;

/** Số cột theo số bài của miền, để thẻ luôn phủ hết bề ngang thay vì dồn về bên trái. */
const columns = (count: number) => (count === 1 ? '' : count === 2 || count === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3');

function shortDescription(lesson: Lesson): string {
  const text = lesson.variants?.easy?.goal || lesson.body.split(/\n/).find((line) => line.trim()) || '';
  return text.trim().replace(/^Mục tiêu:\s*/i, '');
}

const chip = (active: boolean) =>
  `min-h-[48px] px-2 sm:px-4 rounded-xl border-2 text-base leading-snug font-bold focus:outline-none focus:ring-4 focus:ring-amber-400 ${
    active ? 'bg-ocean-800 text-white border-ocean-800' : 'bg-white text-ocean-900 border-ocean-800 hover:bg-ocean-50'
  }`;

export const EasyLessonList: React.FC<{ lessons: Lesson[]; progress: LearnerProgress[]; learnerId: string }> = ({ lessons, progress, learnerId }) => {
  const [filters, setFilters] = useState<Filters>(remembered);
  const [closed, setClosed] = useState<string[]>(() => readJson<string[]>(CLOSED_KEY, []));

  const visible = lessons.filter((l) => l.hidden !== 1 && !l.deleted_at);
  const mine = new Map(progress.filter((p) => p.learner === learnerId).map((p) => [p.lesson, p]));
  const statusOf = (no: number): Status => (mine.get(no)?.done === 1 ? 'done' : mine.get(no)?.read === 1 ? 'reading' : 'new');
  const doneCount = visible.filter((l) => statusOf(l.lesson) === 'done').length;

  const areas = buildSections(visible);
  const section = areas.some((a) => a.key === filters.section) ? filters.section : null;
  const sections = buildSections(visible.filter((l) => matchesQuery(l, filters.query) && (!filters.status || statusOf(l.lesson) === filters.status))).filter(
    (s) => !section || s.key === section,
  );
  const found = sections.reduce((n, s) => n + s.lessons.length, 0);
  const filtering = Boolean(filters.query.trim() || section || filters.status);

  const apply = (patch: Partial<Filters>) => {
    remembered = { ...filters, ...patch };
    setFilters(remembered);
  };
  const remember = (next: string[]) => {
    setClosed(next);
    writeJson(CLOSED_KEY, next);
  };
  const toggle = (key: string) => remember(closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key]);
  const allClosed = areas.every((a) => closed.includes(a.key));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900">Chọn bài muốn học</h2>
          <p className="text-lg text-gray-800">
            Đã học {doneCount}/{visible.length} bài
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(PATHS.home)}
          className="min-h-[56px] px-4 rounded-2xl border-4 border-gray-800 text-gray-900 font-bold flex items-center gap-2 bg-white"
        >
          <Home className="w-6 h-6" aria-hidden="true" /> Trang thường
        </button>
      </div>

      <section aria-label="Tìm và lọc bài" className="rounded-2xl border-2 border-gray-300 bg-white p-3 sm:p-4 space-y-3">
        <label className="relative block">
          <span className="sr-only">Tìm bài theo từ khóa</span>
          <Search className="w-6 h-6 text-gray-700 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => apply({ query: e.target.value })}
            placeholder="Zalo, QR, 1022…"
            className="w-full min-h-[56px] pl-12 pr-3 text-lg rounded-xl border-2 border-gray-500 bg-white focus:outline-none focus:ring-4 focus:ring-amber-400"
          />
        </label>
        <div role="group" aria-label="Lọc theo miền" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button type="button" aria-pressed={!section} onClick={() => apply({ section: null })} className={chip(!section)}>
            Tất cả
          </button>
          {areas.map((a) => (
            <button key={a.key} type="button" aria-pressed={section === a.key} onClick={() => apply({ section: a.key })} className={chip(section === a.key)}>
              {a.code ? `${a.code} ${a.shortTitle}` : a.shortTitle}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Lọc theo trạng thái" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap border-t-2 border-gray-200 pt-3">
          <button type="button" aria-pressed={!filters.status} onClick={() => apply({ status: null })} className={chip(!filters.status)}>
            Mọi bài
          </button>
          {(Object.keys(STATUS) as Status[]).map((s) => (
            <button key={s} type="button" aria-pressed={filters.status === s} onClick={() => apply({ status: s })} className={chip(filters.status === s)}>
              {STATUS[s].label} ({visible.filter((l) => statusOf(l.lesson) === s).length})
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-lg font-bold text-gray-900">
          {filtering ? `Tìm thấy ${found} bài` : `${found} bài, xếp từ M0 đến M7`}
        </p>
        <div className="flex gap-2">
          {filtering ? (
            <button type="button" onClick={() => apply(NO_FILTER)} className={chip(false)}>
              Xóa bộ lọc
            </button>
          ) : (
            <button type="button" onClick={() => remember(allClosed ? [] : areas.map((a) => a.key))} className={chip(false)}>
              {allClosed ? 'Mở tất cả miền' : 'Thu gọn tất cả miền'}
            </button>
          )}
        </div>
      </div>

      {found === 0 && <p className="text-lg text-gray-900">Không có bài phù hợp. Bác thử từ khác hoặc bấm "Xóa bộ lọc".</p>}

      {sections.map((s) => (
        // Đang tìm hoặc lọc thì mọi miền có kết quả đều mở.
        <AreaSection key={s.key} section={s} open={filtering || !closed.includes(s.key)} onToggle={filtering ? undefined : () => toggle(s.key)}>
          <ul className={`grid grid-cols-1 gap-3 ${columns(s.lessons.length)}`}>
            {s.lessons.map((l) => (
              <LessonCard key={l.lesson} lesson={l} status={statusOf(l.lesson)} />
            ))}
          </ul>
        </AreaSection>
      ))}
    </div>
  );
};

const AreaSection: React.FC<{ section: LessonSection; open: boolean; onToggle?: () => void; children: React.ReactNode }> = ({
  section,
  open,
  onToggle,
  children,
}) => (
  <section aria-labelledby={`sec-${section.key}`} className="space-y-3">
    <h3 id={`sec-${section.key}`}>
      <button
        type="button"
        aria-expanded={open}
        disabled={!onToggle}
        onClick={onToggle}
        className="w-full text-left rounded-2xl bg-ocean-800 text-white px-4 py-3 flex items-center gap-3 focus:outline-none focus:ring-4 focus:ring-amber-400"
      >
        {section.code && <span className="px-2 rounded-lg bg-amber-400 text-ocean-950 text-xl font-black">{section.code}</span>}
        <span className="flex-1 min-w-0">
          <span className="block text-lg sm:text-xl font-black leading-snug">{section.title}</span>
          {section.summary && <span className="hidden sm:block text-base text-ocean-50">{section.summary}</span>}
          <span className="block sm:hidden text-base text-ocean-50">{section.lessons.length} bài</span>
        </span>
        <span className="hidden sm:inline text-base font-bold shrink-0 whitespace-nowrap">{section.lessons.length} bài</span>
        {onToggle && <ChevronDown className={`w-6 h-6 shrink-0 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />}
      </button>
    </h3>
    {open && children}
  </section>
);

const LessonCard: React.FC<{ lesson: Lesson; status: Status }> = ({ lesson, status }) => {
  const { label, badge, card, icon: Icon } = STATUS[status];
  return (
    <li>
      <button
        type="button"
        onClick={() => navigate(`${PATHS.easy}/bai/${lesson.lesson}`)}
        className={`w-full h-full text-left p-4 rounded-2xl border-4 hover:border-ocean-700 focus:outline-none focus:ring-4 focus:ring-amber-400 flex flex-col gap-2 ${card}`}
      >
        <span className={`self-start inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border-2 text-base font-bold ${badge}`}>
          <Icon className="w-5 h-5" aria-hidden="true" /> {label}
        </span>
        <span className="text-xl font-bold text-gray-900">{lesson.title}</span>
        <span className="text-base text-gray-800 line-clamp-2">{shortDescription(lesson)}</span>
        <span className="mt-auto pt-1 text-lg font-bold text-ocean-800 inline-flex items-center gap-2">
          {status === 'done' ? 'Học lại' : 'Vào học'} <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
};
