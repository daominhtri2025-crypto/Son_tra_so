/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ảnh thật của một bước học, căn giữa: ảnh biên tập viên tải lên, nếu chưa có thì ảnh chụp màn hình có sẵn trong
 * kho (stepPhotoLibrary). Bước chưa có ảnh thật thì không hiện gì.
 */

import React from 'react';
import { LessonStep } from '../../types';
import { libraryPhotoFor } from './stepPhotoLibrary';

export const StepPhoto: React.FC<{ step: LessonStep; number: number; lessonNo: number }> = ({ step, number, lessonNo }) => {
  const stored = step.image_url ? null : libraryPhotoFor(lessonNo, step.text);
  const src = step.image_url || stored?.src;
  if (!src) return null;

  return (
    <figure className="mx-auto w-full max-w-sm space-y-2 text-center">
      <img
        src={src}
        alt={stored?.alt ?? step.image_alt ?? ''}
        loading="lazy"
        className="mx-auto block max-h-[32rem] w-auto max-w-full rounded-2xl border border-gray-300"
      />
      <figcaption className="text-base text-gray-800">
        {stored?.caption ?? (step.image_alt || `Ảnh minh họa bước ${number}`)}
        {stored && <span className="block text-sm text-gray-700">Ảnh: {stored.credit}</span>}
      </figcaption>
    </figure>
  );
};
