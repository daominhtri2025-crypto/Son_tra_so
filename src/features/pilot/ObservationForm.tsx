/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phiếu quan sát trước–sau của tình nguyện viên (Giai đoạn 1): chọn tổ → chọn học viên → chấm mức 0–3 theo 8 miền
 * (để trống = "chưa đánh giá", không ghi 0) và 4 câu tự tin thang 1–5. Mỗi phiếu có clientId nên bấm gửi lại không tạo trùng.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { ClipboardCheck } from 'lucide-react';

interface Group {
  id: number;
  name: string;
  isPilot?: boolean;
}

interface GroupLearner {
  id: string;
  code: string;
  fullName: string;
  persona: string | null;
  preCount: number;
  postCount: number;
}

interface Framework {
  areas: { code: string; name: string }[];
  levels: { level: number; name: string; description: string }[];
  confidenceItems: Record<string, string>;
}

const PERSONA_LABEL: Record<string, string> = {
  elder: 'Người cao tuổi',
  low_digital: 'Kém công nghệ',
  trader: 'Tiểu thương',
  parent: 'Phụ huynh',
  worker: 'Người lao động',
  student: 'Học sinh',
};

const field = 'w-full min-h-[44px] px-3 border-2 border-gray-400 rounded-xl bg-white';

