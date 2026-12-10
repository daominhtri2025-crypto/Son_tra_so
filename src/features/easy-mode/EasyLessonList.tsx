/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Danh sách bài của chế độ "Học từng bước": ô tìm kiếm và nút lọc theo miền, trạng thái ở đầu trang; bài xếp theo
 * miền năng lực M0 → M7, mỗi miền thu gọn / mở rộng được; mỗi bài là một thẻ có mô tả ngắn và trạng thái.
 */

import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, CircleDashed, Home, Search, X } from 'lucide-react';
import { LearnerProgress, Lesson } from '../../types';
import { navigate, PATHS } from '../../shared/navigation';
import { readJson, writeJson } from '../../shared/storage';
import { buildSections, EMPTY_AREA_TEXT, LessonSection, matchesQuery } from '../learn/lessonCatalog';
import { Pagination } from '../../shared/ui/Pagination';

type Status = 'done' | 'reading' | 'new';

const STATUS = {
  new: { label: 'Chưa học', icon: CircleDashed, badge: 'bg-slate-100 text-slate-700' },
  reading: { label: 'Đang học', icon: BookOpen, badge: 'bg-amber-100 text-amber-900' },
  done: { label: 'Đã học', icon: CheckCircle2, badge: 'bg-green-100 text-green-900' },
} as const;

interface Filters {
  query: string;
  section: string | null;
  status: Status | null;
  page: number;
}

const NO_FILTER: Filters = { query: '', section: null, status: null, page: 1 };
const PER_PAGE = 9;
const CLOSED_KEY = 'st.easy.closedSections';
/** Giữ bộ lọc và số trang khi người học mở một bài rồi quay lại danh sách. */
let remembered: Filters = NO_FILTER;

