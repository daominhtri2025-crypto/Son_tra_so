/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Một cách xếp bài duy nhất cho trang học thường và chế độ "Học từng bước": theo miền năng lực M0 → M7,
 * trong miền đi từ cơ bản đến nâng cao; cùng một kiểu tìm kiếm (gõ có dấu hay không dấu đều được).
 */

import { fold } from '../../shared/text';
import { Lesson } from '../../types';
import { AREAS, findArea, LEARNING_ORDER } from '../../data/areas';
import { GROUPS_META } from '../../data/groups';

export interface LessonSection {
  key: string;
  /** M0 … M7; null với bài chưa gán miền. */
  code: string | null;
  title: string;
  shortTitle: string;
  summary: string;
  lessons: Lesson[];
}

const rank = (lesson: Lesson): number => {
  const i = LEARNING_ORDER.indexOf(lesson.lesson);
  return i >= 0 ? i : LEARNING_ORDER.length + lesson.lesson;
};

/** Bài chưa gán miền (CSDL chưa nạp Đợt 1) được xếp sau, theo nhóm nhiệm vụ cũ. */
export function buildSections(lessons: Lesson[], { keepEmptyAreas = false } = {}): LessonSection[] {
  const sorted = [...lessons].sort((a, b) => rank(a) - rank(b));
  const byArea: LessonSection[] = AREAS.map((a) => ({
    key: a.code,
    code: a.code,
    title: a.name,
    shortTitle: a.short,
    summary: a.summary,
    lessons: sorted.filter((l) => l.area_code === a.code),
  }));
  const unassigned: LessonSection[] = GROUPS_META.map((g) => ({
    key: `g${g.id}`,
    code: null,
    title: g.name,
    shortTitle: g.name,
    summary: '',
    lessons: sorted.filter((l) => !findArea(l.area_code) && l.group_no === g.id),
  }));
  // keepEmptyAreas: khung và bộ lọc luôn đủ M0–M7, miền chưa có bài vẫn hiện và ghi rõ.
  return [...byArea.filter((s) => keepEmptyAreas || s.lessons.length > 0), ...unassigned.filter((s) => s.lessons.length > 0)];
}

/** Danh sách phẳng theo đúng thứ tự hiển thị, dùng cho "Bài trước / Bài tiếp theo". */
export const inLearningOrder = (lessons: Lesson[]): Lesson[] => buildSections(lessons).flatMap((s) => s.lessons);

export const EMPTY_AREA_TEXT = 'Miền này chưa có bài. Khi có bài được đăng, bài sẽ hiện ở đây.';

export const sectionLabel = (s: Pick<LessonSection, 'code' | 'title'>): string => (s.code ? `${s.code} · ${s.title}` : s.title);

/** Tên miền của một bài, để ghi ở đầu bài. */
export function areaLabelOf(lesson: Lesson): string {
  const area = findArea(lesson.area_code);
  if (area) return sectionLabel({ code: area.code, title: area.name });
  return GROUPS_META.find((g) => g.id === lesson.group_no)?.name ?? 'Bài học';
}

/** Mọi từ trong ô tìm đều phải có trong tên, nội dung hoặc mục tiêu của bài. */
export function matchesQuery(lesson: Lesson, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold([lesson.title, lesson.body, lesson.variants?.easy?.goal, ...(lesson.variants?.easy?.steps.map((s) => s.text) ?? [])].filter(Boolean).join(' '));
  return words.every((w) => haystack.includes(w));
}
