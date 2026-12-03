/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Tình trạng hiển thị của một bài, suy ra từ trạng thái quy trình (khớp LessonSnapshots::publicRow ở máy chủ).
 * Bài mới chỉ "Đang hiện" khi đã đăng; bài chưa từng đăng là "Nháp / chờ thẩm định".
 */

import { Lesson } from '../types';

export type LessonState = 'live' | 'pending' | 'hidden' | 'deleted';

/** Người học đang thấy một phiên bản của bài. Dữ liệu công khai không kèm trạng thái: đã là bản đăng. */
function isPublished(l: Lesson): boolean {
  return !l.status || l.status === 'published' || l.status === 'needs_update' || Boolean(l.published_version_id);
}

export function lessonState(l: Lesson): LessonState {
  if (l.deleted_at) return 'deleted';
  if (l.hidden === 1) return 'hidden';
  return isPublished(l) ? 'live' : 'pending';
}

export const isVisibleToLearners = (l: Lesson): boolean => lessonState(l) === 'live';

/** Nhãn của bài chưa đăng, hoặc của bản đang sửa khi bản cũ vẫn đang hiện. */
export const PENDING_LABEL: Record<string, string> = {
  draft: 'Nháp / chờ thẩm định',
  tested: 'Nháp: đã thử với người dân',
  in_review: 'Chờ thẩm định',
  approved: 'Đã duyệt, chờ đăng',
};
