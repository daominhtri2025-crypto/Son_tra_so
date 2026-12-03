/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Đóng góp ảnh và âm thanh: làm theo từng bài, hoặc theo danh sách ảnh Android còn thiếu.
 */

import React, { useState } from 'react';
import { LessonMediaStudio } from './LessonMediaStudio';
import { PhotoTasks } from './PhotoTasks';

const VIEWS = [
  ['lesson', 'Theo bài: ghi âm và ảnh'],
  ['photos', 'Danh sách ảnh cần chụp'],
] as const;

export const MediaHub: React.FC<{ canReplace?: boolean }> = ({ canReplace = false }) => {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>('lesson');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={`min-h-[44px] px-4 rounded-xl font-bold border-2 ${view === id ? 'bg-marine-800 text-white border-marine-800' : 'bg-white text-marine-900 border-marine-800'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'lesson' ? <LessonMediaStudio canReplace={canReplace} /> : <PhotoTasks />}
    </div>
  );
};
