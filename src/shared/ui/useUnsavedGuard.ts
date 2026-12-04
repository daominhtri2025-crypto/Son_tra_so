/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Nhớ rằng hộp soạn đang có thay đổi chưa lưu và hỏi lại trước khi đóng.
 */

import { useCallback, useRef } from 'react';

export function useUnsavedGuard() {
  const dirty = useRef(false);
  const touch = useCallback(() => {
    dirty.current = true;
  }, []);
  const reset = useCallback(() => {
    dirty.current = false;
  }, []);
  /** true khi được phép đóng. */
  const confirmDiscard = useCallback(() => {
    if (dirty.current && !window.confirm('Bài đang soạn chưa lưu. Đóng và bỏ các thay đổi?')) return false;
    dirty.current = false;
    return true;
  }, []);
  return { touch, reset, confirmDiscard };
}
