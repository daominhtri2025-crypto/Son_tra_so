/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Gói "An toàn số tối thiểu" (bắt buộc cho mọi nhóm): hiện tiến độ trên các bài ĐÃ ĐƯỢC ĐĂNG. Bài còn trong quá trình thẩm định
 * chưa hiển thị cho người học nên chưa tính; số bài của gói được nói rõ để không gây hiểu nhầm.
 */

import React, { useEffect, useState } from 'react';
import { Lesson, LearnerProgress } from '../../types';
import { apiClient } from '../../services/apiClient';
import { ShieldCheck } from 'lucide-react';

interface Bundle {
  code: string;
  name: string;
  description: string;
  lesson_nos: number[];
}

export const BundleProgress: React.FC<{ lessons: Lesson[]; progress: LearnerProgress[]; onOpenLesson: (no: number) => void }> = ({ lessons, progress, onOpenLesson }) => {
  const [bundle, setBundle] = useState<Bundle | null>(null);

  useEffect(() => {
    void apiClient.request<{ bundles: Bundle[] }>({ method: 'GET', path: '/competency' }).then((res) => {
      if (res.status === 200) setBundle(res.body.bundles.find((b) => b.code === 'AN_TOAN_TOI_THIEU') ?? null);
    });
  }, []);

  if (!bundle) return null;
  const available = bundle.lesson_nos.map((no) => lessons.find((l) => l.lesson === no)).filter((l): l is Lesson => Boolean(l));
  if (available.length === 0) return null;
  const done = new Set(progress.filter((p) => p.done === 1).map((p) => p.lesson));
  const finished = available.filter((l) => done.has(l.lesson)).length;
  const next = available.find((l) => !done.has(l.lesson));
  const pending = bundle.lesson_nos.length - available.length;

  return (
    <section aria-label={bundle.name} className="bg-amber-50 border-2 border-amber-600 rounded-3xl p-5 space-y-2">
      <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
        <ShieldCheck className="w-6 h-6 text-amber-800" aria-hidden="true" /> {bundle.name}: {finished}/{available.length} bài
      </h2>
      <p className="text-base text-gray-900">{bundle.description}</p>
      {pending > 0 && <p className="text-sm text-gray-800">{pending} bài khác của gói đang chờ cơ quan chuyên môn thẩm định, sẽ mở khi được duyệt.</p>}
      {next ? (
        <button
          type="button"
          onClick={() => onOpenLesson(next.lesson)}
          className="min-h-[48px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-black"
        >
          Học tiếp: {next.title}
        </button>
      ) : (
        <p className="font-bold text-emerald-900">Bác đã học hết các bài hiện có của gói này.</p>
      )}
    </section>
  );
};
