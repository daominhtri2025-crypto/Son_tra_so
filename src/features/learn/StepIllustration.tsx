/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Hình của một bước học, căn giữa: ảnh biên tập viên tải lên, nếu chưa có thì ảnh chụp có sẵn trong kho
 * (stepPhotoLibrary), cuối cùng là sơ đồ minh họa theo chủ đề (SVG).
 */

import React from 'react';
import { LessonStep } from '../../types';
import { Scene, Topic, topicFor } from './illustrationTopic';
import { libraryPhotoFor } from './stepPhotoLibrary';

interface StepIllustrationProps {
  step: LessonStep;
  number: number;
  lessonNo: number;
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

export const StepIllustration: React.FC<StepIllustrationProps> = ({ step, number, lessonNo, lessonTitle, areaCode }) => {
  const stored = step.image_url ? null : libraryPhotoFor(lessonNo, step.text);
  const src = step.image_url || stored?.src;
  const topic = topicFor(step.text, lessonTitle, areaCode);
  const caption = step.image_url ? step.image_alt || `Ảnh minh họa bước ${number}` : (stored?.caption ?? `Sơ đồ minh họa: ${topic.label}.`);

  return (
    <figure className="mx-auto w-full max-w-sm space-y-2 text-center">
      {src ? (
        <img
          src={src}
          alt={stored?.alt ?? step.image_alt ?? ''}
          loading="lazy"
          className="mx-auto block max-h-[32rem] w-auto max-w-full rounded-2xl border border-gray-300"
        />
      ) : (
        <div className="rounded-2xl border border-gray-300 overflow-hidden">
          <Diagram topic={topic} number={number} />
        </div>
      )}
      <figcaption className="text-base text-gray-800">
        {caption}
        {stored && <span className="block text-sm text-gray-700">Ảnh: {stored.credit}</span>}
      </figcaption>
    </figure>
  );
};