/** Số cột theo số bài của miền, để thẻ luôn phủ hết bề ngang thay vì dồn về bên trái. */
const columns = (count: number) => (count === 1 ? '' : count === 2 || count === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3');

function shortDescription(lesson: Lesson): string {
  const text = lesson.variants?.easy?.goal || lesson.body.split(/\n/).find((line) => line.trim()) || '';
  return text.trim().replace(/^Mục tiêu:\s*/i, '');
}

/** Nút dạng viên thuốc, viền mảnh; vùng bấm giữ tối thiểu 48px cho người cao tuổi. */
const chip = (active: boolean) =>
  `inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full border text-base font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
    active ? 'bg-ocean-700 border-ocean-700 text-white shadow-sm' : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-ocean-50 hover:border-ocean-300'
  }`;

/**
 * Lọc trạng thái là lọc phụ: nút nhỏ hơn, viền mảnh, khi chọn chỉ tô nền nhạt để không tranh độ đậm với nút chuyên đề
 * đang chọn; vùng bấm vẫn tối thiểu 44px.
 */
const softChip = (active: boolean) =>
  `inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 sm:px-3.5 rounded-full border text-base whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
    active ? 'bg-ocean-50 border-ocean-400 text-ocean-900 font-bold' : 'bg-white border-slate-200 text-slate-700 font-medium hover:border-ocean-300'
  }`;

/** Hàng nút miền cuộn ngang: đưa miền đang chọn vào tầm nhìn (khi quay lại trang) mà không cuộn cả trang. */
const keepInView = (el: HTMLButtonElement | null) => {
  const row = el?.parentElement;
  if (row && (el.offsetLeft < row.scrollLeft || el.offsetLeft + el.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = el.offsetLeft - 8;
};

export const EasyLessonList: React.FC<{ lessons: Lesson[]; progress: LearnerProgress[]; learnerId: string }> = ({ lessons, progress, learnerId }) => {
  const [filters, setFilters] = useState<Filters>(remembered);
  const [closed, setClosed] = useState<string[]>(() => readJson<string[]>(CLOSED_KEY, []));

  const visible = lessons.filter((l) => l.hidden !== 1 && !l.deleted_at);
  const mine = new Map(progress.filter((p) => p.learner === learnerId).map((p) => [p.lesson, p]));
  const statusOf = (no: number): Status => (mine.get(no)?.done === 1 ? 'done' : mine.get(no)?.read === 1 ? 'reading' : 'new');
  const doneCount = visible.filter((l) => statusOf(l.lesson) === 'done').length;

  const areas = buildSections(visible);
  const section = areas.some((a) => a.key === filters.section) ? filters.section : null;
  const matched = buildSections(visible.filter((l) => matchesQuery(l, filters.query) && (!filters.status || statusOf(l.lesson) === filters.status))).filter(
    (s) => !section || s.key === section,
  );
  const found = matched.reduce((sum, s) => sum + s.lessons.length, 0);
  const filtering = Boolean(filters.query.trim() || section || filters.status);
  // Đang tìm hoặc lọc thì mọi miền có kết quả đều mở. Miền đang thu gọn chỉ chiếm một chỗ trên trang (dòng tên miền),
  // nên thu gọn tất cả sẽ thấy đủ các miền trên một trang như mục lục.
  const isOpen = (key: string) => filtering || !closed.includes(key);
  const ordered = matched.flatMap((s) => (isOpen(s.key) ? s.lessons : s.lessons.slice(0, 1)));
  const pageCount = Math.max(1, Math.ceil(ordered.length / PER_PAGE));
  const page = Math.min(filters.page, pageCount);
  const sections = buildSections(ordered.slice((page - 1) * PER_PAGE, page * PER_PAGE));
  const totalOf = (key: string) => matched.find((s) => s.key === key)?.lessons.length ?? 0;
  const emptyArea = section !== null && areas.find((a) => a.key === section)?.lessons.length === 0;

  const apply = (patch: Partial<Filters>) => {
    remembered = { ...filters, page: 1, ...patch };
    setFilters(remembered);
  };
  const remember = (next: string[]) => {
    setClosed(next);
    writeJson(CLOSED_KEY, next);
  };
  const toggle = (key: string) => remember(closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key]);
  const allClosed = areas.every((a) => closed.includes(a.key));

  const areaChips = [{ key: null, label: 'Tất cả' }, ...areas.map((a) => ({ key: a.key, label: a.code ? `${a.code} ${a.shortTitle}` : a.shortTitle }))];
  const statusChips = [{ key: null, label: 'Mọi bài' }, ...(Object.keys(STATUS) as Status[]).map((s) => ({ key: s, label: STATUS[s].label }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Chọn bài muốn học</h2>
          <p className="text-lg text-slate-600">
            Đã học {doneCount}/{visible.length} bài
          </p>
        </div>
        <button type="button" onClick={() => navigate(PATHS.home)} className={chip(false)}>
          <Home className="w-5 h-5" aria-hidden="true" /> Trang thường
        </button>
      </div>

      <section aria-label="Tìm và lọc bài" className="rounded-3xl border border-slate-200 bg-white shadow-sm p-3 space-y-2">
        <label className="relative block">
          <span className="sr-only">Tìm bài theo từ khóa</span>
          <Search className="w-5 h-5 text-slate-600 absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => apply({ query: e.target.value })}
            placeholder="Zalo, QR, 1022…"
            className="w-full min-h-[52px] pl-12 pr-4 text-lg text-slate-900 placeholder:text-slate-600 rounded-full border border-slate-200 bg-slate-100 focus:bg-white focus:border-ocean-500 focus:outline-none focus:ring-4 focus:ring-ocean-200"
          />
        </label>
        {/* Màn hình rộng: nút chuyên đề tự xuống dòng, không bao giờ bị cắt. Màn hình hẹp: một hàng vuốt ngang, ẩn thanh
            cuộn thô; mép phải mờ dần báo còn nút phía sau, khoảng đệm cuối để nút cuối không dính mép. */}
        <div className="relative">
          <div
            role="group"
            aria-label="Lọc theo chuyên đề"
            className="flex gap-2 overflow-x-auto sm:overflow-visible sm:flex-wrap p-1 -mx-1 pr-10 sm:pr-1 scroll-smooth snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {areaChips.map((c) => (
              <button
                key={c.key ?? 'all'}
                ref={section === c.key ? keepInView : undefined}
                type="button"
                aria-pressed={section === c.key}
                onClick={() => apply({ section: c.key })}
                className={`shrink-0 snap-start ${chip(section === c.key)}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <span className="sm:hidden pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent" aria-hidden="true" />
        </div>
        <p className="sm:hidden text-sm text-slate-600" aria-hidden="true">
          Vuốt ngang xem thêm chuyên đề
        </p>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span id="status-filter-label" className="text-base text-slate-600 mr-1">
            Trạng thái:
          </span>
          <div role="group" aria-labelledby="status-filter-label" className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {statusChips.map((c) => (
              <button key={c.key ?? 'all'} type="button" aria-pressed={filters.status === c.key} onClick={() => apply({ status: c.key })} className={softChip(filters.status === c.key)}>
                {c.label}
                {c.key && <span className="text-sm text-slate-600">({visible.filter((l) => statusOf(l.lesson) === c.key).length})</span>}
              </button>
            ))}
          </div>
          {filtering && (
            <button
              type="button"
              onClick={() => apply(NO_FILTER)}
              className="ml-auto inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-base font-semibold text-rose-800 hover:bg-rose-50 underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
            >
              <X className="w-5 h-5" aria-hidden="true" /> Xóa bộ lọc
            </button>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-base font-semibold text-slate-700">
          {filtering ? `Tìm thấy ${found} bài` : `${found} bài, xếp từ M0 đến M7`}
        </p>
        {!filtering && (
          <button type="button" onClick={() => remember(allClosed ? [] : areas.map((a) => a.key))} className={softChip(false)}>
            {allClosed ? 'Mở tất cả nhóm bài' : 'Thu gọn tất cả nhóm bài'}
          </button>
        )}
      </div>

      {found === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 text-lg text-slate-800">
          {emptyArea ? EMPTY_AREA_TEXT : 'Không có bài phù hợp. Bác thử từ khác hoặc bấm "Xóa bộ lọc".'}
        </p>
      )}

      {sections.map((s) => (
        <AreaSection key={s.key} section={s} total={totalOf(s.key)} open={isOpen(s.key)} onToggle={filtering ? undefined : () => toggle(s.key)}>
          <ul className={`grid grid-cols-1 gap-3 sm:gap-4 ${columns(s.lessons.length)}`}>
            {s.lessons.map((l) => (
              <LessonCard key={l.lesson} lesson={l} status={statusOf(l.lesson)} />
            ))}
          </ul>
        </AreaSection>
      ))}
      <Pagination page={page} pageCount={pageCount} onPage={(next) => apply({ page: next })} label="danh sách bài học từng bước" />
    </div>
  );
};

const AreaSection: React.FC<{ section: LessonSection; total: number; open: boolean; onToggle?: () => void; children: React.ReactNode }> = ({
  section,
  total,
  open,
  onToggle,
  children,
}) => (
  <section aria-labelledby={`sec-${section.key}`} className="border-t border-slate-200 pt-2 space-y-2">
    <h3 id={`sec-${section.key}`}>
      <button
        type="button"
        aria-expanded={open}
        disabled={!onToggle}
        onClick={onToggle}
        className="w-full min-h-[56px] text-left rounded-2xl px-2 py-2 flex items-center gap-3 transition-colors enabled:hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
      >
        {section.code && <span className="px-3 py-1 rounded-xl bg-ocean-100 text-ocean-900 text-lg font-black">{section.code}</span>}
        <span className="flex-1 min-w-0">
          <span className="block text-lg sm:text-xl font-bold text-slate-900 leading-snug">{section.title}</span>
          {section.summary && <span className="hidden sm:block text-base text-slate-600">{section.summary}</span>}
          <span className="block sm:hidden text-base text-slate-600">{total} bài</span>
        </span>
        <span className="hidden sm:inline text-base text-slate-600 shrink-0 whitespace-nowrap">{total} bài</span>
        {onToggle && (
          <span className="w-10 h-10 shrink-0 grid place-items-center rounded-full border border-slate-200 bg-white text-slate-700" aria-hidden="true">
            <ChevronDown className={`w-5 h-5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </span>
        )}
      </button>
    </h3>
    {open && children}
  </section>
);

const LessonCard: React.FC<{ lesson: Lesson; status: Status }> = ({ lesson, status }) => {
  const { label, badge, icon: Icon } = STATUS[status];
  return (
    <li>
      <button
        type="button"
        onClick={() => navigate(`${PATHS.easy}/bai/${lesson.lesson}`)}
        className="card-link group w-full h-full text-left p-5 rounded-2xl bg-white border border-slate-200 shadow-sm transition hover:shadow-md hover:border-ocean-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 flex flex-col gap-2"
      >
        <span className={`self-start inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-sm font-semibold ${badge}`}>
          <Icon className="w-4 h-4" aria-hidden="true" /> {label}
        </span>
        <span className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">{lesson.title}</span>
        <span className="text-base text-slate-700 line-clamp-2">{shortDescription(lesson)}</span>
        <span className="mt-auto w-full pt-3 flex justify-end">
          <span
            className={`inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full text-lg font-bold transition-colors ${
              status === 'done' ? 'bg-ocean-50 text-ocean-900 group-hover:bg-ocean-100' : 'bg-ocean-700 text-white group-hover:bg-ocean-800'
            }`}
          >
            {status === 'done' ? 'Học lại' : status === 'reading' ? 'Học tiếp' : 'Vào học'}
            <ArrowRight className="card-arrow w-5 h-5" aria-hidden="true" />
          </span>
        </span>
      </button>
    </li>
  );
};
