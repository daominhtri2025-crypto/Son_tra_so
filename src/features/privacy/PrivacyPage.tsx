/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B10 — Quyền riêng tư (/quyen-rieng-tu): chính sách bằng lời dễ hiểu; người học đã đăng nhập xem, tải về
 * và xóa dữ liệu của mình. Xóa thì dữ liệu định danh mất ngay, số liệu tổng hợp ẩn danh được giữ lại.
 */

import React, { useState } from 'react';
import { UserContext } from '../../types';
import { apiClient } from '../../services/apiClient';
import { navigate, PATHS } from '../../shared/navigation';
import { Download, Eye, Home, ShieldCheck, Trash2 } from 'lucide-react';

interface PrivacyPageProps {
  currentUser: UserContext | null;
  onOpenLogin: () => void;
  onDeleted: (message: string) => void;
}

const POLICY: { title: string; body: string }[] = [
  {
    title: 'Chúng tôi giữ những gì?',
    body: 'Họ tên, số điện thoại hoặc email (nếu có), tổ dân phố, bài đã học, kết quả trắc nghiệm và phiếu quan sát do tình nguyện viên ghi.',
  },
  {
    title: 'Để làm gì?',
    body: 'Để bác học tiếp đúng chỗ đang học, để tình nguyện viên hỗ trợ đúng người, và để phường biết bao nhiêu người đã biết dùng dịch vụ số.',
  },
  {
    title: 'Ai được xem?',
    body: 'Bác xem được toàn bộ dữ liệu của mình. Tình nguyện viên chỉ thấy người học trong tổ mình phụ trách. Báo cáo của phường chỉ có số liệu tổng hợp, không có tên.',
  },
  {
    title: 'Có bán hay gửi cho ai khác không?',
    body: 'Không. Dữ liệu không bán, không gửi cho doanh nghiệp, không dùng để quảng cáo.',
  },
  {
    title: 'Khi chưa đăng nhập',
    body: 'Bài đã học được ghi tạm trên chính điện thoại này. Khi bác đăng nhập, phần đó được chuyển vào tài khoản rồi xóa khỏi máy.',
  },
  {
    title: 'Khi hỏi trợ lý Sơn Trà Số',
    body: 'Trợ lý trả lời tự động ngay trên máy chủ của dự án, không gửi câu hỏi ra ngoài. Không lưu ai hỏi. Chỉ giữ chữ của câu chưa trả lời được (đã che số điện thoại, mã OTP, số thẻ, email) để bổ sung bài học, và xóa sau 90 ngày. Bác đừng gõ mã OTP, mật khẩu vào đó.',
  },
  {
    title: 'Bác có quyền gì?',
    body: 'Xem, tải về và xóa dữ liệu của mình bất cứ lúc nào ngay trên trang này. Nếu cần giúp, hãy nhờ tình nguyện viên của tổ.',
  },
];

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ currentUser, onOpenLogin, onDeleted }) => {
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = async (): Promise<unknown> => {
    setError(null);
    const res = await apiClient.request<{ data: unknown }>({ method: 'GET', path: '/me/data' });
    if (res.status !== 200) {
      setError(res.body.error || 'Không tải được dữ liệu.');
      return null;
    }
    setData(res.body.data);
    return res.body.data;
  };

  const download = async () => {
    const payload = data ?? (await loadData());
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'du-lieu-cua-toi-son-tra-so.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await apiClient.request<{ message: string }>({ method: 'POST', path: '/me/delete', body: { confirm } });
    setBusy(false);
    if (res.status === 200) onDeleted(res.body.message);
    else setError(res.body.error || 'Không xóa được dữ liệu.');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-lg">
      <div className="bg-white rounded-3xl border-4 border-ocean-800 p-6 space-y-2">
        <h2 className="text-3xl font-black text-gray-900 flex items-center gap-3">
          <ShieldCheck className="w-9 h-9 text-ocean-800 shrink-0" aria-hidden="true" /> Quyền riêng tư
        </h2>
        <p className="text-gray-800">Nói ngắn gọn: dữ liệu của bác chỉ dùng để giúp bác học, và bác có thể xóa bất cứ lúc nào.</p>
      </div>

      <dl className="bg-white rounded-3xl border-4 border-gray-300 p-6 space-y-5">
        {POLICY.map((item) => (
          <div key={item.title}>
            <dt className="text-xl font-black text-gray-900">{item.title}</dt>
            <dd className="text-lg text-gray-800 mt-1">{item.body}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="my-data" className="bg-white rounded-3xl border-4 border-gray-300 p-6 space-y-4">
        <h3 id="my-data" className="text-2xl font-black text-gray-900">
          Dữ liệu của tôi
        </h3>
        {!currentUser ? (
          <>
            <p className="text-gray-800">Đăng nhập để xem, tải về hoặc xóa dữ liệu của bác.</p>
            <button type="button" onClick={onOpenLogin} className="min-h-[56px] px-6 rounded-2xl bg-ocean-800 hover:bg-ocean-900 text-white font-black">
              Đăng nhập
            </button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={loadData}
                className="min-h-[64px] rounded-2xl border-4 border-ocean-800 text-ocean-900 bg-white hover:bg-ocean-50 font-black flex items-center justify-center gap-2"
              >
                <Eye className="w-6 h-6" aria-hidden="true" /> Xem dữ liệu
              </button>
              <button
                type="button"
                onClick={download}
                className="min-h-[64px] rounded-2xl bg-ocean-800 hover:bg-ocean-900 text-white font-black flex items-center justify-center gap-2"
              >
                <Download className="w-6 h-6" aria-hidden="true" /> Tải về máy
              </button>
            </div>
            {data !== null && <DataSummary data={data as ExportData} />}

            {currentUser.role === 'learner' && (
              <form onSubmit={remove} className="border-t-4 border-gray-200 pt-4 space-y-3">
                <h4 className="text-xl font-black text-rose-800">Xóa tài khoản và dữ liệu</h4>
                <p className="text-gray-800">
                  Họ tên, số điện thoại, email, thẻ đăng nhập sẽ bị xóa ngay và không khôi phục được. Kết quả học được giữ dưới dạng
                  không tên để thống kê chung của phường.
                </p>
                <label className="block">
                  <span className="block font-bold text-gray-900 mb-1">Gõ chữ XÓA để xác nhận</span>
                  <input
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full min-h-[56px] px-4 text-xl border-4 border-gray-400 rounded-2xl"
                    autoComplete="off"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy || confirm.trim() === ''}
                  className="min-h-[64px] w-full rounded-2xl bg-rose-700 hover:bg-rose-800 disabled:bg-gray-400 text-white font-black flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-6 h-6" aria-hidden="true" /> Xóa vĩnh viễn
                </button>
              </form>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-rose-800 font-bold">
            {error}
          </p>
        )}
      </section>

      <button
        type="button"
        onClick={() => navigate(PATHS.home)}
        className="min-h-[56px] px-5 rounded-2xl border-4 border-gray-800 text-gray-900 font-bold flex items-center gap-2 bg-white"
      >
        <Home className="w-6 h-6" aria-hidden="true" /> Về trang chủ
      </button>
    </div>
  );
};

interface ExportData {
  account: { fullName: string; code?: string | null; email?: string | null; phone?: string | null; privacyConsentAt?: string | null };
  profile: { groupName?: string | null } | null;
  progress: { lesson: number; done: number; score: number }[];
  assessments: unknown[];
  loginCards: { revokedAt: string | null }[];
}

const DataSummary: React.FC<{ data: ExportData }> = ({ data }) => (
  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 rounded-2xl p-4 text-base">
    <div>
      <dt className="font-bold text-gray-700">Họ tên</dt>
      <dd className="text-gray-900">{data.account.fullName}</dd>
    </div>
    <div>
      <dt className="font-bold text-gray-700">Mã học viên</dt>
      <dd className="text-gray-900">{data.account.code ?? '—'}</dd>
    </div>
    <div>
      <dt className="font-bold text-gray-700">Liên lạc</dt>
      <dd className="text-gray-900">{[data.account.phone, data.account.email].filter(Boolean).join(' · ') || '—'}</dd>
    </div>
    <div>
      <dt className="font-bold text-gray-700">Tổ dân phố</dt>
      <dd className="text-gray-900">{data.profile?.groupName ?? '—'}</dd>
    </div>
    <div>
      <dt className="font-bold text-gray-700">Bài đã học xong</dt>
      <dd className="text-gray-900">{data.progress.filter((p) => p.done === 1).length}</dd>
    </div>
    <div>
      <dt className="font-bold text-gray-700">Phiếu quan sát / Thẻ còn dùng</dt>
      <dd className="text-gray-900">
        {data.assessments.length} / {data.loginCards.filter((c) => c.revokedAt === null).length}
      </dd>
    </div>
  </dl>
);
