/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * In bộ thẻ QR + PIN hàng loạt theo tổ dân phố. Mỗi học viên được cấp thẻ MỚI kèm PIN MỚI (PIN cũ chỉ lưu dạng băm
 * nên không in lại được). Bộ thẻ chỉ hiện một lần: in ngay khổ A4, 10 thẻ mỗi trang, rồi đóng lại.
 */

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { apiClient } from '../../services/apiClient';
import { PATHS } from '../../shared/navigation';
import { documentHeader, esc, printA4 } from '../../shared/print/printA4';
import { Printer } from 'lucide-react';

interface Group {
  id: number;
  name: string;
}

interface GroupLearner {
  id: string;
  code: string;
  fullName: string;
}

interface IssuedCard {
  learner: { id: string; code: string; fullName: string; groupName: string | null };
  pin: string;
  cardToken: string;
}

const CARDS_CSS = `<style>
  .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
  .card { border: 1px dashed #000; padding: 3mm; display: flex; gap: 3mm; align-items: center; page-break-inside: avoid; height: 50mm; }
  .card img { width: 32mm; height: 32mm; }
  .card .brand { font-size: 9pt; font-weight: bold; }
  .card .name { font-size: 12pt; font-weight: bold; line-height: 1.15; }
  .card .pin { font-size: 13pt; font-weight: bold; letter-spacing: 1px; }
  .card .hint { font-size: 8pt; }
</style>`;

async function cardsHtml(cards: IssuedCard[], printPin: boolean): Promise<string> {
  const items = await Promise.all(
    cards.map(async (c) => {
      const url = `${window.location.origin}${PATHS.cardLogin}#t=${c.cardToken}`;
      const qr = await QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: 'M' });
      return `<div class="card"><img src="${qr}" alt="Mã QR đăng nhập">
        <div><div class="brand">SƠN TRÀ SỐ · Thẻ học viên</div><div class="name">${esc(c.learner.fullName)}</div>
        <div class="hint">${esc(c.learner.code)} · ${esc(c.learner.groupName ?? '')}</div>
        ${printPin ? `<div class="pin">PIN: ${esc(c.pin)}</div>` : ''}
        <div class="hint">Quét mã bằng camera, rồi nhập PIN.</div></div></div>`;
    })
  );
  return `${documentHeader('TỔ HỖ TRỢ CHUYỂN ĐỔI SỐ')}${CARDS_CSS}<h1>Bộ thẻ học viên ${esc(cards[0]?.learner.groupName ?? '')}</h1>
    <p class="sub">${cards.length} thẻ · Cắt theo nét đứt · Giao tận tay từng người, không gửi PIN qua Zalo</p><div class="cards">${items.join('')}</div>`;
}

