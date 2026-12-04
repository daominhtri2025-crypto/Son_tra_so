/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Biên tập và thẩm định (Quản trị viên / điều phối viên nội dung):
 * nháp → đã kiểm tra → gửi thẩm định → đã duyệt → đăng; đến hạn rà soát sau 6 tháng.
 * Mỗi cơ quan duyệt theo một trong hai cách: tự duyệt trên web, hoặc điều phối viên xác nhận thay kèm minh chứng.
 */

import React, { useState } from 'react';
import { Lesson, LessonLevel, LessonVariant } from '../../types';
import { AREAS } from '../../data/areas';
import { apiClient } from '../../services/apiClient';
import { formatDate, ORG_LABEL, ReviewRequest, reviewOutcome, STATUS_FLOW, STATUS_LABEL, STATUS_STYLE } from './model';
import { VariantEditor } from './VariantEditor';
import { MediaHub } from './MediaHub';
import { UnconfirmedNotice } from './UnconfirmedNotice';
import { useLessonStatusRefresh } from './useLessonStatusRefresh';
import { FileCheck2, FlaskConical, Send, ShieldCheck, RefreshCw, Upload, UserPlus } from 'lucide-react';
import { PasswordInput } from '../../shared/ui/PasswordInput';
import { BusyButton, useBusy } from '../../shared/ui/busy';
import { Pagination, usePagination } from '../../shared/ui/Pagination';

interface EditorialAdminProps {
  lessons: Lesson[];
  onLessonChanged: (lesson: Lesson) => void;
}

const field = 'w-full min-h-[44px] px-3 py-2 border border-slate-500 rounded-xl';
const button = 'min-h-[44px] px-4 rounded-xl font-bold flex items-center gap-2 disabled:bg-gray-300 disabled:text-gray-700 disabled:border-gray-400 disabled:cursor-not-allowed';

