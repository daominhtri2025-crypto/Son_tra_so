/**
 * Khung trình chiếu ảnh trang chủ (tối đa 5 slide do máy chủ trả về).
 * Tự chuyển chậm; dừng khi rê chuột hoặc đang thao tác bằng bàn phím, có nút tạm dừng,
 * và không tự chuyển khi máy đặt chế độ giảm chuyển động.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { HeroSlide } from '../types';
import { prefersReducedMotion } from '../shared/motion/motion';

const INTERVAL_MS = 7000;

interface HeroSliderProps {
  slides: HeroSlide[];
  onOpenNews: (newsId: number) => void;
  onOpenLesson: (lessonNo: number) => void;
}

const control =
  'w-12 h-12 shrink-0 rounded-xl border border-slate-300 bg-white text-gray-900 hover:bg-ocean-50 grid place-items-center focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

export const HeroSlider: React.FC<HeroSliderProps> = ({ slides, onOpenNews, onOpenLesson }) => {
  const [index, setIndex] = useState<number>(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState<boolean>(prefersReducedMotion);
  const [failedIds, setFailedIds] = useState<number[]>([]);
  const count = slides.length;
  const running = count > 1 && !stopped && !hovered && !focused;

  // Khi danh sách đổi (ví dụ sau khi quản trị sửa), đưa về slide đầu tiên.
  useEffect(() => {
    setIndex(0);
  }, [slides]);

  const go = useCallback(
    (n: number) => {
      if (count === 0) return;
      setIndex(((n % count) + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [running, index, count]);

  if (count === 0) return null;
  const shown = Math.min(index, count - 1);
  const current = slides[shown];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Ảnh trình chiếu trang chủ"
      className="overflow-hidden rounded-3xl border border-slate-200 bg-white"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="relative bg-ocean-950 text-white min-h-[230px] sm:min-h-[340px] lg:min-h-[420px] flex flex-col justify-end">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            aria-hidden={i !== shown}
            className={`absolute inset-0 motion-safe:transition-opacity motion-safe:duration-700 ${i === shown ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          >
            {!failedIds.includes(slide.id) && (
              <img
                src={slide.imageUrl}
                alt={slide.title}
                loading={i === 0 ? 'eager' : 'lazy'}
                onError={() => setFailedIds((ids) => (ids.includes(slide.id) ? ids : [...ids, slide.id]))}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
          </div>
        ))}
        {/* Chữ nằm trên dải nền tối riêng để đọc rõ trên mọi ảnh. */}
        <div aria-live={running ? 'off' : 'polite'} className="relative z-10 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-4 pb-4 pt-14 sm:px-7 sm:pb-5 space-y-2">
          <p className="text-xl sm:text-2xl font-extrabold leading-snug">{current.title}</p>
          {current.body && <p className="text-base leading-relaxed whitespace-pre-line max-w-3xl">{current.body}</p>}
          {current.buttonLabel && current.buttonTarget && (
            <HeroButton target={current.buttonTarget} label={current.buttonLabel} onOpenNews={onOpenNews} onOpenLesson={onOpenLesson} />
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-1 sm:gap-3 p-2 flex-wrap">
          <button type="button" onClick={() => go(shown - 1)} aria-label="Ảnh trước" className={control}>
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
          </button>
          <div className="flex items-center">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Chuyển đến ảnh ${i + 1}`}
                aria-current={i === shown}
                className="w-9 h-12 grid place-items-center rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              >
                <span className={`h-3 rounded-full transition-all ${i === shown ? 'w-7 bg-ocean-800' : 'w-3 bg-slate-500'}`} />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(shown + 1)} aria-label="Ảnh tiếp theo" className={control}>
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'Tự chuyển ảnh' : 'Dừng chuyển ảnh'} className={control}>
            {stopped ? <Play className="w-5 h-5" aria-hidden="true" /> : <Pause className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      )}
    </section>
  );
};

const buttonClass =
  'inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-ocean-950 font-bold text-sm shadow';

/** Nút bấm: liên kết ngoài/nội bộ, hoặc mở tin tức, hoặc đưa tới bài học (cần đăng nhập học viên). */
const HeroButton: React.FC<{
  target: NonNullable<HeroSlide['buttonTarget']>;
  label: string;
  onOpenNews: (newsId: number) => void;
  onOpenLesson: (lessonNo: number) => void;
}> = ({ target, label, onOpenNews, onOpenLesson }) => {
  if (target.type === 'url') {
    return (
      <a href={target.href} className={buttonClass}>
        {label}
      </a>
    );
  }
  if (target.type === 'news') {
    return (
      <button type="button" className={buttonClass} onClick={() => onOpenNews(target.newsId)}>
        {label}
      </button>
    );
  }
  return (
    <button type="button" className={buttonClass} onClick={() => onOpenLesson(target.lessonNo)}>
      {label}
    </button>
  );
};
