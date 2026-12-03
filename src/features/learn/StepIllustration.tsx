/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Hình của một bước học: ảnh chụp màn hình thật nếu đã tải lên, nếu chưa thì sơ đồ minh họa theo chủ đề (SVG, ghi rõ
 * không phải ảnh thật). Bấm "Phóng to hình" để xem kỹ trên điện thoại.
 */

import React, { useRef, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import { LessonStep } from '../../types';
import { Scene, Topic, topicFor } from './illustrationTopic';

interface StepIllustrationProps {
  step: LessonStep;
  number: number;
  lessonTitle: string;
  areaCode?: string | null;
}

const row = (y: number) => (
  <g key={y}>
    <rect x="40" y={y} width="108" height="26" rx="6" className="fill-white stroke-gray-300" />
    <circle cx="54" cy={y + 13} r="6" className="fill-ocean-200" />
    <rect x="66" y={y + 10} width="60" height="6" rx="3" className="fill-gray-400" />
  </g>
);

/** Phần màn hình trong khung điện thoại (x 40..148, y 38..190); chỗ cần chạm tô màu cam vàng. */
const SCENES: Record<Scene, React.ReactNode> = {
  list: (
    <>
      {[44, 76, 140].map(row)}
      <rect x="40" y="108" width="108" height="26" rx="6" className="fill-amber-300 stroke-amber-500" strokeWidth="2" />
      <rect x="50" y="118" width="46" height="6" rx="3" className="fill-gray-800" />
      <rect x="112" y="114" width="28" height="14" rx="7" className="fill-ocean-800" />
      <circle cx="133" cy="121" r="5" className="fill-white" />
    </>
  ),
  call: (
    <>
      <circle cx="94" cy="72" r="24" className="fill-ocean-200" />
      <rect x="64" y="106" width="60" height="8" rx="4" className="fill-gray-600" />
      <rect x="74" y="122" width="40" height="6" rx="3" className="fill-gray-400" />
      <circle cx="66" cy="164" r="17" className="fill-rose-600" />
      <circle cx="122" cy="164" r="17" className="fill-ocean-700 stroke-amber-400" strokeWidth="5" />
    </>
  ),
  chat: (
    <>
      <rect x="40" y="46" width="76" height="30" rx="10" className="fill-white stroke-gray-300" />
      <rect x="72" y="84" width="76" height="30" rx="10" className="fill-ocean-200" />
      <rect x="40" y="122" width="64" height="30" rx="10" className="fill-white stroke-gray-300" />
      <rect x="40" y="164" width="80" height="22" rx="11" className="fill-white stroke-gray-400" />
      <circle cx="136" cy="175" r="12" className="fill-amber-400" />
    </>
  ),
  scan: (
    <>
      <rect x="46" y="62" width="96" height="96" rx="8" className="fill-gray-800" />
      <path d="M56 86V72h14M118 72h14v14M132 134v14h-14M70 148H56v-14" fill="none" strokeWidth="5" className="stroke-amber-300" />
      <rect x="64" y="108" width="60" height="4" className="fill-amber-300" />
      <rect x="60" y="170" width="68" height="8" rx="4" className="fill-gray-500" />
    </>
  ),
  keypad: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={64 + i * 20} cy="56" r="6" className={i < 3 ? 'fill-ocean-800' : 'fill-white stroke-gray-500'} />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <circle key={i} cx={60 + (i % 3) * 34} cy={90 + Math.floor(i / 3) * 34} r="13" className={i === 4 ? 'fill-amber-300 stroke-amber-500' : 'fill-white stroke-gray-400'} />
      ))}
    </>
  ),
  alert: (
    <>
      <path d="M94 46l42 74H52z" className="fill-amber-300 stroke-rose-700" strokeWidth="4" strokeLinejoin="round" />
      <rect x="90" y="72" width="8" height="26" rx="4" className="fill-rose-800" />
      <circle cx="94" cy="108" r="5" className="fill-rose-800" />
      <rect x="40" y="134" width="108" height="24" rx="12" className="fill-rose-700" />
      <path d="M86 140l16 12M102 140l-16 12" strokeWidth="4" className="stroke-white" />
      <rect x="52" y="168" width="84" height="8" rx="4" className="fill-gray-500" />
    </>
  ),
  form: (
    <>
      <rect x="40" y="46" width="64" height="8" rx="4" className="fill-gray-600" />
      <rect x="40" y="62" width="108" height="24" rx="6" className="fill-white stroke-gray-400" />
      <rect x="40" y="100" width="44" height="8" rx="4" className="fill-gray-600" />
      <rect x="40" y="116" width="108" height="24" rx="6" className="fill-white stroke-gray-400" />
      <rect x="50" y="125" width="52" height="6" rx="3" className="fill-gray-500" />
      <rect x="40" y="156" width="108" height="28" rx="14" className="fill-amber-300 stroke-amber-500" strokeWidth="2" />
      <rect x="70" y="167" width="48" height="6" rx="3" className="fill-gray-800" />
    </>
  ),
};

