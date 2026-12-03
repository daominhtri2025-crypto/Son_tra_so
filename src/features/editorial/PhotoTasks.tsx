/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Danh sách ảnh Android cần chụp: mỗi bước của bài còn thiếu ảnh kèm mô tả cụ thể cần chụp gì. Tình nguyện viên chụp bằng
 * camera điện thoại (hoặc chọn ảnh có sẵn), ảnh được nén WebP rộng tối đa 720 px ngay trên máy rồi tải lên và gắn vào đúng bước.
 * Có thể in danh sách khổ A4 để mang đi chụp.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { ACCEPTED_IMAGE_TYPES, compressToWebp, STEP_IMAGE } from '../../shared/media/webp';
import { documentHeader, esc, printA4 } from '../../shared/print/printA4';
import { Camera, CheckCircle2, Printer } from 'lucide-react';

interface Task {
  lesson: number;
  lessonTitle: string;
  status: string;
  level: 'easy' | 'full';
  step: number;
  text: string;
  brief: string;
}

interface TaskList {
  tasks: Task[];
  total: number;
  done: number;
}

const key = (t: Task) => `${t.lesson}/${t.level}/${t.step}`;

export const PhotoTasks: React.FC = () => {
  const [level, setLevel] = useState<'easy' | 'full'>('easy');
  const [data, setData] = useState<TaskList | null>(null);
  const [lessonFilter, setLessonFilter] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [alts, setAlts] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await apiClient.request<TaskList>({ method: 'GET', path: `/photo-tasks?level=${level}` });
    if (res.status === 200) setData(res.body);
    else setMessage({ ok: false, text: res.body.error || 'Không tải được danh sách ảnh cần chụp.' });
  };

  useEffect(() => {
    void load();
  }, [level]);

  const lessons = useMemo(() => {
    const map = new Map<number, string>();
    data?.tasks.forEach((t) => map.set(t.lesson, t.lessonTitle));
    return [...map.entries()];
  }, [data]);

  const tasks = (data?.tasks ?? []).filter((t) => !lessonFilter || String(t.lesson) === lessonFilter);

  const upload = async (task: Task, file: File) => {
    const k = key(task);
    setMessage(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setMessage({ ok: false, text: 'Ảnh phải là JPG, PNG hoặc WebP.' });
      return;
    }
    setBusyKey(k);
    const compressed = await compressToWebp(file, STEP_IMAGE).catch(() => file);
    const up = await apiClient.uploadMedia('image', compressed, compressed.name);
    if (up.status !== 201) {
      setBusyKey(null);
      setMessage({ ok: false, text: up.body.error || 'Tải ảnh lên thất bại.' });
      return;
    }
    const alt = (alts[k] ?? '').trim() || task.brief.slice(0, 280);
    const res = await apiClient.request({
      method: 'PUT',
      path: `/photo-tasks/${task.lesson}/${task.level}/${task.step}`,
      body: { imageUrl: up.body.url, imageAlt: alt },
    });
    setBusyKey(null);
    if (res.status === 200) {
      setMessage({ ok: true, text: `Đã gắn ảnh vào bài ${task.lesson}, bước ${task.step}.` });
      void load();
    } else setMessage({ ok: false, text: res.body.error || 'Không gắn được ảnh vào bước.' });
  };

  const print = () => {
    if (!data) return;
    const rows = data.tasks
      .map(
        (t, i) =>
          `<tr><td class="center">${i + 1}</td><td>Bài ${t.lesson}: ${esc(t.lessonTitle)}<br>Bước ${t.step} (${t.level === 'easy' ? 'bản dễ' : 'bản đầy đủ'})</td>
           <td>${esc(t.text)}</td><td>${esc(t.brief)}</td><td class="center"><span class="box"></span></td></tr>`
      )
      .join('');
    printA4(
      'Danh sách ảnh Android cần chụp',
      `${documentHeader('TỔ HỖ TRỢ CHUYỂN ĐỔI SỐ')}<h1>Danh sách ảnh Android cần chụp</h1>
       <p class="sub">${data.tasks.length} ảnh còn thiếu · Dùng điện thoại Android thật, chữ cỡ vừa · Che tên, số điện thoại, số tài khoản, số căn cước trước khi tải lên</p>
       <table><thead><tr><th style="width:9mm">STT</th><th style="width:48mm">Bài, bước</th><th>Nội dung bước</th><th>Cần chụp</th><th style="width:16mm">Xong</th></tr></thead><tbody>${rows}</tbody></table>`
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Camera className="w-5 h-5 text-emerald-800" aria-hidden="true" /> Ảnh Android cần chụp
        </h3>
        {data && (
          <p className="font-bold text-gray-900" role="status">
            Đã có ảnh {data.done}/{data.total} bước ({level === 'easy' ? 'bản dễ' : 'bản đầy đủ'})
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3 items-end">
        {(['easy', 'full'] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={level === l}
            onClick={() => setLevel(l)}
            className={`min-h-[44px] px-4 rounded-xl font-bold border-2 ${level === l ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-emerald-900 border-emerald-800'}`}
          >
            {l === 'easy' ? 'Bản dễ (chụp trước)' : 'Bản đầy đủ'}
          </button>
        ))}
        <label className="block">
          <span className="block text-sm font-bold text-gray-900 mb-1">Bài</span>
          <select className="min-h-[44px] px-3 border-2 border-gray-400 rounded-xl bg-white" value={lessonFilter} onChange={(e) => setLessonFilter(e.target.value)}>
            <option value="">Tất cả bài</option>
            {lessons.map(([no, title]) => (
              <option key={no} value={no}>
                {no}. {title}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={print} className="min-h-[44px] px-4 rounded-xl border-2 border-gray-700 font-bold flex items-center gap-2">
          <Printer className="w-4 h-4" aria-hidden="true" /> In danh sách (A4)
        </button>
      </div>
      <p className="text-sm text-gray-800">
        Chụp trên điện thoại Android thật. Che tên, số điện thoại, số tài khoản, số căn cước trước khi tải lên. Ảnh tự nén WebP rộng tối đa 720 px.
        Ghi mô tả ngắn cho người dùng trình đọc màn hình (để trống thì dùng nội dung cần chụp).
      </p>
      {message && (
        <p role="status" className={`font-bold ${message.ok ? 'text-emerald-800' : 'text-rose-800'}`}>
          {message.text}
        </p>
      )}
      {data && tasks.length === 0 && (
        <p className="flex items-center gap-2 font-bold text-emerald-900">
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> Không còn bước nào thiếu ảnh ở mục này.
        </p>
      )}
      <ul className="space-y-3">
        {tasks.map((t) => {
          const k = key(t);
          return (
            <li key={k} className="bg-white rounded-2xl border-2 border-gray-300 p-4 space-y-2">
              <p className="font-black text-gray-900">
                Bài {t.lesson}: {t.lessonTitle} · bước {t.step}
              </p>
              <p className="text-gray-900">{t.text}</p>
              <p className="text-gray-900 bg-amber-50 border border-amber-600 rounded-xl p-2">
                <strong>Cần chụp: </strong>
                {t.brief}
              </p>
              <input
                className="w-full min-h-[44px] px-3 border-2 border-gray-400 rounded-xl"
                placeholder="Mô tả ảnh (không bắt buộc)"
                value={alts[k] ?? ''}
                onChange={(e) => setAlts({ ...alts, [k]: e.target.value })}
              />
              <label className="inline-flex items-center gap-2 min-h-[48px] px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer">
                <Camera className="w-5 h-5" aria-hidden="true" /> {busyKey === k ? 'Đang tải lên…' : 'Chụp hoặc chọn ảnh'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  disabled={busyKey !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void upload(t, f);
                  }}
                />
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