function newClientId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `obs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const ObservationForm: React.FC = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState('');
  const [learners, setLearners] = useState<GroupLearner[]>([]);
  const [framework, setFramework] = useState<Framework | null>(null);
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [phase, setPhase] = useState<'pre' | 'post'>('pre');
  const [levels, setLevels] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [clientId, setClientId] = useState(newClientId);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const learner = useMemo(() => learners.find((l) => l.id === learnerId) ?? null, [learners, learnerId]);

  useEffect(() => {
    void apiClient.request<{ groups: Group[] }>({ method: 'GET', path: '/groups' }).then((res) => {
      if (res.status === 200) {
        setGroups(res.body.groups);
        if (res.body.groups.length === 1) setGroupId(String(res.body.groups[0].id));
      }
    });
    void apiClient.request<Framework>({ method: 'GET', path: '/competency' }).then((res) => res.status === 200 && setFramework(res.body));
  }, []);

  const loadLearners = async (id: string) => {
    if (!id) return setLearners([]);
    const res = await apiClient.request<{ learners: GroupLearner[] }>({ method: 'GET', path: `/volunteer/groups/${id}/learners` });
    if (res.status === 200) setLearners(res.body.learners);
  };

  useEffect(() => {
    setLearnerId(null);
    void loadLearners(groupId);
  }, [groupId]);

  const reset = () => {
    setLevels({});
    setConfidence({});
    setNote('');
    setClientId(newClientId());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnerId) return;
    setBusy(true);
    setMessage(null);
    const levelBody = Object.fromEntries(Object.entries(levels).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
    const confidenceBody = Object.fromEntries(Object.entries(confidence).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
    // Miền để trống nghĩa là "chưa đánh giá": gửi null để máy chủ lưu đúng (không ghi 0).
    for (const area of framework?.areas ?? []) {
      if (!(area.code in levelBody)) levelBody[area.code] = null as unknown as number;
    }
    const res = await apiClient.request({
      method: 'POST',
      path: '/volunteer/observations',
      body: { learner: learnerId, phase, levels: levelBody, confidence: confidenceBody, note: note || null, clientId },
    });
    setBusy(false);
    if (res.status === 201 || res.status === 200) {
      setMessage({ ok: true, text: `Đã lưu phiếu ${phase === 'pre' ? 'trước' : 'sau'} khóa học cho ${learner?.fullName}.` });
      reset();
      void loadLearners(groupId);
    } else setMessage({ ok: false, text: res.body.error || 'Không lưu được phiếu. Bấm gửi lại: phiếu không bị lưu trùng.' });
  };

  return (
    <section className="space-y-5">
      <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
        <ClipboardCheck className="w-5 h-5 text-emerald-800" aria-hidden="true" /> Phiếu quan sát trước – sau khóa học
      </h3>
      <label className="block max-w-md">
        <span className="block text-sm font-bold text-gray-900 mb-1">Tổ dân phố</span>
        <select className={field} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">— Chọn tổ —</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
              {g.isPilot ? ' (thí điểm)' : ''}
            </option>
          ))}
        </select>
      </label>

      {groupId && (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          <ul className="bg-white rounded-3xl border border-gray-200 p-3 space-y-1 max-h-[60vh] overflow-y-auto" aria-label="Học viên của tổ">
            {learners.length === 0 && <li className="p-3 text-gray-700">Tổ chưa có học viên. Tạo hồ sơ ở thẻ "Cấp thẻ học viên".</li>}
            {learners.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-current={l.id === learnerId}
                  onClick={() => {
                    setLearnerId(l.id);
                    setMessage(null);
                    setPhase(l.preCount === 0 ? 'pre' : 'post');
                  }}
                  className={`w-full text-left p-3 rounded-2xl border-2 ${l.id === learnerId ? 'border-emerald-800 bg-emerald-50' : 'border-transparent hover:bg-gray-50'}`}
                >
                  <span className="block font-bold text-gray-900">
                    {l.code} · {l.fullName}
                  </span>
                  <span className="block text-sm text-gray-800">
                    {l.persona ? PERSONA_LABEL[l.persona] : 'Chưa xếp nhóm'} · Trước: {l.preCount} · Sau: {l.postCount}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {learner && framework ? (
            <form onSubmit={submit} className="bg-white rounded-3xl border border-gray-200 p-5 space-y-5">
              <p className="font-black text-gray-900">{learner.fullName}</p>
              <fieldset className="flex gap-4">
                <legend className="sr-only">Lần đo</legend>
                {(['pre', 'post'] as const).map((p) => (
                  <label key={p} className="inline-flex items-center gap-2 font-bold text-gray-900">
                    <input type="radio" name="phase" className="w-5 h-5" checked={phase === p} onChange={() => setPhase(p)} />
                    {p === 'pre' ? 'Trước khóa học' : 'Sau khóa học'}
                  </label>
                ))}
              </fieldset>

              <div className="space-y-2">
                <h4 className="font-black text-gray-900">Mức năng lực theo miền (0–3)</h4>
                <p className="text-sm text-gray-800">
                  {framework.levels.map((l) => `${l.level} = ${l.name}`).join(' · ')}. Miền không quan sát được: để "Chưa đánh giá".
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {framework.areas.map((a) => (
                    <label key={a.code} className="block">
                      <span className="block text-sm font-bold text-gray-900 mb-1">
                        {a.code} · {a.name}
                      </span>
                      <select className={field} value={levels[a.code] ?? ''} onChange={(e) => setLevels({ ...levels, [a.code]: e.target.value })}>
                        <option value="">Chưa đánh giá</option>
                        {framework.levels.map((l) => (
                          <option key={l.level} value={l.level}>
                            {l.level} · {l.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-black text-gray-900">Mức tự tin của người học (1 = rất không tự tin … 5 = rất tự tin)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.entries(framework.confidenceItems).map(([code, label]) => (
                    <label key={code} className="block">
                      <span className="block text-sm font-bold text-gray-900 mb-1">{label}</span>
                      <select className={field} value={confidence[code] ?? ''} onChange={(e) => setConfidence({ ...confidence, [code]: e.target.value })}>
                        <option value="">Chưa hỏi</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="block text-sm font-bold text-gray-900 mb-1">Ghi chú (không ghi số căn cước, địa chỉ nhà)</span>
                <input className={field} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <button type="submit" disabled={busy} className="min-h-[48px] px-6 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-black">
                {busy ? 'Đang lưu…' : 'Lưu phiếu'}
              </button>
              {message && (
                <p role="status" className={`font-bold ${message.ok ? 'text-emerald-800' : 'text-rose-800'}`}>
                  {message.text}
                </p>
              )}
            </form>
          ) : (
            <p className="text-gray-700">Chọn một học viên ở bên trái để ghi phiếu.</p>
          )}
        </div>
      )}
    </section>
  );
};