/** Chia nhãn chủ đề thành tối đa 2 dòng ngắn để vừa cột bên phải của hình. */
function twoLines(label: string): string[] {
  if (label.length <= 15) return [label];
  const words = label.split(' ');
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

const Diagram: React.FC<{ topic: Topic; number: number }> = ({ topic, number }) => {
  const Icon = topic.icon;
  return (
    <svg viewBox="0 0 320 220" role="img" aria-label={`Sơ đồ minh họa bước ${number}: ${topic.label}`} className="block w-full h-auto bg-sand-100">
      <rect x="30" y="12" width="128" height="196" rx="18" className="fill-gray-900" />
      <rect x="36" y="22" width="116" height="176" rx="8" className="fill-sand-50" />
      <rect x="76" y="27" width="36" height="5" rx="2.5" className="fill-gray-400" />
      {SCENES[topic.scene]}
      <circle cx="238" cy="94" r="46" className="fill-ocean-800" />
      <Icon x={212} y={68} width={52} height={52} className="text-white" aria-hidden="true" />
      <rect x="212" y="18" width="52" height="20" rx="10" className="fill-amber-400" />
      <text x="238" y="32" textAnchor="middle" fontSize="12" fontWeight="700" className="fill-gray-900">
        Bước {number}
      </text>
      {twoLines(topic.label).map((line, i) => (
        <text key={line} x="238" y={166 + i * 19} textAnchor="middle" fontSize="15" fontWeight="700" className="fill-gray-900">
          {line}
        </text>
      ))}
    </svg>
  );
};

export const StepIllustration: React.FC<StepIllustrationProps> = ({ step, number, lessonTitle, areaCode }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const topic = topicFor(step.text, lessonTitle, areaCode);
  const caption = step.image_url ? step.image_alt || `Ảnh minh họa bước ${number}` : `Hình minh họa: ${topic.label}. Chưa phải ảnh chụp màn hình thật.`;
  const picture = step.image_url ? (
    <img src={step.image_url} alt={step.image_alt ?? ''} loading="lazy" className="block w-full h-auto" />
  ) : (
    <Diagram topic={topic} number={number} />
  );

  const open = () => {
    setZoomed(true);
    dialog.current?.showModal();
  };

  return (
    <figure className="max-w-sm space-y-2">
      <div className="rounded-2xl border-2 border-gray-300 overflow-hidden">{picture}</div>
      <figcaption className="text-base text-gray-800">{caption}</figcaption>
      <button
        type="button"
        onClick={open}
        aria-label={`Phóng to hình bước ${number}`}
        className="min-h-[44px] px-4 rounded-xl border-2 border-gray-700 bg-white text-gray-900 text-base font-bold inline-flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400"
      >
        <ZoomIn className="w-5 h-5" aria-hidden="true" /> Phóng to hình
      </button>
      <dialog
        ref={dialog}
        onClose={() => setZoomed(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        aria-label={`Hình bước ${number}`}
        className="m-auto w-[min(96vw,60rem)] max-w-none max-h-[94vh] rounded-2xl p-0 backdrop:bg-black/80"
      >
        {zoomed && (
          <div className="p-3 space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="min-h-[48px] px-4 rounded-xl bg-gray-900 text-white font-bold inline-flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                <X className="w-5 h-5" aria-hidden="true" /> Đóng
              </button>
            </div>
            <div className="mx-auto max-w-3xl">{picture}</div>
            <p className="text-lg text-gray-900">{caption}</p>
          </div>
        )}
      </dialog>
    </figure>
  );
};
