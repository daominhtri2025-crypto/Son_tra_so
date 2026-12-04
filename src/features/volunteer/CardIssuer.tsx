/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B2 — Tình nguyện viên cấp thẻ học viên tại tổ dân phố: tạo hồ sơ (không cần email), in thẻ QR + PIN,
 * tra cứu theo số điện thoại, cấp lại PIN nhanh, in thẻ mới hoặc thu hồi thẻ. PIN chỉ hiện một lần.
 */

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { apiClient } from '../../services/apiClient';
import { PATHS } from '../../shared/navigation';
import { IdCard, KeyRound, Printer, Search, ShieldOff, UserPlus } from 'lucide-react';
import { Skeleton } from '../../shared/ui/Skeleton';

interface Group {
  id: number;
  name: string;
}

export interface CardLearner {
  id: string;
  code: string;
  fullName: string;
  phoneMasked: string | null;
  groupId: number | null;
  groupName: string | null;
  activeCards: number;
  pinUpdatedAt: string | null;
}

/** Kết quả vừa cấp: PIN và/hoặc token thẻ chỉ có ở đây, đóng lại là không xem lại được. */
interface Issued {
  learner: CardLearner;
  pin?: string;
  cardToken?: string;
}

const inputClass = 'w-full min-h-[48px] px-3 text-base border-2 border-gray-400 rounded-xl focus:ring-2 focus:ring-ocean-600';
const buttonClass = 'min-h-[48px] px-4 rounded-xl font-bold flex items-center justify-center gap-2 disabled:bg-gray-400';

