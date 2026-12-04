/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ghi âm và gắn ảnh theo từng bài: âm thanh cho cả bài, rồi ảnh và âm thanh cho từng bước. Tình nguyện viên chỉ điền
 * vào chỗ còn trống; Quản trị viên được thay và xóa. Người học chỉ thấy sau khi bài được duyệt và đăng lại.
 */

import React, { useEffect, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { LessonLevel, LessonStatus } from '../../types';
import { apiClient } from '../../services/apiClient';
import { AudioField } from '../../shared/media/AudioField';
import { attachStepPhoto } from '../../shared/media/stepPhoto';
import { LEVEL_LABEL } from '../learn/LessonSteps';
import { STATUS_LABEL } from './model';

interface StepRow {
  level: LessonLevel;
  step: number;
  text: string;
  imageUrl: string | null;
  audioUrl: string | null;
  brief: string | null;
}

interface LessonRow {
  lesson: number;
  title: string;
  status: LessonStatus;
  body: string;
  audioUrl: string | null;
  steps: StepRow[];
}

export const LessonMediaStudio: React.FC<{ canReplace: boolean }> = ({ canReplace }) => {
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [level, setLevel] = useState<LessonLevel>('easy');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyStep, setBusyStep] = useState<number | null>(null);

  const load = async () => {
    const res = await apiClient.request<{ lessons: LessonRow[] }>({ method: 'GET', path: '/media-slots' });
    if (res.status === 200) setLessons(res.body.lessons);
    else setMessage({ ok: false, text: res.body.error || 'Không tải được danh sách bài.' });
  };

  useEffect(() => {
    void load();
  }, []);

  const lesson = lessons.find((l) => l.lesson === selected) ?? lessons[0];
  if (!lesson) {
    return (
      <p role="status" className="font-bold text-gray-900">
        {message?.text ?? 'Đang tải danh sách bài…'}
      </p>
    );
  }
  const steps = lesson.steps.filter((s) => s.level === level);

  const report = async (error: string | null, success: string): Promise<string | null> => {
    setMessage(error ? { ok: false, text: error } : { ok: true, text: success });
    if (!error) await load();
    return error;
  };

  const attachAudio = async (path: string, body: object, success: string) => {
    const res = await apiClient.request({ method: 'PUT', path, body });
    return report(res.status === 200 ? null : res.body.error || 'Không gắn được âm thanh.', success);
  };

  const attachPhoto = async (s: StepRow, file: File) => {
    setBusyStep(s.step);
    const error = await attachStepPhoto({ lesson: lesson.lesson, level: s.level, step: s.step }, file, s.brief || s.text);
    setBusyStep(null);
    void report(error, `Đã gắn ảnh vào bước ${s.step}.`);
  };

  const removePhoto = async (s: StepRow) => {
    if (!window.confirm(`Xóa ảnh đang gắn ở bước ${s.step}?`)) return;
    const res = await apiClient.request({ method: 'DELETE', path: `/media-slots/${lesson.lesson}/${s.level}/${s.step}/image` });
    void report(res.status === 200 ? null : res.body.error || 'Không xóa được ảnh.', `Đã xóa ảnh ở bước ${s.step}.`);
  };

  return (
    <section className="space-y-4" aria-label="Ghi âm và ảnh theo bài">
      <label className="block">
        <span className="block text-sm font-bold text-gray-900 mb-1">Chọn bài</span>
        <select
          className="w-full min-h-[44px] px-3 border border-slate-500 rounded-xl bg-white"
          value={lesson.lesson}
          onChange={(e) => {
            setSelected(Number(e.target.value));
            setMessage(null);
          }}
        >
          {lessons.map((l) => (
            <option key={l.lesson} value={l.lesson}>
              {l.lesson}. {l.title} ({STATUS_LABEL[l.status]}
              {l.audioUrl ? ', có âm thanh' : ''})
            </option>
          ))}
        </select>
      </label>
      {lesson.status !== 'draft' && (
        <p className="rounded-xl border-2 border-amber-600 bg-amber-50 p-3 text-gray-900">
          Bài đang ở trạng thái <strong>{STATUS_LABEL[lesson.status]}</strong>. Gắn tệp mới sẽ đưa bản soạn về nháp; người học vẫn thấy bản đã đăng
          cho tới khi bản mới được duyệt và đăng lại.
        </p>
      )}
      {message && (
        <p role="status" className={`font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
          {message.text}
        </p>
      )}

      <div key={lesson.lesson} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <details>
          <summary className="min-h-[44px] cursor-pointer font-bold text-ocean-900">Xem phần chữ của bài để đọc khi ghi âm</summary>
          <p className="mt-2 whitespace-pre-line text-lg text-gray-900">{lesson.body}</p>
        </details>
        <AudioField
          label="Âm thanh cả bài"
          value={lesson.audioUrl}
          canReplace={canReplace}
          onAttach={(audioUrl, filename) => attachAudio(`/media-slots/${lesson.lesson}/audio`, { audioUrl, filename }, 'Đã gắn âm thanh cho cả bài.')}
        />
      </div>

      {lesson.steps.length === 0 ? (
        <p className="text-gray-900">
          Bài này chưa chia bước. Muốn gắn ảnh, âm thanh từng bước, Quản trị viên mở "Biên tập, thẩm định" và bấm "Tạo các bước từ phần chữ của
          bài".
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {(['easy', 'full'] as LessonLevel[]).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => setLevel(l)}
                className={`min-h-[44px] px-4 rounded-xl font-bold border-2 ${level === l ? 'bg-ocean-800 text-white border-ocean-800' : 'bg-white text-ocean-900 border-ocean-800'}`}
              >
                {LEVEL_LABEL[l]}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-800">Che tên, số điện thoại, số tài khoản, số căn cước trong ảnh trước khi tải lên. Nhận JPG, PNG, WebP và ảnh động GIF (tối đa 5 MB).</p>
          <ol className="space-y-3">
            {steps.map((s) => (
              <li key={`${lesson.lesson}-${s.level}-${s.step}`} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                <p className="text-gray-900">
                  <strong>Bước {s.step}. </strong>
                  {s.text}
                </p>
                {s.imageUrl && <img src={s.imageUrl} alt={`Ảnh đang gắn ở bước ${s.step}`} className="w-40 rounded-xl border" />}
                {!s.imageUrl && s.brief && (
                  <p className="text-sm text-gray-900 bg-amber-50 border border-amber-600 rounded-xl p-2">
                    <strong>Cần chụp: </strong>
                    {s.brief}
                  </p>
                )}
                {s.imageUrl && canReplace && (
                  <button
                    type="button"
                    onClick={() => removePhoto(s)}
                    className="mr-2 inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border-2 border-rose-700 text-rose-800 font-bold"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" /> Xóa ảnh
                  </button>
                )}
                {(!s.imageUrl || canReplace) && (
                  <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-marine-700 text-marine-900 font-bold cursor-pointer focus-within:ring-4 focus-within:ring-amber-400">
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    {busyStep === s.step ? 'Đang tải lên…' : s.imageUrl ? 'Thay ảnh chụp màn hình' : 'Thêm ảnh chụp màn hình'}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={busyStep !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void attachPhoto(s, file);
                      }}
                    />
                  </label>
                )}
                <AudioField
                  label={`Âm thanh bước ${s.step}`}
                  value={s.audioUrl}
                  canReplace={canReplace}
                  onAttach={(audioUrl) => attachAudio(`/media-slots/${lesson.lesson}/${s.level}/${s.step}/audio`, { audioUrl }, `Đã gắn âm thanh vào bước ${s.step}.`)}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
};
