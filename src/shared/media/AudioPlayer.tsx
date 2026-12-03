/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Trình phát tệp âm thanh đã ghi âm / tải lên: nút to "Nghe hướng dẫn giọng đọc" / "Tạm dừng" / "Nghe lại".
 * Chỉ hiển thị khi có tệp; không dùng giọng đọc máy. Bật một tệp thì các tệp khác trên trang tạm dừng.
 */

import React, { useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

type State = 'idle' | 'playing' | 'paused' | 'ended';

const SLOW_RATE = 0.8;

export const AudioPlayer: React.FC<{ src: string; label?: string; large?: boolean }> = ({ src, label = 'Nghe hướng dẫn giọng đọc', large = false }) => {
  const ref = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<State>('idle');
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);

  const play = (fromStart: boolean) => {
    const audio = ref.current;
    if (!audio) return;
    setFailed(false);
    document.querySelectorAll('audio').forEach((other) => {
      if (other !== audio) other.pause();
    });
    if (fromStart) audio.currentTime = 0;
    audio.playbackRate = slow ? SLOW_RATE : 1;
    audio.play().catch(() => setFailed(true));
  };

  const toggleSlow = () => {
    setSlow(!slow);
    if (ref.current) ref.current.playbackRate = slow ? 1 : SLOW_RATE;
  };

  const main = {
    idle: { text: label, icon: Play, run: () => play(false) },
    playing: { text: 'Tạm dừng', icon: Pause, run: () => ref.current?.pause() },
    paused: { text: 'Nghe tiếp', icon: Play, run: () => play(false) },
    ended: { text: 'Nghe lại', icon: RotateCcw, run: () => play(true) },
  }[state];
  const MainIcon = main.icon;
  const size = large ? 'min-h-[64px] text-xl' : 'min-h-[48px] text-base';
  const secondary = `${size} px-4 rounded-2xl border-2 border-ocean-800 text-ocean-900 font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={main.run}
          className={`${size} flex-1 sm:flex-none px-5 rounded-2xl bg-ocean-800 hover:bg-ocean-900 text-white font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400`}
        >
          <MainIcon className="w-6 h-6 shrink-0" aria-hidden="true" /> {main.text}
        </button>
        {(state === 'playing' || state === 'paused') && (
          <button type="button" onClick={() => play(true)} className={`${secondary} bg-white`}>
            <RotateCcw className="w-5 h-5" aria-hidden="true" /> Nghe lại
          </button>
        )}
        {state !== 'idle' && (
          <button type="button" aria-pressed={slow} onClick={toggleSlow} className={`${secondary} ${slow ? 'bg-ocean-100' : 'bg-white'}`}>
            Đọc chậm{slow ? ': bật' : ''}
          </button>
        )}
      </div>
      <audio
        ref={ref}
        src={src}
        preload="none"
        onPlay={() => setState('playing')}
        onPause={() => setState(ref.current?.ended ? 'ended' : 'paused')}
        onEnded={() => setState('ended')}
        onError={() => setFailed(true)}
      />
      {failed && (
        <p role="alert" className="font-bold text-rose-800">
          Chưa phát được tệp âm thanh này. Bác thử bấm lại sau.
        </p>
      )}
    </div>
  );
};
