/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * "Tôi là ai" — người mới vào chọn mình thuộc nhóm nào để được gợi ý bài nên học trước (không cần tài khoản).
 */

import React from 'react';
import { Lesson, LearnerProgress } from '../../types';
import { GROUPS_META } from '../../data/groups';
import { PERSONAS, Persona } from '../../shared/persona';
import { navigate, PATHS } from '../../shared/navigation';
import { Compass, PlayCircle, RefreshCw, Footprints } from 'lucide-react';

interface WhoAmIProps {
  persona: Persona | null;
  onChoose: (persona: Persona | null) => void;
  lessons: Lesson[];
  progress: LearnerProgress[];
  onOpenLesson: (lessonNo: number) => void;
}

/** Tối đa 3 bài chưa hoàn thành, theo thứ tự nhóm ưu tiên của persona. */
function suggestedLessons(persona: Persona, lessons: Lesson[], progress: LearnerProgress[]): Lesson[] {
  const done = new Set(progress.filter((p) => p.done === 1).map((p) => p.lesson));
  const visible = lessons.filter((l) => l.hidden !== 1 && !l.deleted_at && !done.has(l.lesson));
  return persona.groups.flatMap((g) => visible.filter((l) => l.group_no === g).sort((a, b) => a.lesson - b.lesson)).slice(0, 3);
}

export const WhoAmI: React.FC<WhoAmIProps> = ({ persona, onChoose, lessons, progress, onOpenLesson }) => {
  if (!persona) {
    return (
      <section aria-labelledby="who-am-i-title" className="bg-white rounded-3xl border-2 border-emerald-700 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <Compass className="w-8 h-8 text-emerald-800 shrink-0" aria-hidden="true" />
          <div>
            <h2 id="who-am-i-title" className="text-xl sm:text-2xl font-black text-gray-900">Bác/anh/chị là ai?</h2>
            <p className="text-gray-700 text-base">Chọn một ô để được gợi ý bài nên học trước. Không cần đăng nhập.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PERSONAS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChoose(p)}
              className="text-left min-h-[64px] p-4 rounded-2xl border-2 border-gray-300 hover:border-emerald-700 hover:bg-emerald-50 focus:outline-none focus:ring-4 focus:ring-amber-400"
            >
              <span className="block text-lg font-bold text-gray-900">{p.label}</span>
              <span className="block text-sm text-gray-700">{p.hint}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const picks = suggestedLessons(persona, lessons, progress);
  const groupNames = persona.groups.slice(0, 3).map((g) => GROUPS_META.find((m) => m.id === g)?.name.replace(/^Nhóm \d+: /, '') ?? '');

  return (
    <section aria-labelledby="who-am-i-title" className="bg-emerald-50 rounded-3xl border-2 border-emerald-700 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="who-am-i-title" className="text-xl font-black text-gray-900">Gợi ý cho: {persona.label.replace(/^Tôi /, 'người ')}</h2>
          <p className="text-gray-800 text-base">Nên học theo thứ tự: {groupNames.join(' → ')}.</p>
        </div>
        <button
          type="button"
          onClick={() => onChoose(null)}
          className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border-2 border-emerald-800 text-emerald-900 font-bold bg-white hover:bg-emerald-100"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" /> Chọn lại
        </button>
      </div>

      {persona.suggestEasyMode && (
        <button
          type="button"
          onClick={() => navigate(PATHS.easy)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-gray-950 text-lg font-black focus:outline-none focus:ring-4 focus:ring-emerald-700"
        >
          <Footprints className="w-6 h-6" aria-hidden="true" /> Học theo từng bước (Chế độ dễ dùng)
        </button>
      )}

      {picks.length > 0 ? (
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {picks.map((lesson, i) => (
            <li key={lesson.lesson}>
              <button
                type="button"
                onClick={() => onOpenLesson(lesson.lesson)}
                className="w-full h-full text-left p-4 rounded-2xl bg-white border-2 border-gray-300 hover:border-emerald-700 focus:outline-none focus:ring-4 focus:ring-amber-400 flex gap-3"
              >
                <PlayCircle className="w-7 h-7 text-emerald-800 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-bold text-emerald-900">Bài gợi ý {i + 1}</span>
                  <span className="block text-base font-bold text-gray-900">{lesson.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-base text-gray-800">Bác đã học hết các bài gợi ý. Hãy chọn thêm bài ở danh sách bên dưới nhé.</p>
      )}
    </section>
  );
};
