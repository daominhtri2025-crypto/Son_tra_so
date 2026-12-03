/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Soạn 2 mức trình bày của bài (dễ / đầy đủ): mục tiêu, chuẩn bị, lưu ý an toàn, tự làm thử và các bước.
 * Mỗi bước có ảnh (chụp trên Android, tự nén WebP ≤ 720 px trước khi tải lên), mô tả ảnh, âm thanh ghi âm / tải lên
 * và ghi chú iPhone. Bài mới chỉ có phần chữ thì tạo nhanh các bước từ phần chữ đó.
 */

import React, { useState } from 'react';
import { LessonLevel, LessonStep, LessonVariant } from '../../types';
import { apiClient } from '../../services/apiClient';
import { ACCEPTED_IMAGE_TYPES, compressToWebp, STEP_IMAGE } from '../../shared/media/webp';
import { LEVEL_LABEL } from '../learn/LessonSteps';
import { outlineFromBody } from '../learn/lessonOutline';
import { AudioField } from '../../shared/media/AudioField';
import { ArrowDown, ArrowUp, ImagePlus, ListPlus, Plus, Save, Trash2 } from 'lucide-react';

type Variants = Partial<Record<LessonLevel, LessonVariant>>;

const EMPTY: LessonVariant = { goal: '', prepare: '', safety_note: '', practice: '', steps: [] };
const field = 'w-full min-h-[44px] px-3 py-2 border-2 border-gray-400 rounded-xl';

interface VariantEditorProps {
  initial: Variants;
  /** Phần chữ của bài, dùng để tạo nhanh các bước khi chưa có. */
  body: string;
  onSave: (variants: Variants) => Promise<string | null>;
}

