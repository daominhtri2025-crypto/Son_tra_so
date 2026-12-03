/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Danh sách bài của chế độ "Học từng bước": phân nhóm theo miền năng lực, mỗi bài là một thẻ trong lưới,
 * có mô tả ngắn và trạng thái Đã học / Đang học / Chưa học.
 */

import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, CircleDashed, Home } from 'lucide-react';
import { LearnerProgress, Lesson } from '../../types';
import { AREAS, findArea } from '../../data/areas';
import { GROUPS_META } from '../../data/groups';
import { Persona } from '../../shared/persona';
import { navigate, PATHS } from '../../shared/navigation';

interface Section {
  key: string;
  code: string | null;
  title: string;
  summary: string;
  lessons: Lesson[];
}

/** Bài chưa gán miền (CSDL chưa nạp Đợt 1) được xếp theo nhóm nhiệm vụ cũ. */
function buildSections(lessons: Lesson[], persona: Persona | null): Section[] {
  const sorted = [...lessons].sort((a, b) => a.lesson - b.lesson);
  const byArea: Section[] = AREAS.map((a) => ({
    key: a.code,
    code: a.code,
    title: a.name,
    summary: a.summary,
    lessons: sorted.filter((l) => l.area_code === a.code),
  }));
  const byGroup: Section[] = GROUPS_META.map((g) => ({
    key: `g${g.id}`,
    code: null,
    title: g.name.replace(/^Nhóm \d+: /, ''),
    summary: '',
    lessons: sorted.filter((l) => !findArea(l.area_code) && l.group_no === g.id),
  }));
  const sections = [...byArea, ...byGroup].filter((s) => s.lessons.length > 0);
  if (!persona) return sections;
  // Người đã chọn "Tôi là ai?" thấy trước miền có bài thuộc nhóm ưu tiên của mình (sắp xếp ổn định).
  const rank = (s: Section) => Math.min(...s.lessons.map((l) => persona.groups.indexOf(l.group_no)).filter((i) => i >= 0), 99);
  return sections.sort((a, b) => rank(a) - rank(b));
}

function shortDescription(lesson: Lesson): string {
  const text = lesson.variants?.easy?.goal || lesson.body.split(/\n/).find((line) => line.trim()) || '';
  return text.trim().replace(/^Mục tiêu:\s*/i, '');
}

const STATUS = {
  done: { label: 'Đã học', icon: CheckCircle2, badge: 'bg-green-100 text-green-900 border-green-700', card: 'border-green-700 bg-green-50' },
  reading: { label: 'Đang học', icon: BookOpen, badge: 'bg-amber-100 text-amber-950 border-amber-600', card: 'border-amber-500 bg-white' },
  new: { label: 'Chưa học', icon: CircleDashed, badge: 'bg-gray-100 text-gray-800 border-gray-500', card: 'border-ocean-200 bg-white' },
} as const;

export const EasyLessonList: React.FC<{ lessons: Lesson[]; progress: LearnerProgress[]; learnerId: string; persona: Persona | null }> = ({
  lessons,
  progress,
  learnerId,
  persona,
}) => {
  const visible = lessons.filter((l) => l.hidden !== 1 && !l.deleted_at);
  const mine = new Map(progress.filter((p) => p.learner === learnerId).map((p) => [p.lesson, p]));
  const statusOf = (no: number): keyof typeof STATUS => (mine.get(no)?.done === 1 ? 'done' : mine.get(no)?.read === 1 ? 'reading' : 'new');
  const doneCount = visible.filter((l) => statusOf(l.lesson) === 'done').length;

  return (
    <div className="space-y-6">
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

      {buildSections(visible, persona).map((section) => (
        <section key={section.key} aria-labelledby={`sec-${section.key}`} className="space-y-3">
          <header className="rounded-2xl bg-ocean-800 text-white px-5 py-3">
            <h3 id={`sec-${section.key}`} className="text-xl font-black flex flex-wrap items-center gap-3">
              {section.code && <span className="px-2 rounded-lg bg-amber-400 text-ocean-950">{section.code}</span>}
              {section.title}
            </h3>
            {section.summary && <p className="text-base text-ocean-50">{section.summary}</p>}
          </header>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {section.lessons.map((l) => {
              const status = STATUS[statusOf(l.lesson)];
              const Icon = status.icon;
              return (
                <li key={l.lesson}>
                  <button
                    type="button"
                    onClick={() => navigate(`${PATHS.easy}/bai/${l.lesson}`)}
                    className={`w-full h-full text-left p-4 rounded-2xl border-4 hover:border-ocean-700 focus:outline-none focus:ring-4 focus:ring-amber-400 flex flex-col gap-2 ${status.card}`}
                  >
                    <span className={`self-start inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border-2 text-base font-bold ${status.badge}`}>
                      <Icon className="w-5 h-5" aria-hidden="true" /> {status.label}
                    </span>
                    <span className="text-xl font-bold text-gray-900">{l.title}</span>
                    <span className="text-base text-gray-800 line-clamp-3">{shortDescription(l)}</span>
                    <span className="mt-auto pt-1 text-lg font-bold text-ocean-800 inline-flex items-center gap-2">
                      {statusOf(l.lesson) === 'done' ? 'Học lại' : 'Vào học'} <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};
