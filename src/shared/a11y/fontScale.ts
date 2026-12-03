/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B3 — Cỡ chữ cho toàn hệ thống: đặt font-size gốc của thẻ <html> (100% / 115% / 132%).
 * Mọi cỡ chữ, khoảng cách theo rem của Tailwind đều phóng theo, nên không còn chỗ nào "đứng yên" khi bấm Cỡ chữ to.
 */

import { useCallback, useEffect, useState } from 'react';
import { readJson, writeJson } from '../storage';

export const FONT_SCALES = [100, 115, 132] as const;
export type FontScale = (typeof FONT_SCALES)[number];

export const FONT_SCALE_LABEL: Record<FontScale, string> = {
  100: 'Chữ vừa',
  115: 'Chữ to',
  132: 'Chữ rất to',
};

const KEY = 'st.fontScale';

function initialScale(): FontScale {
  const saved = readJson<number>(KEY, 100);
  // Máy đã lưu mức cũ (125/150) được chuyển sang mức tương ứng.
  return saved >= 132 ? 132 : saved >= 115 ? 115 : 100;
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