export const EditorialAdmin: React.FC<EditorialAdminProps> = ({ lessons, onLessonChanged }) => {
  const active = lessons.filter((l) => !l.deleted_at).sort((a, b) => a.lesson - b.lesson);
  const [selectedNo, setSelectedNo] = useState<number | null>(active[0]?.lesson ?? null);
  const { requests, refresh, waiting } = useLessonStatusRefresh(lessons, onLessonChanged);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const lesson = active.find((l) => l.lesson === selectedNo) ?? null;
  const paged = usePagination(active, 8);

  const act = async (path: string, ok: string, method: 'POST' | 'PUT' = 'POST', body: object = {}): Promise<string | null> => {
    setMessage(null);
    const res = await apiClient.request<{ lesson: Lesson }>({ method, path, body });
    if (res.status === 200) {
      onLessonChanged(res.body.lesson);
      setMessage({ ok: true, text: ok });
      void refresh();
      return null;
    }
    const err = res.body.error || 'Thao tác không thành công.';
    setMessage({ ok: false, text: err });
    return err;
  };

  const due = active.filter((l) => l.status === 'needs_update').length;

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-2">
        <h3 className="text-lg font-black text-gray-900">Quy trình biên tập và thẩm định</h3>
        <p className="text-sm text-gray-800">
          Người học chỉ thấy phiên bản đã đăng. Sửa bài sau khi đăng tạo bản nháp mới; bản đang đăng giữ nguyên cho tới khi bản mới được
          duyệt và đăng lại.
          {waiting && ' Đang có bài chờ thẩm định: trạng thái tự cập nhật sau vài giây, không cần tải lại trang.'}
          {due > 0 && <strong className="text-rose-800"> Có {due} bài đến hạn rà soát 6 tháng.</strong>}
        </p>
        {message && (
          <p role="status" className={`font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
            {message.text}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
        <div role="group" aria-label="Danh sách bài" className="bg-white rounded-3xl border border-slate-200 p-3 space-y-1">
          {paged.items.map((l) => (
            <button
              key={l.lesson}
              type="button"
              onClick={() => setSelectedNo(l.lesson)}
              aria-current={l.lesson === selectedNo}
              className={`w-full text-left p-3 rounded-2xl border-2 ${l.lesson === selectedNo ? 'border-marine-800 bg-marine-50' : 'border-transparent hover:bg-gray-50'}`}
            >
              <span className="block font-bold text-gray-900">
                #{l.lesson} {l.title}
              </span>
              {l.status && <span className={`inline-block mt-1 px-2 py-0.5 rounded-lg border text-sm font-bold ${STATUS_STYLE[l.status]}`}>{STATUS_LABEL[l.status]}</span>}
            </button>
          ))}
          <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} label="bài biên tập" compact />
        </div>

        {lesson && lesson.status ? (
          <div key={lesson.lesson} className="space-y-6">
            <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-xl font-black text-gray-900">
                #{lesson.lesson} {lesson.title}
              </h3>
              <ol className="flex flex-wrap gap-2" aria-label="Trạng thái quy trình">
                {STATUS_FLOW.map((s) => (
                  <li
                    key={s}
                    aria-current={lesson.status === s}
                    className={`px-3 py-1 rounded-full border-2 text-sm font-bold ${lesson.status === s ? STATUS_STYLE[s] : 'border-gray-300 text-gray-700'}`}
                  >
                    {STATUS_LABEL[s]}
                  </li>
                ))}
                {lesson.status === 'needs_update' && <li className={`px-3 py-1 rounded-full border-2 text-sm font-bold ${STATUS_STYLE.needs_update}`}>{STATUS_LABEL.needs_update}</li>}
              </ol>
              <p className="text-sm text-gray-800">
                Đang đăng: {lesson.published_version_id ? `phiên bản ${lesson.published_version_id} (từ ${formatDate(lesson.published_at)})` : 'chưa có'} · Rà soát
                lần cuối: {formatDate(lesson.last_reviewed_at)} · Hạn rà soát: {formatDate(lesson.review_due_at)}
              </p>
              <UnconfirmedNotice lesson={lesson} />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={lesson.status !== 'draft'}
                  onClick={() => act(`/admin/lessons/${lesson.lesson}/tested`, 'Đã đánh dấu: bài đã được kiểm tra với người dân.')}
                  className={`${button} border-2 border-sky-700 text-sky-900 bg-white`}
                >
                  <FlaskConical className="w-4 h-4" aria-hidden="true" /> Đã thử với người dân
                </button>
                <button
                  type="button"
                  disabled={lesson.status !== 'tested' && lesson.status !== 'needs_update'}
                  onClick={() => act(`/admin/lessons/${lesson.lesson}/submit-review`, 'Đã chụp phiên bản và gửi các cơ quan thẩm định.')}
                  className={`${button} bg-amber-400 text-gray-950`}
                >
                  <Send className="w-4 h-4" aria-hidden="true" /> Gửi thẩm định
                </button>
                <button
                  type="button"
                  disabled={lesson.status !== 'approved'}
                  onClick={() => act(`/admin/lessons/${lesson.lesson}/publish`, 'Đã đăng phiên bản đã duyệt cho người học.')}
                  className={`${button} bg-ocean-800 text-white`}
                >
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" /> Đăng bài
                </button>
                <button type="button" onClick={() => void refresh()} className={`${button} border border-slate-500 text-gray-900 bg-white`}>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" /> Cập nhật trạng thái
                </button>
              </div>
            </section>

            <MetaPanel lesson={lesson} onSave={(body) => act(`/admin/lessons/${lesson.lesson}/meta`, 'Đã lưu phân loại bài.', 'PUT', body)} />

            <ReviewPanel
              requests={requests.filter((r) => r.lesson === lesson.lesson && r.versionId === lesson.review_version_id)}
              onDone={(text) => {
                setMessage({ ok: true, text });
                // Trạng thái bài có thể đổi (đã duyệt / về nháp): tải lại ngay để hiện nút "Đăng bài".
                void refresh();
              }}
            />

            <section className="bg-white rounded-3xl border border-slate-200 p-5">
              <VariantEditor
                key={`${lesson.lesson}-${lesson.updated}`}
                initial={(lesson.variants ?? {}) as Partial<Record<LessonLevel, LessonVariant>>}
                body={lesson.body}
                lessonNo={lesson.lesson}
                onSave={(variants) => act(`/admin/lessons/${lesson.lesson}/variants`, 'Đã lưu bản nháp 2 mức trình bày.', 'PUT', variants)}
              />
            </section>
          </div>
        ) : (
          <p className="text-gray-700">Chọn một bài ở bên trái.</p>
        )}
      </div>

      <MediaHub canReplace />

      <ReviewerAccountForm />
    </div>
  );
};

/** Phân loại bài: miền năng lực M0–M7 và thẻ thẩm định đặc thù (bài y tế do Trạm y tế phường duyệt). */
const MetaPanel: React.FC<{ lesson: Lesson; onSave: (body: object) => Promise<string | null> }> = ({ lesson, onSave }) => {
  const [area, setArea] = useState(lesson.area_code ?? '');
  const [tag, setTag] = useState(lesson.review_tag ?? '');
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
      <h4 className="font-black text-gray-900">Phân loại bài</h4>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <label className="block">
          <span className="block text-sm font-bold text-gray-900 mb-1">Miền năng lực</span>
          <select className={field} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Chưa gán</option>
            {AREAS.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code}: {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-sm font-bold text-gray-900 mb-1">Cơ quan thẩm định đặc thù</span>
          <select className={field} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Theo nhóm bài</option>
            <option value="health">Bài y tế → Trạm y tế phường</option>
          </select>
        </label>
        <button
          type="button"
          onClick={async () => setError(await onSave({ area_code: area || null, review_tag: tag || null }))}
          className={`${button} bg-marine-800 text-white justify-center`}
        >
          Lưu phân loại
        </button>
      </div>
      <p className="text-sm text-gray-800">Đối tượng: {lesson.audience === 'volunteer' ? 'tình nguyện viên (khóa nòng cốt)' : 'người dân'}.</p>
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
};

/** Các yêu cầu thẩm định của phiên bản đang gửi, kèm form "Xác nhận thay" cho từng cơ quan. */
const ReviewPanel: React.FC<{ requests: ReviewRequest[]; onDone: (text: string) => void }> = ({ requests, onDone }) => {
  const [proxyFor, setProxyFor] = useState<number | null>(null);
  if (requests.length === 0) return null;
  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
      <h4 className="font-black text-gray-900 flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-ocean-800" aria-hidden="true" /> Thẩm định phiên bản {requests[0].versionId}
      </h4>
      <ul className="space-y-3">
        {requests.map((r) => (
          <li key={r.id} className="border border-slate-200 rounded-2xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-gray-900">
                <strong>{r.orgLabel}</strong> · {reviewOutcome(r)}
                {r.method === 'self' && ' (tự duyệt trên web)'}
                {r.method === 'proxy' && r.evidence && ` (xác nhận thay: ${r.evidence.reviewerName}, ${r.evidence.orgName}, ${r.evidence.date})`}
              </span>
              {r.status === 'pending' && (
                <button type="button" onClick={() => setProxyFor(proxyFor === r.id ? null : r.id)} className={`${button} border border-marine-700 text-marine-900 bg-white`}>
                  Xác nhận thay
                </button>
              )}
            </div>
            {r.note && r.method !== 'admin' && <p className="text-sm text-gray-800">Ghi chú: {r.note}</p>}
            {r.evidence && (
              <a href={r.evidence.fileUrl} target="_blank" rel="noreferrer" className="text-sm font-bold text-marine-900 underline">
                Xem văn bản xác nhận
              </a>
            )}
            {proxyFor === r.id && (
              <ProxyForm
                request={r}
                onDone={(text) => {
                  setProxyFor(null);
                  onDone(text);
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const ProxyForm: React.FC<{ request: ReviewRequest; onDone: (text: string) => void }> = ({ request, onDone }) => {
  const [form, setForm] = useState({ orgName: ORG_LABEL[request.org] ?? '', reviewerName: '', date: new Date().toISOString().slice(0, 10), note: '' });
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    const res = await apiClient.uploadMedia('evidence', file, file.name);
    setBusy(false);
    if (res.status === 201) setFileUrl(res.body.url);
    else setError(res.body.error || 'Tải minh chứng lên thất bại.');
  };

  const submit = async (decision: 'approved' | 'changes_requested') => {
    setBusy(true);
    setError(null);
    const res = await apiClient.request<{ request: ReviewRequest }>({
      method: 'POST',
      path: `/admin/reviews/${request.id}/proxy`,
      body: {
        decision,
        note: form.note || null,
        evidence: { orgName: form.orgName, reviewerName: form.reviewerName, date: form.date, fileUrl: fileUrl ?? '' },
      },
    });
    setBusy(false);
    if (res.status === 200) onDone(decision === 'approved' ? `Đã ghi nhận ${request.orgLabel} duyệt (xác nhận thay).` : 'Đã ghi nhận yêu cầu sửa.');
    else setError(res.body.error || 'Không ghi nhận được.');
  };

  return (
    <div className="bg-marine-50 border border-marine-700 rounded-2xl p-4 space-y-3">
      <p className="text-sm text-gray-900">
        Chỉ dùng khi cơ quan đã duyệt ngoài hệ thống (văn bản, ảnh chụp xác nhận). Thao tác được ghi nhật ký kiểm toán và gắn đúng phiên bản{' '}
        {request.versionId}.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block">
          <span className="block text-sm font-bold mb-1">Tên cơ quan</span>
          <input className={field} value={form.orgName} onChange={(e) => setForm({ ...form, orgName: e.target.value })} />
        </label>
        <label className="block">
          <span className="block text-sm font-bold mb-1">Người duyệt</span>
          <input className={field} value={form.reviewerName} onChange={(e) => setForm({ ...form, reviewerName: e.target.value })} />
        </label>
        <label className="block">
          <span className="block text-sm font-bold mb-1">Ngày duyệt</span>
          <input type="date" className={field} value={form.date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </label>
      </div>
      <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-marine-700 text-marine-900 font-bold cursor-pointer bg-white">
        <Upload className="w-4 h-4" aria-hidden="true" /> {fileUrl ? 'Đã tải minh chứng, đổi tệp' : 'Tải văn bản/ảnh xác nhận (PDF, JPG, PNG)'}
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      <label className="block">
        <span className="block text-sm font-bold mb-1">Ghi chú (bắt buộc khi yêu cầu sửa)</span>
        <input className={field} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy || !fileUrl} onClick={() => submit('approved')} className={`${button} bg-ocean-800 text-white`}>
          Ghi nhận đã duyệt
        </button>
        <button type="button" disabled={busy} onClick={() => submit('changes_requested')} className={`${button} border-2 border-rose-700 text-rose-800 bg-white`}>
          Ghi nhận yêu cầu sửa
        </button>
      </div>
      {error && (
        <p role="alert" className="font-bold text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
};

/** Tạo tài khoản cho người thẩm định của từng cơ quan (tự đăng nhập để duyệt). */
const ReviewerAccountForm: React.FC = () => {
  const [form, setForm] = useState({ email: '', fullName: '', initialPassword: '', org: 'police' });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [creating, submit] = useBusy(async (e: React.FormEvent) => {
    const res = await apiClient.request({ method: 'POST', path: '/admin/reviewers', body: form });
    if (res.status === 201) {
      setMessage({ ok: true, text: `Đã tạo tài khoản thẩm định cho ${form.fullName}. Người này phải đổi mật khẩu ở lần đăng nhập đầu.` });
      setForm({ email: '', fullName: '', initialPassword: '', org: form.org });
    } else setMessage({ ok: false, text: res.body.error || 'Không tạo được tài khoản.' });
  });

  return (
    <form onSubmit={submit} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
      <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
        <UserPlus className="w-5 h-5 text-marine-800" aria-hidden="true" /> Tài khoản người thẩm định
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <input className={field} placeholder="Họ tên" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className={field} placeholder="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <PasswordInput
          className={field}
          placeholder="Mật khẩu tạm (≥ 10 ký tự)"
          required
          minLength={10}
          value={form.initialPassword}
          onChange={(e) => setForm({ ...form, initialPassword: e.target.value })}
        />
        <select className={field} value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} aria-label="Cơ quan">
          {Object.entries(ORG_LABEL).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <BusyButton busy={creating} busyLabel="Đang tạo…" className={`${button} bg-marine-800 text-white`}>
        Tạo tài khoản
      </BusyButton>
      {message && (
        <p role="status" className={`font-bold ${message.ok ? 'text-ocean-800' : 'text-rose-800'}`}>
          {message.text}
        </p>
      )}
    </form>
  );
};
