/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Chia nội dung chữ của bài chưa biên tập theo bước thành: mục tiêu, lời dẫn, các bước, lưu ý an toàn.
 * Quy ước sẵn có của bài: dòng "Mục tiêu: …", rồi các dòng "1. …", "2. …"; bài không đánh số thì mỗi đoạn là một bước.
 */

import { Lesson, LessonLevel, LessonVariant } from '../../types';

export type LessonOutline = LessonVariant & { intro?: string | null };

const GOAL = /^mục tiêu\s*:\s*/i;
const SAFETY = /^lưu ý( an toàn)?\s*:\s*/i;
const NUMBERED = /^\d{1,2}[.)]\s+/;

export function outlineFromBody(body: string): LessonOutline {
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const numbered = paragraphs.some((p) => p.split('\n').some((line) => NUMBERED.test(line.trim())));
  const goals: string[] = [];
  const safety: string[] = [];
  const intro: string[] = [];
  const steps: string[] = [];

  for (const paragraph of paragraphs) {
    const lines = numbered ? paragraph.split('\n') : [paragraph];
    for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
      const text = line.replace(NUMBERED, '');
      if (GOAL.test(text)) goals.push(text.replace(GOAL, ''));
      else if (SAFETY.test(text)) safety.push(text.replace(SAFETY, ''));
      else if (!numbered || NUMBERED.test(line)) steps.push(text);
      else if (steps.length) steps[steps.length - 1] += `\n${text}`;
      else intro.push(text);
    }
  }
  return {
    goal: goals.join(' ') || null,
    intro: intro.join('\n') || null,
    safety_note: safety.join(' ') || null,
    steps: steps.map((text) => ({ text })),
  };
}

/** Các mức trình bày đã có bước. */
export function levelsOf(lesson: Lesson): LessonLevel[] {
  return (['easy', 'full'] as LessonLevel[]).filter((l) => (lesson.variants?.[l]?.steps.length ?? 0) > 0);
}

/** Nội dung để hiển thị: mức được chọn nếu đã biên tập, nếu không thì tách từ phần chữ của bài. */
export function outlineFor(lesson: Lesson, level: LessonLevel): LessonOutline {
  const levels = levelsOf(lesson);
  if (levels.length === 0) return outlineFromBody(lesson.body);
  return lesson.variants![levels.includes(level) ? level : levels[0]]!;
}
