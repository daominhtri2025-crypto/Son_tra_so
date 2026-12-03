/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Giữ trạng thái quy trình trên màn Biên tập luôn mới mà không cần F5: tải lại khi quay lại cửa sổ,
 * và định kỳ trong lúc còn bài đang chờ thẩm định (người thẩm định duyệt từ máy khác).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Lesson } from '../../types';
import { apiClient } from '../../services/apiClient';
import { ReviewRequest } from './model';

const POLL_MS = 8000;

/** Chỉ so các trường quy trình, để không làm mất nội dung đang gõ dở ở khung soạn bài. */
const workflowKey = (l: Lesson): string => [l.status, l.review_version_id, l.published_version_id, l.last_reviewed_at].join('|');

export function useLessonStatusRefresh(lessons: Lesson[], onLessonChanged: (lesson: Lesson) => void) {
  const [requests, setRequests] = useState<ReviewRequest[]>([]);
  const latest = useRef({ lessons, onLessonChanged });
  latest.current = { lessons, onLessonChanged };

  const refresh = useCallback(async () => {
    const [reviews, fresh] = await Promise.all([
      apiClient.request<{ requests: ReviewRequest[] }>({ method: 'GET', path: '/reviews' }),
      apiClient.request<{ lessons: Lesson[] }>({ method: 'GET', path: '/admin/lessons' }),
    ]);
    if (reviews.status === 200) setRequests(reviews.body.requests);
    if (fresh.status !== 200) return;
    const known = new Map(latest.current.lessons.map((l) => [l.lesson, workflowKey(l)]));
    for (const l of fresh.body.lessons) {
      if (known.get(l.lesson) !== workflowKey(l)) latest.current.onLessonChanged(l);
    }
  }, []);

  const waiting = lessons.some((l) => l.status === 'in_review' && !l.deleted_at);

  useEffect(() => {
    void refresh();
    const onReturn = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, refresh]);

  return { requests, refresh, waiting };
}
