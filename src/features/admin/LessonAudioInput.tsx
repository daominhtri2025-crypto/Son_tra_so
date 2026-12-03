/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Âm thanh cả bài trong form thêm / sửa bài của Quản trị viên: ghi âm, tải tệp, hoặc dán đường dẫn tệp âm thanh.
 */

import React from 'react';
import { AudioField } from '../../shared/media/AudioField';

export interface LessonAudio {
  audio_url?: string;
  audio_type?: 'url' | 'file';
  audio_filename?: string;
}

const EMPTY: LessonAudio = { audio_url: undefined, audio_type: undefined, audio_filename: undefined };

export const LessonAudioInput: React.FC<{ value: LessonAudio; onChange: (next: LessonAudio) => void }> = ({ value, onChange }) => (
  <div className="space-y-2">
    <AudioField
      label="Âm thanh giọng đọc cho cả bài"
      value={value.audio_url}
      onAttach={(url, filename) => onChange({ audio_url: url, audio_type: 'file', audio_filename: filename })}
      onRemove={() => onChange(EMPTY)}
    />
    <label className="block">
      <span className="block text-sm font-semibold text-gray-900 mb-1">Hoặc đường dẫn tệp âm thanh trên mạng</span>
      <input
        type="url"
        placeholder="https://example.com/audio.mp3"
        value={value.audio_type === 'url' ? (value.audio_url ?? '') : ''}
        onChange={(e) => onChange(e.target.value ? { audio_url: e.target.value, audio_type: 'url', audio_filename: undefined } : EMPTY)}
        className="w-full text-sm p-2.5 border border-marine-300 rounded-xl bg-white focus:ring-2 focus:ring-marine-500"
      />
    </label>
    <p className="text-sm text-gray-800">Bấm lưu bài để áp dụng. Người học nghe được sau khi bài được duyệt và đăng.</p>
  </div>
);
