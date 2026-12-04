/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Xem trước bản chụp cố định của một phiên bản bài học (đúng nội dung người thẩm định duyệt), kèm đáp án.
 */

import React from 'react';
import { ReviewSnapshot } from './model';
import { LEVEL_LABEL } from '../learn/LessonSteps';

export const SnapshotPreview: React.FC<{ snapshot: ReviewSnapshot }> = ({ snapshot }) => {
  const quiz = JSON.parse(snapshot.quiz_json) as { question: string; options: string[]; correctChoice: number; explanation: string };
  return (
    <article className="space-y-4 text-gray-900">
      <h3 className="text-xl font-black">{snapshot.title}</h3>
      {snapshot.audio_url && <audio controls preload="none" src={snapshot.audio_url} aria-label="Âm thanh cả bài" className="w-full" />}
      <div className="whitespace-pre-line bg-gray-50 border border-slate-200 rounded-2xl p-4">{snapshot.body}</div>
      {Object.entries(snapshot.variants ?? {}).map(([level, v]) => (
        <section key={level} className="space-y-2">
          <h4 className="font-black">{LEVEL_LABEL[level as 'easy' | 'full'] ?? level}</h4>
          {v.goal && <p>Mục tiêu: {v.goal}</p>}
          {v.safety_note && <p className="bg-amber-50 border border-amber-600 rounded-xl p-2">Lưu ý an toàn: {v.safety_note}</p>}
          <ol className="list-decimal pl-6 space-y-2">
            {v.steps.map((s, i) => (
              <li key={i}>
                {s.text}
                {s.image_url && <img src={s.image_url} alt={s.image_alt ?? ''} className="mt-2 max-w-[240px] rounded-xl border" />}
                {s.audio_url && <audio controls preload="none" src={s.audio_url} aria-label={`Âm thanh bước ${i + 1}`} className="mt-2 w-full max-w-sm" />}
                {s.ios_note && <p className="text-sm text-sky-900">iPhone: {s.ios_note}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <section className="bg-ocean-50 border border-ocean-700 rounded-2xl p-4 space-y-1">
        <p className="font-black">Câu hỏi: {quiz.question}</p>
        <ol className="list-decimal pl-6">
          {quiz.options.map((o, i) => (
            <li key={i} className={i === quiz.correctChoice ? 'font-black text-ocean-900' : ''}>
              {o} {i === quiz.correctChoice && '(đáp án đúng)'}
            </li>
          ))}
        </ol>
        {quiz.explanation && <p>Giải thích: {quiz.explanation}</p>}
      </section>
      {snapshot.next_step && <p>Bước tiếp theo: {snapshot.next_step}</p>}
    </article>
  );
};