export const VariantEditor: React.FC<VariantEditorProps> = ({ initial, body, onSave }) => {
  const [variants, setVariants] = useState<Variants>(() => ({ easy: initial.easy ?? { ...EMPTY }, full: initial.full ?? { ...EMPTY } }));
  const [level, setLevel] = useState<LessonLevel>('easy');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = variants[level]!;

  const update = (patch: Partial<LessonVariant>) => setVariants((prev) => ({ ...prev, [level]: { ...prev[level]!, ...patch } }));
  // Cập nhật theo trạng thái mới nhất: ảnh, âm thanh tải xong sau không ghi đè chữ vừa gõ.
  const updateStep = (i: number, patch: Partial<LessonStep>) =>
    setVariants((prev) => ({ ...prev, [level]: { ...prev[level]!, steps: prev[level]!.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) } }));
  const move = (i: number, delta: number) => {
    const steps = [...v.steps];
    const [item] = steps.splice(i, 1);
    steps.splice(i + delta, 0, item);
    update({ steps });
  };

  const uploadImage = async (i: number, file: File) => {
    setError(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError('Ảnh phải là JPG, PNG hoặc WebP.');
      return;
    }
    setBusy(true);
    const compressed = await compressToWebp(file, STEP_IMAGE).catch(() => file);
    const res = await apiClient.uploadMedia('image', compressed, compressed.name);
    setBusy(false);
    if (res.status === 201) updateStep(i, { image_url: res.body.url });
    else setError(res.body.error || 'Tải ảnh lên thất bại.');
  };

  const fillFromBody = () => {
    const { intro, steps, goal, safety_note } = outlineFromBody(body);
    update({ goal: v.goal || goal, prepare: v.prepare || intro, safety_note: v.safety_note || safety_note, steps });
  };

  const save = async () => {
    setBusy(true);
    setError(await onSave(variants));
    setBusy(false);
  };

  return (
    <section className="space-y-4" aria-label="Soạn 2 mức trình bày">
      <div className="flex gap-2">
        {(['easy', 'full'] as LessonLevel[]).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={level === l}
            onClick={() => setLevel(l)}
            className={`min-h-[44px] px-4 rounded-xl font-bold border-2 ${level === l ? 'bg-marine-800 text-white border-marine-800' : 'bg-white text-marine-900 border-marine-800'}`}
          >
            {LEVEL_LABEL[l]} ({variants[l]?.steps.length ?? 0} bước)
          </button>
        ))}
      </div>
      <p className="text-sm text-gray-800">
        {level === 'easy'
          ? 'Bản dễ: mỗi bước một câu ngắn, một thao tác; dùng cho Chế độ dễ dùng và người cao tuổi.'
          : 'Bản đầy đủ: giải thích kỹ hơn cho người đã quen dùng điện thoại.'}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(
          [
            ['goal', 'Mục tiêu'],
            ['prepare', 'Cần chuẩn bị'],
            ['safety_note', 'Lưu ý an toàn'],
            ['practice', 'Tự làm thử'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block">
            <span className="block text-sm font-bold text-gray-900 mb-1">{label}</span>
            <input className={field} value={v[key] ?? ''} onChange={(e) => update({ [key]: e.target.value })} />
          </label>
        ))}
      </div>

      {v.steps.length === 0 && (
        <button type="button" onClick={fillFromBody} className="min-h-[44px] px-4 rounded-xl bg-amber-400 text-gray-950 font-bold flex items-center gap-2">
          <ListPlus className="w-4 h-4" aria-hidden="true" /> Tạo các bước từ phần chữ của bài
        </button>
      )}

      <ol className="space-y-4">
        {v.steps.map((step, i) => (
          <li key={`${level}-${v.steps.length}-${i}`} className="border-2 border-gray-300 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-gray-900">Bước {i + 1}</span>
              <span className="flex gap-1">
                <button type="button" aria-label="Lên trên" disabled={i === 0} onClick={() => move(i, -1)} className="min-h-[40px] min-w-[40px] border rounded-lg">
                  <ArrowUp className="w-4 h-4 mx-auto" />
                </button>
                <button
                  type="button"
                  aria-label="Xuống dưới"
                  disabled={i === v.steps.length - 1}
                  onClick={() => move(i, 1)}
                  className="min-h-[40px] min-w-[40px] border rounded-lg"
                >
                  <ArrowDown className="w-4 h-4 mx-auto" />
                </button>
                <button
                  type="button"
                  aria-label="Xóa bước"
                  onClick={() => update({ steps: v.steps.filter((_, j) => j !== i) })}
                  className="min-h-[40px] min-w-[40px] border rounded-lg text-rose-800"
                >
                  <Trash2 className="w-4 h-4 mx-auto" />
                </button>
              </span>
            </div>
            <label className="block">
              <span className="block text-sm font-bold text-gray-900 mb-1">Thao tác (một câu ngắn)</span>
              <textarea className={field} rows={2} value={step.text} onChange={(e) => updateStep(i, { text: e.target.value })} />
            </label>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              {step.image_url ? (
                <img src={step.image_url} alt={step.image_alt ?? ''} className="w-32 rounded-xl border" />
              ) : (
                <div className="w-32 h-20 rounded-xl border-2 border-dashed border-gray-400 flex items-center justify-center text-sm text-gray-700">Chưa có ảnh</div>
              )}
              <div className="flex-1 space-y-2 w-full">
                <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border-2 border-marine-800 text-marine-900 font-bold cursor-pointer">
                  <ImagePlus className="w-4 h-4" aria-hidden="true" /> {step.image_url ? 'Đổi ảnh (Android)' : 'Thêm ảnh (Android)'}
                  <input
                    type="file"
                    accept={ACCEPTED_IMAGE_TYPES.join(',')}
                    className="sr-only"
                    onChange={(e) => e.target.files?.[0] && uploadImage(i, e.target.files[0])}
                  />
                </label>
                {step.image_url && (
                  <button type="button" onClick={() => updateStep(i, { image_url: null })} className="ml-2 text-sm underline text-rose-800">
                    Bỏ ảnh
                  </button>
                )}
                {step.photo_brief && !step.image_url && (
                  <p className="text-sm text-gray-900 bg-amber-50 border border-amber-600 rounded-xl p-2">
                    <strong>Cần chụp: </strong>
                    {step.photo_brief}
                  </p>
                )}
                <input
                  className={field}
                  placeholder="Mô tả ảnh cho người dùng trình đọc màn hình (bắt buộc khi có ảnh)"
                  value={step.image_alt ?? ''}
                  onChange={(e) => updateStep(i, { image_alt: e.target.value })}
                />
              </div>
            </div>
            <AudioField
              key={step.audio_url ?? 'trong'}
              label={`Âm thanh bước ${i + 1}`}
              value={step.audio_url}
              onAttach={(url) => updateStep(i, { audio_url: url })}
              onRemove={() => updateStep(i, { audio_url: null })}
            />
            <label className="block">
              <span className="block text-sm font-bold text-gray-900 mb-1">Khác biệt trên iPhone (để trống nếu giống)</span>
              <input className={field} value={step.ios_note ?? ''} onChange={(e) => updateStep(i, { ios_note: e.target.value })} />
            </label>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => update({ steps: [...v.steps, { text: '', image_url: null, image_alt: '', ios_note: '' }] })}
          className="min-h-[44px] px-4 rounded-xl border-2 border-marine-800 text-marine-900 font-bold flex items-center gap-2"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> Thêm bước
        </button>
        <button type="button" disabled={busy} onClick={save} className="min-h-[44px] px-5 rounded-xl bg-marine-800 hover:bg-marine-900 text-white font-bold flex items-center gap-2">
          <Save className="w-4 h-4" aria-hidden="true" /> {busy ? 'Đang lưu…' : 'Lưu bản nháp'}
        </button>
      </div>
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
};