export const BatchCards: React.FC = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState('');
  const [learners, setLearners] = useState<GroupLearner[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [revokeOld, setRevokeOld] = useState(true);
  const [printPin, setPrintPin] = useState(true);
  const [issued, setIssued] = useState<IssuedCard[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void apiClient.request<{ groups: Group[] }>({ method: 'GET', path: '/groups' }).then((res) => {
      if (res.status === 200) {
        setGroups(res.body.groups);
        if (res.body.groups.length === 1) setGroupId(String(res.body.groups[0].id));
      }
    });
  }, []);

  useEffect(() => {
    setIssued(null);
    setSelected(new Set());
    if (!groupId) return setLearners([]);
    void apiClient.request<{ learners: GroupLearner[] }>({ method: 'GET', path: `/volunteer/groups/${groupId}/learners` }).then((res) => {
      if (res.status === 200) {
        setLearners(res.body.learners);
        setSelected(new Set(res.body.learners.map((l) => l.id)));
      }
    });
  }, [groupId]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const issue = async () => {
    setBusy(true);
    setMessage(null);
    const res = await apiClient.request<{ cards: IssuedCard[] }>({
      method: 'POST',
      path: `/volunteer/groups/${groupId}/cards`,
      body: { learnerIds: [...selected], revokeOld },
    });
    setBusy(false);
    if (res.status === 201) {
      setIssued(res.body.cards);
      setMessage({ ok: true, text: `Đã cấp ${res.body.cards.length} thẻ mới kèm PIN mới. Thẻ và PIN cũ của những người này không còn dùng được.` });
    } else setMessage({ ok: false, text: res.body.error || 'Không cấp được thẻ.' });
  };

  const print = async () => {
    if (!issued) return;
    const ok = printA4('Bộ thẻ học viên', await cardsHtml(issued, printPin));
    if (!ok) setMessage({ ok: false, text: 'Trình duyệt chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi bấm In lại.' });
  };

  return (
    <section className="space-y-4">
      <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
        <Printer className="w-5 h-5 text-emerald-800" aria-hidden="true" /> In bộ thẻ QR + PIN hàng loạt theo tổ
      </h3>
      <label className="block max-w-md">
        <span className="block text-sm font-bold text-gray-900 mb-1">Tổ dân phố</span>
        <select className="w-full min-h-[44px] px-3 border-2 border-gray-400 rounded-xl bg-white" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">— Chọn tổ —</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>

      {groupId && !issued && (
        <div className="bg-white rounded-3xl border border-gray-200 p-5 space-y-3">
          <p className="text-sm text-gray-800">
            Mỗi người được cấp <strong>thẻ mới và PIN mới</strong>. PIN cũ hết hiệu lực. Chọn đúng những người cần in.
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setSelected(new Set(learners.map((l) => l.id)))} className="min-h-[40px] px-3 rounded-xl border-2 border-gray-600 font-bold">
              Chọn tất cả
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className="min-h-[40px] px-3 rounded-xl border-2 border-gray-600 font-bold">
              Bỏ chọn
            </button>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1 max-h-[40vh] overflow-y-auto">
            {learners.length === 0 && <li className="text-gray-700">Tổ chưa có học viên.</li>}
            {learners.map((l) => (
              <li key={l.id}>
                <label className="flex items-center gap-2 p-2 rounded-xl hover:bg-gray-50 text-gray-900">
                  <input type="checkbox" className="w-5 h-5" checked={selected.has(l.id)} onChange={() => toggle(l.id)} />
                  {l.code} · {l.fullName}
                </label>
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-gray-900">
            <input type="checkbox" className="w-5 h-5" checked={revokeOld} onChange={(e) => setRevokeOld(e.target.checked)} /> Thu hồi các thẻ cũ
          </label>
          <button
            type="button"
            disabled={busy || selected.size === 0}
            onClick={issue}
            className="min-h-[48px] px-6 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:bg-gray-400 text-white font-black"
          >
            {busy ? 'Đang cấp…' : `Cấp thẻ cho ${selected.size} người`}
          </button>
        </div>
      )}

      {issued && (
        <div className="bg-emerald-50 border-4 border-emerald-800 rounded-3xl p-5 space-y-3">
          <p className="font-bold text-gray-900">Đã cấp {issued.length} thẻ. Đóng khung này là không xem lại được PIN và mã QR.</p>
          <label className="flex items-center gap-2 text-gray-900">
            <input type="checkbox" className="w-5 h-5" checked={printPin} onChange={(e) => setPrintPin(e.target.checked)} /> In PIN lên thẻ
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={print} className="min-h-[48px] px-6 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-black flex items-center gap-2">
              <Printer className="w-5 h-5" aria-hidden="true" /> In bộ thẻ (A4)
            </button>
            <button type="button" onClick={() => setIssued(null)} className="min-h-[48px] px-6 rounded-xl border-2 border-gray-700 bg-white font-bold">
              Đã in xong, đóng lại
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className={`font-bold ${message.ok ? 'text-emerald-800' : 'text-rose-800'}`}>
          {message.text}
        </p>
      )}
    </section>
  );
};
