/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Video YouTube đã gỡ, để riêng tư hoặc không cho nhúng thì trình phát chỉ hiện báo lỗi: hỏi YouTube (oEmbed)
 * trước, không phát được thì không dựng khung video.
 */

import { useEffect, useState } from 'react';

export type VideoState = 'none' | 'checking' | 'ok' | 'broken';

/** Liên kết giữ chỗ từng nằm trong dữ liệu mẫu, không phải video hướng dẫn. */
const PLACEHOLDERS = ['dQw4w9WgXcQ'];

export function useVideoState(url: string | undefined, youtubeEmbed: string | null): { state: VideoState; fail: () => void } {
  const [result, setResult] = useState<{ url: string; state: VideoState } | null>(null);
  const link = url?.trim() ?? '';
  const id = youtubeEmbed?.split('/').pop() ?? null;

  useEffect(() => {
    if (!id || PLACEHOLDERS.includes(id)) return;
    let active = true;
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`)
      .then((res) => res.ok)
      .catch(() => false)
      .then((ok) => active && setResult({ url: link, state: ok ? 'ok' : 'broken' }));
    return () => {
      active = false;
    };
  }, [id, link]);

  let state: VideoState = 'ok';
  if (!link) state = 'none';
  else if (id && PLACEHOLDERS.includes(id)) state = 'broken';
  else if (result?.url === link) state = result.state;
  else if (id) state = 'checking';
  return { state, fail: () => setResult({ url: link, state: 'broken' }) };
}
