/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ô âm thanh trong phần biên tập: ghi âm trực tiếp hoặc chọn tệp, nghe thử, rồi mới gắn. Tệp chỉ tải lên máy chủ khi
 * người dùng bấm "Dùng bản này". Chỗ đã có tệp mà không được thay (tình nguyện viên) thì chỉ cho nghe.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, Mic, Square, Trash2, Upload } from 'lucide-react';
import { AUDIO_ACCEPT, AUDIO_RULES, audioFileError, canRecord, MAX_RECORD_SECONDS, Recording, startRecording, uploadAudio } from './audio';

interface AudioFieldProps {
  /** Tên chỗ gắn, ví dụ "Âm thanh cả bài" hoặc "Âm thanh bước 2". */
  label: string;
  value?: string | null;
  canReplace?: boolean;
  /** Gắn tệp đã tải lên; trả về thông báo lỗi nếu không gắn được. */
  onAttach: (url: string, filename: string) => Promise<string | null> | void;
  onRemove?: () => void;
}

const button = 'min-h-[44px] px-3 rounded-xl border-2 font-bold inline-flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400 disabled:opacity-60';
const outline = `${button} border-marine-800 text-marine-900 bg-white`;

export const AudioField: React.FC<AudioFieldProps> = ({ label, value, canReplace = true, onAttach, onRemove }) => {
  const recording = useRef<Recording | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ file: File; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRecording = seconds !== null;

  useEffect(() => () => recording.current?.cancel(), []);
  useEffect(() => {
    if (!draft) return;
    return () => URL.revokeObjectURL(draft.preview);
  }, [draft]);

  const choose = (file: File) => {
    const problem = audioFileError(file);
    setError(problem);
    setDraft(problem ? null : { file, preview: URL.createObjectURL(file) });
  };

  const record = async () => {
    setError(null);
    setDraft(null);
    try {
      recording.current = await startRecording();
      setSeconds(0);
    } catch {
      setError('Không mở được micro. Hãy cho phép trang dùng micro, hoặc chọn tệp có sẵn.');
    }
  };

  const stop = async () => {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setSeconds(null);
    setBusy(true);
    try {
      choose(await current.stop());
    } catch {
      setError('Không xử lý được bản ghi. Hãy ghi lại hoặc chọn tệp có sẵn.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => setSeconds((s) => (s === null ? null : s + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);
  useEffect(() => {
    if (seconds !== null && seconds >= MAX_RECORD_SECONDS) void stop();
  }, [seconds]);

  const attach = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const stored = await uploadAudio(draft.file);
      const problem = await onAttach(stored.url, stored.filename);
      if (problem) setError(problem);
      else setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tải âm thanh lên thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="group" aria-label={label} className="space-y-2 rounded-xl border-2 border-gray-300 bg-white p-3">
      <p className="font-bold text-gray-900">{label}</p>
      {value ? (
        <audio controls preload="none" src={value} aria-label={`${label}: tệp đang gắn`} className="w-full max-w-md" />
      ) : (
        <p className="text-sm text-gray-800">Chưa có tệp âm thanh.</p>
      )}
      {value && !canReplace ? (
        <p className="text-sm text-gray-800">Đã có âm thanh. Chỉ Quản trị viên được thay.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {isRecording ? (
              <button type="button" onClick={stop} className={`${button} border-rose-700 bg-rose-700 text-white`}>
                <Square className="w-4 h-4" aria-hidden="true" /> Dừng ghi ({Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')})
              </button>
            ) : (
              canRecord() && (
                <button type="button" disabled={busy} onClick={record} className={outline}>
                  <Mic className="w-4 h-4" aria-hidden="true" /> {draft ? 'Ghi lại' : 'Ghi âm'}
                </button>
              )
            )}
            <label className={`${outline} cursor-pointer focus-within:ring-4 focus-within:ring-amber-400`}>
              <Upload className="w-4 h-4" aria-hidden="true" /> Chọn tệp
              <input
                type="file"
                accept={AUDIO_ACCEPT}
                aria-label={`${label}: chọn tệp`}
                className="sr-only"
                disabled={busy || isRecording}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) choose(file);
                }}
              />
            </label>
            {value && onRemove && (
              <button type="button" onClick={onRemove} className={`${button} border-rose-700 text-rose-800 bg-white`}>
                <Trash2 className="w-4 h-4" aria-hidden="true" /> Gỡ âm thanh
              </button>
            )}
          </div>
          {draft && (
            <div className="space-y-2 rounded-xl bg-amber-50 border border-amber-600 p-2">
              <p className="text-sm font-bold text-gray-900">Nghe thử bản mới ({(draft.file.size / 1024 / 1024).toFixed(1)} MB), chưa gắn:</p>
              <audio controls src={draft.preview} aria-label={`${label}: bản nghe thử`} className="w-full max-w-md" />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={attach} className={`${button} border-ocean-800 bg-ocean-800 text-white`}>
                  <Check className="w-4 h-4" aria-hidden="true" /> {busy ? 'Đang tải lên…' : 'Dùng bản này'}
                </button>
                <button type="button" disabled={busy} onClick={() => setDraft(null)} className={outline}>
                  Bỏ
                </button>
              </div>
            </div>
          )}
          <p className="text-sm text-gray-700">{AUDIO_RULES}</p>
        </>
      )}
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
};