export const CardIssuer: React.FC = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [found, setFound] = useState<CardLearner | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ fullName: '', phone: '', groupId: '', persona: '', birthYearBand: '', priority: false, consent: false });
  const [lookupPhone, setLookupPhone] = useState('');

  useEffect(() => {
    apiClient.request<{ groups: Group[] }>({ method: 'GET', path: '/groups' }).then((res) => {
      if (res.status === 200) {
        setGroups(res.body.groups);
        if (res.body.groups.length === 1) setForm((f) => ({ ...f, groupId: String(res.body.groups[0].id) }));
      } else setError(res.body.error || 'Không tải được danh sách tổ dân phố.');
    });
  }, []);

  const run = async <T,>(work: () => Promise<{ status: number; body: T & { error?: string } }>, ok: (body: T) => void) => {
    setBusy(true);
    setError(null);
    const res = await work();
    setBusy(false);
    if (res.status === 200 || res.status === 201) ok(res.body);
    else setError(res.body.error || 'Thao tác không thành công.');
  };

  const createLearner = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () =>
        apiClient.request<Issued>({
          method: 'POST',
          path: '/volunteer/learners',
          body: {
            fullName: form.fullName,
            phone: form.phone || null,
            groupId: form.groupId ? Number(form.groupId) : null,
            persona: form.persona || null,
            birthYearBand: form.birthYearBand || null,
            priority: form.priority,
            consent: form.consent,
          },
        }),
      (body) => {
        setIssued(body);
        setFound(body.learner);
        setForm((f) => ({ ...f, fullName: '', phone: '', persona: '', birthYearBand: '', priority: false, consent: false }));
      }
    );
  };

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    setIssued(null);
    run(
      () => apiClient.request<{ learner: CardLearner }>({ method: 'GET', path: `/volunteer/learners?phone=${encodeURIComponent(lookupPhone)}` }),
      (body) => setFound(body.learner)
    );
  };

  const act = (method: 'POST' | 'DELETE', suffix: string, body?: object) =>
    found &&
    run(
      () => apiClient.request<Issued>({ method, path: `/volunteer/learners/${found.id}/${suffix}`, body }),
      (res) => {
        setFound(res.learner);
        setIssued(res.pin || res.cardToken ? res : null);
      }
    );

  if (groups.length === 0 && !error) {
    return <Skeleton label="Đang tải danh sách tổ dân phố…" />;
  }

  return (
    <div className="space-y-6">
      {groups.length === 0 && (
        <p className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-500 text-gray-900">
          Bạn chưa được giao tổ dân phố nào. Nhờ Quản trị viên giao tổ ở mục "Tổ dân phố" trước khi cấp thẻ.
        </p>
      )}
      {error && (
        <p role="alert" className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-700 text-rose-900 font-bold">
          {error}
        </p>
      )}

      {issued && <IssuedCard issued={issued} onClose={() => setIssued(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={createLearner} className="bg-white rounded-3xl border-2 border-gray-300 p-5 space-y-3">
          <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-ocean-800" aria-hidden="true" /> Tạo học viên mới và in thẻ
          </h3>
          <label className="block">
            <span className="block text-sm font-bold text-gray-800 mb-1">Họ và tên</span>
            <input className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={2} />
          </label>
          <label className="block">
            <span className="block text-sm font-bold text-gray-800 mb-1">Số điện thoại (không bắt buộc, để đăng nhập và tra cứu)</span>
            <input className={inputClass} inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="block">
            <span className="block text-sm font-bold text-gray-800 mb-1">Tổ dân phố</span>
            <select className={inputClass} value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })} required>
              <option value="">— Chọn tổ —</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-bold text-gray-800 mb-1">Nhóm đối tượng</span>
            <select className={inputClass} value={form.persona} onChange={(e) => setForm({ ...form, persona: e.target.value })}>
              <option value="">Chưa xếp nhóm</option>
              <option value="elder">Người cao tuổi</option>
              <option value="low_digital">Kém kỹ năng số (thu nhập thấp, khuyết tật nhẹ…)</option>
              <option value="trader">Tiểu thương, hộ kinh doanh</option>
              <option value="parent">Phụ huynh</option>
              <option value="worker">Người lao động</option>
              <option value="student">Học sinh</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-bold text-gray-800 mb-1">Khoảng năm sinh (không ghi ngày sinh)</span>
            <select className={inputClass} value={form.birthYearBand} onChange={(e) => setForm({ ...form, birthYearBand: e.target.value })}>
              <option value="">Không ghi</option>
              {['1930-1939', '1940-1949', '1950-1959', '1960-1969', '1970-1979', '1980-1989', '1990-1999', '2000-2009', '2010-2019'].map((band) => (
                <option key={band} value={band}>
                  {band}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-start gap-3 text-base text-gray-900">
            <input type="checkbox" className="w-6 h-6 mt-0.5 shrink-0" checked={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.checked })} />
            <span>Thuộc nhóm ưu tiên (người học tự chọn, hoặc ghi nhận trên phiếu giấy).</span>
          </label>
          <label className="flex items-start gap-3 text-base text-gray-900">
            <input
              type="checkbox"
              className="w-6 h-6 mt-0.5 shrink-0"
              checked={form.consent}
              onChange={(e) => setForm({ ...form, consent: e.target.checked })}
              required
            />
            <span>
              Tôi đã đọc cho người học nghe{' '}
              <a href={PATHS.privacy} target="_blank" rel="noreferrer" className="underline font-bold text-ocean-900">
                chính sách quyền riêng tư
              </a>{' '}
              và người học đồng ý.
            </span>
          </label>
          <button type="submit" disabled={busy} className={`${buttonClass} w-full bg-ocean-800 hover:bg-ocean-900 text-white`}>
            <IdCard className="w-5 h-5" aria-hidden="true" /> Tạo hồ sơ và cấp thẻ
          </button>
        </form>

        <div className="bg-white rounded-3xl border-2 border-gray-300 p-5 space-y-3">
          <form onSubmit={lookup} className="space-y-3">
            <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <Search className="w-5 h-5 text-ocean-800" aria-hidden="true" /> Tra cứu học viên bằng số điện thoại
            </h3>
            <div className="flex gap-2">
              <input className={inputClass} inputMode="tel" value={lookupPhone} onChange={(e) => setLookupPhone(e.target.value)} required placeholder="0905 123 456" />
              <button type="submit" disabled={busy} className={`${buttonClass} bg-ocean-800 hover:bg-ocean-900 text-white shrink-0`}>
                Tìm
              </button>
            </div>
          </form>

          {found && (
            <div className="rounded-2xl bg-gray-50 border-2 border-gray-300 p-4 space-y-3">
              <div>
                <p className="text-lg font-black text-gray-900">{found.fullName}</p>
                <p className="text-sm text-gray-800">
                  {found.code} · {found.groupName ?? 'Chưa có tổ'} · {found.phoneMasked ?? 'Không có SĐT'} · {found.activeCards} thẻ đang dùng
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => act('POST', 'pin')} className={`${buttonClass} bg-amber-400 hover:bg-amber-300 text-gray-950`}>
                  <KeyRound className="w-5 h-5" aria-hidden="true" /> Cấp lại PIN
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act('POST', 'cards', { revokeOld: false })}
                  className={`${buttonClass} bg-white border-2 border-ocean-800 text-ocean-900`}
                >
                  <Printer className="w-5 h-5" aria-hidden="true" /> In thêm thẻ
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act('POST', 'cards', { revokeOld: true })}
                  className={`${buttonClass} bg-white border-2 border-rose-700 text-rose-800`}
                >
                  <IdCard className="w-5 h-5" aria-hidden="true" /> Thu hồi thẻ cũ, in thẻ mới
                </button>
                <button
                  type="button"
                  disabled={busy || found.activeCards === 0}
                  onClick={() => act('DELETE', 'cards')}
                  className={`${buttonClass} bg-white border-2 border-rose-700 text-rose-800`}
                >
                  <ShieldOff className="w-5 h-5" aria-hidden="true" /> Thu hồi mọi thẻ (mất thẻ)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** PIN và thẻ vừa cấp; phần #print-card là thứ duy nhất được in (xem index.css). */
const IssuedCard: React.FC<{ issued: Issued; onClose: () => void }> = ({ issued, onClose }) => {
  const [qr, setQr] = useState<string | null>(null);
  const [printPin, setPrintPin] = useState(true);
  const loginUrl = issued.cardToken ? `${window.location.origin}${PATHS.cardLogin}#t=${issued.cardToken}` : null;

  useEffect(() => {
    if (loginUrl) QRCode.toDataURL(loginUrl, { margin: 1, width: 360, errorCorrectionLevel: 'M' }).then(setQr);
    else setQr(null);
  }, [loginUrl]);

  return (
    <section aria-label="Thẻ vừa cấp" className="bg-ocean-50 border-4 border-ocean-800 rounded-3xl p-5 space-y-4">
      <p className="text-base font-bold text-gray-900">
        Đọc to PIN cho người học và in thẻ ngay. Đóng khung này là không xem lại được PIN và mã QR.
      </p>
      {issued.pin && (
        <p className="text-gray-900">
          PIN mới: <span className="text-4xl font-black tracking-[0.3em]">{issued.pin}</span>
        </p>
      )}

      {loginUrl && (
        <div id="print-card" className="bg-white text-gray-950 border-2 border-gray-900 rounded-2xl p-4 w-full max-w-sm flex gap-4 items-center">
          {qr ? <img src={qr} alt="Mã QR đăng nhập" className="w-32 h-32 shrink-0" /> : <div className="w-32 h-32 bg-gray-100" />}
          <div className="space-y-1">
            <p className="text-sm font-black">SƠN TRÀ SỐ · Thẻ học viên</p>
            <p className="text-lg font-black leading-tight">{issued.learner.fullName}</p>
            <p className="text-sm">
              {issued.learner.code} · {issued.learner.groupName ?? ''}
            </p>
            {printPin && issued.pin && <p className="text-base font-black">PIN: {issued.pin}</p>}
            <p className="text-sm">Quét mã bằng camera điện thoại, rồi nhập PIN.</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        {loginUrl && (
          <>
            {issued.pin && (
              <label className="flex items-center gap-2 text-base text-gray-900">
                <input type="checkbox" className="w-5 h-5" checked={printPin} onChange={(e) => setPrintPin(e.target.checked)} /> In PIN lên thẻ
              </label>
            )}
            <button type="button" onClick={() => window.print()} className={`${buttonClass} bg-ocean-800 hover:bg-ocean-900 text-white`}>
              <Printer className="w-5 h-5" aria-hidden="true" /> In thẻ
            </button>
          </>
        )}
        <button type="button" onClick={onClose} className={`${buttonClass} bg-white border-2 border-gray-700 text-gray-900`}>
          Đã xong, đóng lại
        </button>
      </div>
    </section>
  );
};
