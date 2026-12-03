/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Các bước của bài học theo 2 mức trình bày (dễ / đầy đủ). Ảnh chụp trên Android; người dùng iPhone thấy
 * thêm ghi chú khác biệt. Lựa chọn mức và loại máy được nhớ trên máy.
 */

import React, { useState } from 'react';
import { LessonLevel, LessonVariant } from '../../types';
import { readJson, writeJson } from '../../shared/storage';
import { AlertTriangle, Apple, Smartphone } from 'lucide-react';

export type Platform = 'android' | 'ios';

const LEVEL_KEY = 'st.lessonLevel';
const PLATFORM_KEY = 'st.platform';

export function guessPlatform(): Platform {
  return readJson<Platform | null>(PLATFORM_KEY, null) ?? (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'android');
}

export function savePlatform(p: Platform): void {
  writeJson(PLATFORM_KEY, p);
}

export const LEVEL_LABEL: Record<LessonLevel, string> = { easy: 'Bản dễ', full: 'Bản đầy đủ' };

/** Một bước: chữ, ảnh (nếu có), ghi chú iPhone khi người dùng chọn iPhone. */
export const StepView: React.FC<{ step: LessonVariant['steps'][number]; index: number; platform: Platform; large?: boolean }> = ({
  step,
  index,
  platform,
  large = false,
}) => (
  <div className="space-y-3">
    <p className={`${large ? 'text-2xl' : 'text-base'} text-gray-900 leading-relaxed`}>
      <span className="font-black text-emerald-900">Bước {index + 1}. </span>
      {step.text}
    </p>
    {step.image_url && (
      <img src={step.image_url} alt={step.image_alt ?? ''} loading="lazy" className="w-full max-w-sm rounded-2xl border-2 border-gray-300" />
    )}
    {platform === 'ios' && step.ios_note && (
      <p className={`${large ? 'text-xl' : 'text-sm'} flex gap-2 items-start bg-sky-50 border-2 border-sky-700 rounded-xl p-3 text-gray-900`}>
        <Apple className="w-5 h-5 shrink-0 mt-0.5 text-sky-800" aria-hidden="true" />
        <span>
          <strong>Trên iPhone: </strong>
          {step.ios_note}
        </span>
      </p>
    )}
  </div>
);

export const LessonSteps: React.FC<{ variants: Partial<Record<LessonLevel, LessonVariant>> }> = ({ variants }) => {
  const levels = (['easy', 'full'] as LessonLevel[]).filter((l) => (variants[l]?.steps.length ?? 0) > 0);
  const [level, setLevel] = useState<LessonLevel>(() => {
    const saved = readJson<LessonLevel>(LEVEL_KEY, 'easy');
    return levels.includes(saved) ? saved : levels[0];
  });
  const [platform, setPlatform] = useState<Platform>(guessPlatform);
  if (levels.length === 0) return null;
  const variant = variants[levels.includes(level) ? level : levels[0]]!;

  const chooseLevel = (l: LessonLevel) => {
    setLevel(l);
    writeJson(LEVEL_KEY, l);
  };
  const choosePlatform = (p: Platform) => {
    setPlatform(p);
    savePlatform(p);
  };

  return (
    <section aria-label="Các bước thực hành" className="space-y-4 border-t-2 border-gray-200 pt-4">
      <div className="flex flex-wrap gap-2">
        {levels.length > 1 &&
          levels.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={level === l}
              onClick={() => chooseLevel(l)}
              className={`min-h-[44px] px-4 rounded-xl font-bold border-2 ${level === l ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-emerald-900 border-emerald-800'}`}
            >
              {LEVEL_LABEL[l]}
            </button>
          ))}
        <span className="flex-1" />
        {(['android', 'ios'] as Platform[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={platform === p}
            onClick={() => choosePlatform(p)}
            className={`min-h-[44px] px-3 rounded-xl font-bold border-2 flex items-center gap-1 ${platform === p ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-900 border-gray-500'}`}
          >
            {p === 'android' ? <Smartphone className="w-4 h-4" aria-hidden="true" /> : <Apple className="w-4 h-4" aria-hidden="true" />}
            {p === 'android' ? 'Android' : 'iPhone'}
          </button>
        ))}
      </div>

      {variant.goal && (
        <p className="text-base text-gray-900">
          <strong>Mục tiêu: </strong>
          {variant.goal}
        </p>
      )}
      {variant.prepare && (
        <p className="text-base text-gray-900">
          <strong>Chuẩn bị: </strong>
          {variant.prepare}
        </p>
      )}
      {variant.safety_note && (
        <p className="text-base flex gap-2 bg-amber-50 border-2 border-amber-600 rounded-xl p-3 text-gray-900">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-800" aria-hidden="true" />
          {variant.safety_note}
        </p>
      )}
      <ol className="space-y-5">
        {variant.steps.map((step, i) => (
          <li key={i}>
            <StepView step={step} index={i} platform={platform} />
          </li>
        ))}
      </ol>
      {variant.practice && (
        <p className="text-base text-gray-900">
          <strong>Tự làm thử: </strong>
          {variant.practice}
        </p>
      )}
    </section>
  );
};
