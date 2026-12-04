/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Chuẩn bị ảnh (nén, riêng GIF giữ nguyên), tải lên và gắn vào một bước học.
 */

import { apiClient } from '../../services/apiClient';
import { prepareStepImage } from './webp';

export interface StepSlot {
  lesson: number;
  level: 'easy' | 'full';
  step: number;
}

/** Trả về thông báo lỗi, hoặc null nếu đã gắn xong. */
export async function attachStepPhoto(slot: StepSlot, file: File, alt: string): Promise<string | null> {
  if (!file.type.startsWith('image/')) return 'Tệp chọn không phải ảnh.';
  const ready = await prepareStepImage(file);
  if (typeof ready === 'string') return ready;
  const up = await apiClient.uploadMedia('image', ready, ready.name);
  if (up.status !== 201) return up.body.error || 'Tải ảnh lên thất bại.';
  const res = await apiClient.request({
    method: 'PUT',
    path: `/photo-tasks/${slot.lesson}/${slot.level}/${slot.step}`,
    body: { imageUrl: up.body.url, imageAlt: alt.slice(0, 280) },
  });
  return res.status === 200 ? null : res.body.error || 'Không gắn được ảnh vào bước.';
}
