/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B3 — Cỡ chữ cho toàn hệ thống: đặt font-size gốc của thẻ <html>, chỉ có hai mức
 * Chữ to (115%, mặc định) và Chữ rất to (132%).
 * Mọi cỡ chữ, khoảng cách theo rem của Tailwind đều phóng theo, nên không còn chỗ nào "đứng yên" khi bấm Cỡ chữ to.
 */

import { useCallback, useEffect, useState } from 'react';
import { readJson, writeJson } from '../storage';

export const FONT_SCALES = [115, 132] as const;
export type FontScale = (typeof FONT_SCALES)[number];

export const FONT_SCALE_LABEL: Record<FontScale, string> = {
  115: 'Chữ to',
  132: 'Chữ rất to',
};

const KEY = 'st.fontScale';

function initialScale(): FontScale {
  // Máy đã lưu mức cũ (100, 125, 150) được chuyển sang một trong hai mức hiện có.
  return readJson<number>(KEY, 115) >= 132 ? 132 : 115;
}

export function useFontScale(): [FontScale, (scale: FontScale) => void] {
  const [scale, setScale] = useState<FontScale>(initialScale);

  useEffect(() => {
    document.documentElement.style.fontSize = `${scale}%`;
  }, [scale]);

  const update = useCallback((next: FontScale) => {
    setScale(next);
    writeJson(KEY, next);
  }, []);

  return [scale, update];
}
