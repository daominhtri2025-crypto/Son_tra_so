/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Quản trị tổ dân phố: tạo tổ, giao tình nguyện viên phụ trách (phạm vi cấp thẻ và tra cứu học viên).
 * Quản trị viên cũng cấp thẻ được cho mọi tổ ngay bên dưới.
 */

import React, { useEffect, useState } from 'react';
import { Account } from '../../types';
import { apiClient } from '../../services/apiClient';
import { CardIssuer } from '../volunteer/CardIssuer';
import { MapPinned, Plus, Save } from 'lucide-react';
import { BusyButton, useBusy } from '../../shared/ui/busy';
import { Pagination, usePagination } from '../../shared/ui/Pagination';

interface Group {
  id: number;
  name: string;
  isPilot?: boolean;
  volunteerIds: string[];
}

export const GroupsAdmin: React.FC<{ accounts: Account[] }> = ({ accounts }) => {
  const volunteers = accounts.filter((a) => a.role === 'volunteer' && a.active === 1);
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const paged = usePagination(groups, 5);

  const load = async () => {
    const res = await apiClient.request<{ groups: Group[] }>({ method: 'GET', path: '/groups' });
    if (res.status === 200) setGroups(res.body.groups);
  };

  useEffect(() => {
    void load();
  }, []);

  const [creating, create] = useBusy(async (e: React.FormEvent) => {
    const res = await apiClient.request<{ group: Group }>({ method: 'POST', path: '/admin/groups', body: { name } });
    if (res.status === 201) {
      setGroups((prev) => [...prev, res.body.group].sort((a, b) => a.name.localeCompare(b.name, 'vi')));
      setName('');
      setMessage({ ok: true, text: `Đã thêm ${res.body.group.name}.` });
    } else setMessage({ ok: false, text: res.body.error || 'Không thêm được tổ dân phố.' });
  });

  const save = async (group: Group) => {
    const res = await apiClient.request<{ group: Group }>({
      method: 'PUT',
      path: `/admin/groups/${group.id}/volunteers`,
      body: { volunteerIds: group.volunteerIds },
    });
    setMessage(res.status === 200 ? { ok: true, text: `Đã lưu phân công cho ${group.name}.` } : { ok: false, text: res.body.error || 'Không lưu được.' });
  };

  const setPilot = async (group: Group, isPilot: boolean) => {
    const res = await apiClient.request({ method: 'PUT', path: `/admin/groups/${group.id}/pilot`, body: { isPilot } });
    if (res.status === 200) setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, isPilot } : g)));
    else setMessage({ ok: false, text: res.body.error || 'Không đổi được trạng thái thí điểm.' });
  };

  const toggle = (groupId: number, volunteerId: string) =>
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, volunteerIds: g.volunteerIds.includes(volunteerId) ? g.volunteerIds.filter((v) => v !== volunteerId) : [...g.volunteerIds, volunteerId] }
          : g
      )
    );

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
        <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <MapPinned className="w-5 h-5 text-marine-800" aria-hidden="true" /> Tổ dân phố và tình nguyện viên phụ trách
        </h3>
        <form onSubmit={create} className="flex flex-col sm:flex-row gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Tổ 12 Thọ Quang"
            required
            minLength={2}
            className="flex-1 min-h-[44px] px-3 border border-slate-500 rounded-xl"
          />
          <BusyButton busy={creating} busyLabel="Đang thêm…" className="min-h-[44px] px-4 rounded-xl bg-marine-800 hover:bg-marine-900 text-white font-bold flex items-center gap-2">
            <Plus className="w-4 h-4" aria-hidden="true" /> Thêm tổ
          </BusyButton>
        </form>
        {message && (
          <p role="status" className={`font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
            {message.text}
          </p>
        )}
        {groups.length === 0 ? (
          <p className="text-gray-700">Chưa có tổ dân phố nào.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {paged.items.map((g) => (
              <li key={g.id} className="py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-gray-900">{g.name}</span>
                  <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-900">
                    <input type="checkbox" className="w-5 h-5" checked={g.isPilot === true} onChange={(e) => setPilot(g, e.target.checked)} /> Tổ thí điểm Giai đoạn 1
                  </label>
                  <button
                    type="button"
                    onClick={() => save(g)}
                    className="min-h-[40px] px-3 rounded-xl border border-marine-700 text-marine-900 font-bold flex items-center gap-1"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" /> Lưu
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {volunteers.length === 0 && <span className="text-sm text-gray-700">Chưa có tình nguyện viên đang hoạt động.</span>}
                  {volunteers.map((v) => (
                    <label key={v.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 text-sm text-gray-900">
                      <input type="checkbox" checked={g.volunteerIds.includes(v.id)} onChange={() => toggle(g.id, v.id)} />
                      {v.full_name}
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="tổ dân phố" />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-black text-gray-900">Cấp thẻ học viên (mọi tổ)</h3>
        <CardIssuer key={groups.length} />
      </section>
    </div>
  );
};
