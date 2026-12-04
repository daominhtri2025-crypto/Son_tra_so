/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Quản trị hỗ trợ: số "Gọi hỗ trợ" chung của phường và lịch ca trực (trong ca, nút gọi hiện số của TNV đang trực).
 */

import React, { useEffect, useState } from 'react';
import { Account } from '../../types';
import { apiClient } from '../../services/apiClient';
import { PhoneCall, Trash2 } from 'lucide-react';
import { BusyButton, useBusy } from '../../shared/ui/busy';

interface Shift {
  id: number;
  volunteerName: string;
  phone: string;
  startsAt: string;
  endsAt: string;
}

const field = 'w-full min-h-[44px] px-3 border border-slate-500 rounded-xl';

export const SupportAdmin: React.FC<{ accounts: Account[] }> = ({ accounts }) => {
  const volunteers = accounts.filter((a) => a.role === 'volunteer' && a.active === 1);
  const [phone, setPhone] = useState('');
  const [current, setCurrent] = useState<{ phone: string | null; onShift: boolean } | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [form, setForm] = useState({ volunteerId: '', phone: '', startsAt: '', endsAt: '' });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    const [info, list] = await Promise.all([
      apiClient.request<{ phone: string | null; onShift: boolean }>({ method: 'GET', path: '/support/info' }),
      apiClient.request<{ shifts: Shift[] }>({ method: 'GET', path: '/support/shifts' }),
    ]);
    if (info.status === 200) setCurrent(info.body);
    if (list.status === 200) setShifts(list.body.shifts);
  };

  useEffect(() => {
    void load();
  }, []);

  const report = (ok: boolean, text: string) => setMessage({ ok, text });

  const [savingPhone, savePhone] = useBusy(async (e: React.FormEvent) => {
    const res = await apiClient.request({ method: 'PUT', path: '/admin/support/phone', body: { phone: phone.trim() || null } });
    if (res.status === 200) {
      report(true, 'Đã lưu số hỗ trợ chung.');
      void load();
    } else report(false, res.body.error || 'Không lưu được số.');
  });

  const [addingShift, addShift] = useBusy(async (e: React.FormEvent) => {
    const res = await apiClient.request<{ shifts: Shift[] }>({
      method: 'POST',
      path: '/admin/support/shifts',
      body: { ...form, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() },
    });
    if (res.status === 201) {
      setShifts(res.body.shifts);
      report(true, 'Đã thêm ca trực.');
      void load();
    } else report(false, res.body.error || 'Không thêm được ca trực.');
  });

  const removeShift = async (id: number) => {
    const res = await apiClient.request({ method: 'DELETE', path: `/admin/support/shifts/${id}` });
    if (res.status === 200) setShifts((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
      <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
        <PhoneCall className="w-5 h-5 text-ocean-800" aria-hidden="true" /> Số hỗ trợ hiển thị cho người dân và ca trực
      </h3>
      <p className="text-gray-800">
        Người dân đang thấy số: <strong>{current?.phone ?? 'chưa đặt (dùng 1022)'}</strong>
        {current?.onShift && ' (của ca đang trực)'}
      </p>
      <form onSubmit={savePhone} className="flex flex-col sm:flex-row gap-2">
        <input className={field} inputMode="tel" placeholder="Số hỗ trợ chung khi không có ca trực (để trống để xóa)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <BusyButton busy={savingPhone} className="min-h-[44px] px-4 rounded-xl bg-ocean-800 text-white font-bold shrink-0">
          Lưu số chung
        </BusyButton>
      </form>

      <form onSubmit={addShift} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
        <select className={field} required value={form.volunteerId} onChange={(e) => setForm({ ...form, volunteerId: e.target.value })} aria-label="Tình nguyện viên">
          <option value="">— Tình nguyện viên —</option>
          {volunteers.map((v) => (
            <option key={v.id} value={v.id}>
              {v.full_name}
            </option>
          ))}
        </select>
        <input className={field} required inputMode="tel" placeholder="Số gọi trong ca" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className={field} required type="datetime-local" aria-label="Bắt đầu" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
        <input className={field} required type="datetime-local" aria-label="Kết thúc" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
        <BusyButton busy={addingShift} busyLabel="Đang thêm…" className="min-h-[44px] px-4 rounded-xl bg-ocean-800 text-white font-bold">
          Thêm ca
        </BusyButton>
      </form>

      {message && (
        <p role="status" className={`fade-up font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
          {message.text}
        </p>
      )}

      <ul className="divide-y divide-gray-200">
        {shifts.length === 0 && <li className="py-2 text-gray-700">Chưa có ca trực sắp tới.</li>}
        {shifts.map((s) => (
          <li key={s.id} className="py-2 flex items-center justify-between gap-2 text-gray-900">
            <span>
              {s.volunteerName} · {s.phone} · {new Date(s.startsAt).toLocaleString('vi-VN')} → {new Date(s.endsAt).toLocaleString('vi-VN')}
            </span>
            <button type="button" aria-label="Xóa ca" onClick={() => {
              if (window.confirm(`Xóa ca trực của ${s.volunteerName}?`)) void removeShift(s.id);
            }} className="min-h-[48px] min-w-[48px] border border-slate-300 rounded-lg text-rose-800 hover:bg-rose-50">
              <Trash2 className="w-4 h-4 mx-auto" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
