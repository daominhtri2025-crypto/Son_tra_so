/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Nhãn, bộ lọc và ô chọn miền năng lực M0–M7 cùng huy hiệu trạng thái, dùng ở trang Quản lý bài học.
 */

import React from 'react';
import { Trash2 } from 'lucide-react';
import { Lesson } from '../../types';
import { AREAS, findArea } from '../../data/areas';
import { lessonState, PENDING_LABEL } from '../../shared/lessonState';
import { formatUtcPlus7 } from '../../utils/rules';

export const AreaBadge: React.FC<{ code: string | null | undefined }> = ({ code }) => {
  const area = findArea(code);
  return (
    <span className={`text-sm font-bold px-2 py-0.5 rounded ${area ? 'bg-ocean-100 text-ocean-900' : 'bg-amber-100 text-amber-950'}`}>
      {area ? `${area.code} · ${area.name}` : 'Chưa gán miền'}
    </span>
  );
};

/** value: null = tất cả, '' = chưa gán miền. */
export const AreaFilter: React.FC<{ lessons: Lesson[]; value: string | null; onChange: (value: string | null) => void }> = ({
  lessons,
  value,
  onChange,
}) => {
  const count = (code: string) => lessons.filter((l) => !l.deleted_at && (l.area_code ?? '') === code).length;
  const options = [
    { key: null, label: 'Tất cả miền', title: 'Mọi miền năng lực' },
    ...AREAS.map((a) => ({ key: a.code, label: `${a.code} (${count(a.code)})`, title: a.name })),
    ...(count('') > 0 ? [{ key: '', label: `Chưa gán (${count('')})`, title: 'Bài chưa gán miền' }] : []),
  ];
  const selected = findArea(value);
  return (
    <div className="space-y-1.5 pt-1">
      <div role="group" aria-label="Lọc theo miền năng lực" className="flex flex-wrap items-center gap-1.5">
        {options.map((o) => (
          <button
            key={o.key ?? 'all'}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={value === o.key}
            title={o.title}
            className={`min-h-[36px] px-3 py-1 rounded-lg text-sm font-bold transition whitespace-nowrap ${
              value === o.key ? 'bg-ocean-800 text-white' : 'bg-white text-gray-800 border border-gray-300 hover:bg-gray-100'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {selected && (
        <p className="text-sm text-gray-800">
          <strong>
            {selected.code}: {selected.name}.
          </strong>{' '}
          {selected.summary}
        </p>
      )}
    </div>
  );
};

export const AreaSelect: React.FC<{ value: string; onChange: (code: string) => void }> = ({ value, onChange }) => (
  <label className="block">
    <span className="block text-sm font-bold text-gray-700 mb-1">Miền năng lực:</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-ocean-600"
    >
      <option value="">Chưa gán</option>
      {AREAS.map((a) => (
        <option key={a.code} value={a.code}>
          {a.code}: {a.name}
        </option>
      ))}
    </select>
  </label>
);

const badge = 'text-sm font-bold px-2.5 py-0.5 rounded border';

export const LessonStateBadge: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  const state = lessonState(lesson);
  if (state === 'deleted') {
    return (
      <span className={`${badge} bg-rose-200 text-rose-950 border-rose-300 flex items-center gap-1`}>
        <Trash2 className="w-3 h-3" aria-hidden="true" /> Đã xóa mềm ({formatUtcPlus7(lesson.deleted_at!)})
      </span>
    );
  }
  if (state === 'hidden') return <span className={`${badge} bg-amber-200 text-amber-950 border-amber-300`}>Đã ẩn (Quy tắc 4.15)</span>;
  if (state === 'pending') {
    return (
      <span className={`${badge} ${lesson.status === 'approved' ? 'bg-sky-50 text-sky-950 border-sky-700' : 'bg-gray-100 text-gray-900 border-gray-500'}`}>
        {PENDING_LABEL[lesson.status ?? 'draft']}
      </span>
    );
  }
  const revision = lesson.status ? PENDING_LABEL[lesson.status] : undefined;
  return (
    <>
      <span className={`${badge} bg-green-50 text-green-900 border-green-700`}>Đang hiện</span>
      {revision && <span className={`${badge} bg-amber-50 text-amber-950 border-amber-600`}>Bản sửa mới: {revision}</span>}
      {lesson.status === 'needs_update' && <span className={`${badge} bg-rose-50 text-rose-900 border-rose-700`}>Đến hạn rà soát</span>}
    </>
  );
};

/** Số tệp ảnh, âm thanh mà bài trỏ tới nhưng không còn trên máy chủ (người học sẽ không thấy). */
export function missingMediaCount(lesson: Lesson): number {
  return Object.values(lesson.variants ?? {}).reduce(
    (sum, v) => sum + (v?.steps ?? []).filter((s) => s.image_missing || s.audio_missing).length,
    0,
  );
}

export const MissingMediaBadge: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  const count = missingMediaCount(lesson);
  if (count === 0) return null;
  return (
    <span className={`${badge} bg-rose-50 text-rose-900 border-rose-700`} title="Tệp không có trên máy chủ: bấm Sửa bài và tải lại ảnh, hoặc chép tệp vào uploads/media trên host">
      Thiếu tệp ảnh/âm thanh ({count})
    </span>
  );
};
