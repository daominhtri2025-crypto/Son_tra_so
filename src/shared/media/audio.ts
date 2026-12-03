/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ghi âm trên trình duyệt và tải tệp âm thanh bài học. Máy chủ chỉ nhận MP3, M4A, WAV, OGG (kiểm tra chữ ký tệp), tối đa 10 MB.
 * Trình duyệt ghi được AAC trong MP4 thì dùng luôn; nếu không (ví dụ chỉ ghi được WebM) thì đổi sang WAV 16 kHz đơn kênh
 * để mọi điện thoại đều nghe được.
 */

import { apiClient } from '../../services/apiClient';

export const AUDIO_MAX_BYTES = 10 * 1024 * 1024;
export const MAX_RECORD_SECONDS = 300;
export const AUDIO_ACCEPT = '.mp3,.m4a,.wav,.ogg,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg';
export const AUDIO_RULES = 'MP3, M4A, WAV hoặc OGG, tối đa 10 MB; ghi trực tiếp tối đa 5 phút.';

const DIRECT_TYPE = 'audio/mp4;codecs=mp4a.40.2';
const WAV_RATE = 16000;

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/** Lỗi định dạng hoặc dung lượng (null nếu tệp hợp lệ để gửi lên). */
export function audioFileError(file: File): string | null {
  if (!/\.(mp3|m4a|wav|ogg)$/i.test(file.name)) return 'Chỉ nhận tệp MP3, M4A, WAV hoặc OGG.';
  if (file.size > AUDIO_MAX_BYTES) return 'Tệp âm thanh vượt quá 10 MB.';
  return null;
}

export async function uploadAudio(file: File): Promise<{ url: string; filename: string }> {
  const res = await apiClient.uploadMedia('audio', file, file.name);
  if (res.status !== 201) throw new Error(res.body.error || 'Tải âm thanh lên thất bại.');
  return { url: res.body.url, filename: res.body.filename };
}

export interface Recording {
  /** Dừng ghi và trả về tệp âm thanh. */
  stop(): Promise<File>;
  /** Bỏ bản ghi, tắt micro. */
  cancel(): void;
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const direct = MediaRecorder.isTypeSupported(DIRECT_TYPE);
  const recorder = new MediaRecorder(stream, direct ? { mimeType: DIRECT_TYPE, audioBitsPerSecond: 64000 } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start(1000);
  const release = () => stream.getTracks().forEach((t) => t.stop());

  return {
    stop: () =>
      new Promise<File>((resolve, reject) => {
        recorder.onstop = () => {
          release();
          const blob = new Blob(chunks, { type: recorder.mimeType });
          if (direct) resolve(new File([blob], 'ghi-am.m4a', { type: 'audio/mp4' }));
          else toWav(blob).then(resolve, reject);
        };
        recorder.stop();
      }),
    cancel: () => {
      recorder.onstop = release;
      if (recorder.state !== 'inactive') recorder.stop();
      else release();
    },
  };
}

async function toWav(blob: Blob): Promise<File> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * WAV_RATE)), WAV_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    return new File([encodeWav(samples, WAV_RATE)], 'ghi-am.wav', { type: 'audio/wav' });
  } finally {
    void context.close();
  }
}

/** WAV PCM 16 bit đơn kênh. */
function encodeWav(samples: Float32Array, rate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return buffer;
}
