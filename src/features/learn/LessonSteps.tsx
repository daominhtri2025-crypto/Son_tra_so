/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Toàn bộ nội dung một bài học trên một trang cuộn: âm thanh (nếu đã tải lên), mục tiêu, chuẩn bị, lưu ý an toàn,
 * các bước đánh số (kèm ảnh thật nếu có), phần thực hành. Dùng chung cho trang học thường và chế độ "Học từng bước".
 * Ảnh thật chụp trên Android; người dùng iPhone thấy thêm ghi chú khác biệt. Mức và loại máy được nhớ trên máy.
 */

import React, { useState } from 'react';
import { Lesson, LessonLevel } from '../../types';
import { readJson, writeJson } from '../../shared/storage';
import { AudioPlayer } from '../../shared/media/AudioPlayer';
import { levelsOf, outlineFor } from './lessonOutline';
import { StepPhoto } from './StepPhoto';
import { AlertTriangle, Apple, Hand, Smartphone, Target } from 'lucide-react';
import { ChecklistProgress, CheckToggle, useChecklist } from '../../shared/ui/checklist';

type Platform = 'android' | 'ios';

const LEVEL_KEY = 'st.lessonLevel';
const PLATFORM_KEY = 'st.platform';

function guessPlatform(): Platform {
  return readJson<Platform | null>(PLATFORM_KEY, null) ?? (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'android');
}

export const LEVEL_LABEL: Record<LessonLevel, string> = { easy: 'Bản dễ', full: 'Bản đầy đủ' };

const toggle = 'min-h-[44px] px-4 rounded-xl font-bold border-2 inline-flex items-center gap-1 focus:outline-none focus:ring-4 focus:ring-amber-400';

export const LessonContent: React.FC<{ lesson: Lesson; large?: boolean; fixedLevel?: LessonLevel }> = ({ lesson, large = false, fixedLevel }) => {
  const levels = levelsOf(lesson);
  const [chosen, setChosen] = useState<LessonLevel>(() => readJson<LessonLevel>(LEVEL_KEY, 'full'));
  const [platform, setPlatform] = useState<Platform>(guessPlatform);
  const wanted = fixedLevel ?? chosen;
  const level = levels.includes(wanted) ? wanted : (levels[0] ?? wanted);
  const outline = outlineFor(lesson, level);
  const showLevels = !fixedLevel && levels.length > 1;
  const hasIosNotes = outline.steps.some((s) => s.ios_note);
  const check = useChecklist(outline.steps.length, `${lesson.lesson}-${level}`);
  const body = large ? 'text-xl' : 'text-base sm:text-lg';
  const heading = `${large ? 'text-2xl' : 'text-xl'} font-black text-gray-900 flex items-center gap-2`;

  const chooseLevel = (l: LessonLevel) => {
    setChosen(l);
    writeJson(LEVEL_KEY, l);
  };
  const choosePlatform = (p: Platform) => {
    setPlatform(p);
    writeJson(PLATFORM_KEY, p);
  };

  return (
    <div className="space-y-5">
      {lesson.audio_url && <AudioPlayer key={lesson.audio_url} src={lesson.audio_url} large={large} />}

      {(showLevels || hasIosNotes) && (
        <div className="flex flex-wrap gap-2">
          {showLevels &&
            levels.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => chooseLevel(l)}
                className={`${toggle} ${level === l ? 'bg-ocean-800 text-white border-ocean-800' : 'bg-white text-ocean-900 border-ocean-800'}`}
              >
                {LEVEL_LABEL[l]}
              </button>
            ))}
          {hasIosNotes && (
            <span className="flex gap-2 sm:ml-auto">
              {(['android', 'ios'] as Platform[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={platform === p}
                  onClick={() => choosePlatform(p)}
                  className={`${toggle} ${platform === p ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-900 border-gray-500'}`}
                >
                  {p === 'android' ? <Smartphone className="w-4 h-4" aria-hidden="true" /> : <Apple className="w-4 h-4" aria-hidden="true" />}
                  {p === 'android' ? 'Android' : 'iPhone'}
                </button>
              ))}
            </span>
          )}
        </div>
      )}

      {outline.goal && (
        <section className="rounded-2xl border-2 border-ocean-700 bg-ocean-50 p-4 space-y-1">
          <h3 className={heading}>
            <Target className="w-6 h-6 text-ocean-800 shrink-0" aria-hidden="true" /> Mục tiêu
          </h3>
          <p className={`${body} text-gray-900`}>{outline.goal}</p>
        </section>
      )}
      {outline.intro && <p className={`${body} text-gray-900 whitespace-pre-line`}>{outline.intro}</p>}
      {outline.prepare && (
        <p className={`${body} text-gray-900`}>
          <strong>Chuẩn bị: </strong>
          {outline.prepare}
        </p>
      )}
      {outline.safety_note && (
        <section className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-4 space-y-1">
          <h3 className={heading}>
            <AlertTriangle className="w-6 h-6 text-amber-800 shrink-0" aria-hidden="true" /> Lưu ý an toàn
          </h3>
          <p className={`${body} text-gray-900`}>{outline.safety_note}</p>
        </section>
      )}

      {outline.steps.length > 1 && <ChecklistProgress count={check.count} total={check.total} label="Các bước đã làm theo" />}

      <ol className="rounded-3xl border border-gray-300 bg-white px-4 sm:px-6 divide-y divide-gray-200" aria-label="Các bước thực hiện">
        {outline.steps.map((step, i) => (
          <li
            key={`${level}-${i}`}
            aria-current={check.count > 0 && check.current === i ? 'step' : undefined}
            className={`nav-item py-6 space-y-3 -mx-4 sm:-mx-6 px-4 sm:px-6 ${check.count > 0 && check.current === i ? 'bg-ocean-50' : ''}`}
          >
            <h3 className={`${large ? 'text-2xl' : 'text-xl'} font-black text-ocean-900`}>Bước {i + 1}</h3>
            <p className={`${large ? 'text-2xl' : 'text-lg'} text-gray-900 leading-relaxed whitespace-pre-line`}>{step.text}</p>
            {platform === 'ios' && step.ios_note && (
              <p className={`${body} flex gap-2 items-start bg-sky-50 border-2 border-sky-700 rounded-xl p-3 text-gray-900`}>
                <Apple className="w-5 h-5 shrink-0 mt-1 text-sky-800" aria-hidden="true" />
                <span>
                  <strong>Trên iPhone: </strong>
                  {step.ios_note}
                </span>
              </p>
            )}
            <StepPhoto step={step} number={i + 1} lessonNo={lesson.lesson} />
            {step.audio_url && <AudioPlayer key={step.audio_url} src={step.audio_url} label={`Nghe bước ${i + 1}`} large={large} />}
            {outline.steps.length > 1 && <CheckToggle step={i + 1} checked={check.isDone(i)} onToggle={() => check.toggle(i)} />}
          </li>
        ))}
      </ol>

      {(outline.practice || lesson.next_step) && (
        <section className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 space-y-2">
          <h3 className={heading}>
            <Hand className="w-6 h-6 text-amber-800 shrink-0" aria-hidden="true" /> Bác tự làm thử
          </h3>
          {outline.practice && <p className={`${body} text-gray-900`}>{outline.practice}</p>}
          {lesson.next_step && <p className={`${body} text-gray-900`}>{lesson.next_step}</p>}
        </section>
      )}
    </div>
  );
};
