/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lớp học tại tổ dân phố (TNV: tổ được giao; quản trị: mọi tổ): lên lịch, in lịch lớp và phiếu giấy A4,
 * nhập lại phiếu đăng ký giấy và điểm danh.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Lesson } from '../../types';
import { apiClient } from '../../services/apiClient';
import { printA4 } from '../../shared/print/printA4';
import { assessmentHtml, ClassSession, registrationHtml, scheduleHtml } from './paperForms';
import { CalendarPlus, ClipboardList, Printer, UserPlus } from 'lucide-react';
import { BusyButton, useBusy } from '../../shared/ui/busy';

interface Group {
  id: number;
  name: string;
}

interface Registration {
  id: number;
  fullName: string;
  phone: string | null;
  source: 'web' | 'paper';
  attended: boolean;
}

const field = 'w-full min-h-[44px] px-3 border border-slate-500 rounded-xl';
const btn = 'min-h-[44px] px-4 rounded-xl font-bold flex items-center gap-2';

export const ClassesPanel: React.FC<{ lessons: Lesson[] }> = ({ lessons }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ groupId: '', title: '', place: '', startsAt: '', capacity: '20', lessonNos: [] as number[] });
  const titles = useMemo(() => new Map(lessons.map((l) => [l.lesson, l.title])), [lessons]);
  const visibleLessons = lessons.filter((l) => !l.deleted_at && l.hidden !== 1);

  const load = async () => {
    const [g, c] = await Promise.all([
      apiClient.request<{ groups: Group[] }>({ method: 'GET', path: '/groups' }),
      apiClient.request<{ classes: ClassSession[] }>({ method: 'GET', path: '/classes' }),
    ]);
    if (g.status === 200) {
      setGroups(g.body.groups);
      if (g.body.groups.length === 1) setForm((f) => ({ ...f, groupId: String(g.body.groups[0].id) }));
    }
    if (c.status === 200) setSessions(c.body.classes);
  };

  useEffect(() => {
    void load();
  }, []);

  const [creating, create] = useBusy(async (e: React.FormEvent) => {
    const res = await apiClient.request<{ class: ClassSession }>({
      method: 'POST',
      path: '/classes',
      body: {
        groupId: Number(form.groupId),
        title: form.title,
        place: form.place,
        startsAt: new Date(form.startsAt).toISOString(),
        capacity: Number(form.capacity),
        lessonNos: form.lessonNos,
      },
    });
    if (res.status === 201) {
      setSessions((prev) => [...prev, res.body.class].sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
      setForm((f) => ({ ...f, title: '', startsAt: '', lessonNos: [] }));
      setMessage({ ok: true, text: 'Đã thêm buổi học.' });
    } else setMessage({ ok: false, text: res.body.error || 'Không thêm được buổi học.' });
  });

  const print = (title: string, html: string) => {
    if (!printA4(title, html)) setMessage({ ok: false, text: 'Trình duyệt chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.' });
  };

  const upcoming = sessions.filter((s) => new Date(s.startsAt).getTime() >= Date.now() - 3 * 3600_000);
  const printSchedule = (group: Group) =>
    print(`Lịch lớp ${group.name}`, scheduleHtml(group.name, upcoming.filter((s) => s.groupId === group.id), titles));

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Printer className="w-5 h-5 text-ocean-800" aria-hidden="true" /> In giấy khổ A4
        </h3>
        <div className="flex flex-wrap gap-3">
          {groups.map((g) => (
            <button key={g.id} type="button" onClick={() => printSchedule(g)} className={`${btn} bg-ocean-800 text-white`}>
              Lịch lớp {g.name}
            </button>
          ))}
          <button type="button" onClick={() => print('Phiếu đăng ký', registrationHtml(null))} className={`${btn} border border-ocean-700 text-ocean-900`}>
            Phiếu đăng ký trống
          </button>
          <button type="button" onClick={() => print('Phiếu quan sát', assessmentHtml(null))} className={`${btn} border border-ocean-700 text-ocean-900`}>
            Phiếu đánh giá trống
          </button>
        </div>
        {message && (
          <p role="status" className={`font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
            {message.text}
          </p>
        )}
      </section>

      <form onSubmit={create} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <CalendarPlus className="w-5 h-5 text-ocean-800" aria-hidden="true" /> Thêm buổi học
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select className={field} required value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })} aria-label="Tổ dân phố">
            <option value="">— Tổ dân phố —</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input className={field} required placeholder="Tên buổi học, ví dụ: Quét mã QR an toàn" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={field} required placeholder="Địa điểm" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} />
          <input className={field} required type="datetime-local" aria-label="Thời gian" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          <input className={field} type="number" min={1} max={200} aria-label="Số chỗ" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
        </div>
        <fieldset className="space-y-1">
          <legend className="text-sm font-bold text-gray-900">Bài học trong buổi</legend>
          <div className="flex flex-wrap gap-2">
            {visibleLessons.map((l) => (
              <label key={l.lesson} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-400 text-sm text-gray-900">
                <input
                  type="checkbox"
                  checked={form.lessonNos.includes(l.lesson)}
                  onChange={(e) =>
                    setForm({ ...form, lessonNos: e.target.checked ? [...form.lessonNos, l.lesson] : form.lessonNos.filter((n) => n !== l.lesson) })
                  }
                />
                {l.title}
              </label>
            ))}
          </div>
        </fieldset>
        <BusyButton busy={creating} busyLabel="Đang thêm…" className={`${btn} bg-ocean-800 text-white`}>
          Thêm buổi học
        </BusyButton>
      </form>

      <section className="space-y-3">
        <h3 className="text-lg font-black text-gray-900">Các buổi học</h3>
        {sessions.length === 0 && <p className="text-gray-700">Chưa có buổi học nào.</p>}
        {sessions.map((s) => (
          <article key={s.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-black text-gray-900">{s.title}</p>
                <p className="text-sm text-gray-800">
                  {new Date(s.startsAt).toLocaleString('vi-VN')} · {s.place} · {s.groupName} · {s.registered}/{s.capacity} đăng ký · {s.attended} có mặt
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => print(`Phiếu đăng ký ${s.title}`, registrationHtml(s, Math.max(10, s.capacity)))} className={`${btn} border border-slate-500`}>
                  <Printer className="w-4 h-4" aria-hidden="true" /> Phiếu đăng ký
                </button>
                <button type="button" onClick={() => print(`Phiếu đánh giá ${s.title}`, assessmentHtml(s, Math.max(1, s.registered)))} className={`${btn} border border-slate-500`}>
                  <Printer className="w-4 h-4" aria-hidden="true" /> Phiếu đánh giá
                </button>
                <button type="button" onClick={() => setOpenId(openId === s.id ? null : s.id)} className={`${btn} border border-ocean-700 text-ocean-900`}>
                  <ClipboardList className="w-4 h-4" aria-hidden="true" /> Đăng ký & điểm danh
                </button>
              </div>
            </div>
            {openId === s.id && <Registrations session={s} onChanged={load} />}
          </article>
        ))}
      </section>
    </div>
  );
};

/** Nhập lại phiếu đăng ký giấy và điểm danh cho một buổi. */
const Registrations: React.FC<{ session: ClassSession; onChanged: () => void }> = ({ session, onChanged }) => {
  const [rows, setRows] = useState<Registration[]>([]);
  const [entry, setEntry] = useState({ fullName: '', phone: '' });
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiClient.request<{ registrations: Registration[] }>({ method: 'GET', path: `/classes/${session.id}/registrations` });
    if (res.status === 200) setRows(res.body.registrations);
  };

  useEffect(() => {
    void load();
  }, [session.id]);

  const [adding, add] = useBusy(async (e: React.FormEvent) => {
    setError(null);
    const res = await apiClient.request<{ registration: Registration }>({
      method: 'POST',
      path: `/classes/${session.id}/registrations`,
      body: { fullName: entry.fullName, phone: entry.phone || null },
    });
    if (res.status === 201) {
      setRows((prev) => [...prev, res.body.registration]);
      setEntry({ fullName: '', phone: '' });
      onChanged();
    } else setError(res.body.error || 'Không thêm được.');
  });

  const toggle = async (r: Registration) => {
    const res = await apiClient.request<{ registration: Registration }>({ method: 'PUT', path: `/class-registrations/${r.id}`, body: { attended: !r.attended } });
    if (res.status === 200) {
      setRows((prev) => prev.map((x) => (x.id === r.id ? res.body.registration : x)));
      onChanged();
    }
  };

  return (
    <div className="border-t border-slate-200 pt-3 space-y-3">
      <form onSubmit={add} className="flex flex-col sm:flex-row gap-2">
        <input className={field} required minLength={2} placeholder="Họ tên (theo phiếu giấy)" value={entry.fullName} onChange={(e) => setEntry({ ...entry, fullName: e.target.value })} />
        <input className={field} inputMode="tel" placeholder="Số điện thoại (nếu có)" value={entry.phone} onChange={(e) => setEntry({ ...entry, phone: e.target.value })} />
        <BusyButton busy={adding} busyLabel="Đang nhập…" className={`${btn} bg-ocean-800 text-white shrink-0`}>
          <UserPlus className="w-4 h-4" aria-hidden="true" /> Nhập
        </BusyButton>
      </form>
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
      <ul className="divide-y divide-gray-200">
        {rows.map((r, i) => (
          <li key={r.id} className="py-2 flex items-center justify-between gap-2">
            <span className="text-gray-900">
              {i + 1}. {r.fullName} {r.phone && `· ${r.phone}`} {r.source === 'paper' && '· phiếu giấy'}
            </span>
            <label className="inline-flex items-center gap-2 font-bold text-gray-900">
              <input type="checkbox" className="w-5 h-5" checked={r.attended} onChange={() => toggle(r)} /> Có mặt
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};
