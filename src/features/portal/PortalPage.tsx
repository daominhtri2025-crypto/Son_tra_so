/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Khung chung của trang dữ liệu lấy từ cổng phường: tiêu đề, nguồn, thời điểm cập nhật, trạng thái tải.
 */

import React from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { navigate, PATHS } from '../../shared/navigation';
import { Skeleton } from '../../shared/ui/Skeleton';
import { dateTimeVn, PortalSnapshot } from './usePortal';

export const externalLink =
  'min-h-[48px] px-4 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400';

interface Props {
  title: string;
  data: PortalSnapshot | null;
  error: string | null;
  onRetry: () => void;
  empty: boolean;
  children: React.ReactNode;
}

export const PortalPage: React.FC<Props> = ({ title, data, error, onRetry, empty, children }) => (
  <div className="max-w-5xl mx-auto space-y-5">
    <button type="button" onClick={() => navigate(PATHS.home)} className={`${externalLink} -ml-2 text-ocean-800 hover:bg-ocean-100`}>
      <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Về trang chủ
    </button>
    <header className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-7 space-y-3">
      <h2 className="text-3xl font-black text-gray-900">{title}</h2>
      <p className="text-base text-gray-800">
        Nguồn: Cổng thông tin điện tử phường Sơn Trà (UBND phường Sơn Trà). Sơn Trà Số chép lại để bác tra cứu nhanh.
      </p>
      {data && (
        <p className="text-base font-bold text-gray-900">
          {data.fetchedAt ? `Cập nhật lần cuối: ${dateTimeVn(data.fetchedAt)}` : 'Chưa lấy được dữ liệu lần nào.'}
        </p>
      )}
      {data?.stale && (
        <p role="status" className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-3 text-base">
          Lần cập nhật gần nhất chưa thành công, thông tin dưới đây có thể đã cũ. Bác đối chiếu với trang gốc khi cần.
        </p>
      )}
      {data && (
        <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className={`${externalLink} bg-white border border-slate-300 hover:bg-ocean-50 text-gray-900`}>
          Xem trang gốc <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
      )}
    </header>

    {error ? (
      <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 p-4 text-base space-y-2">
        <p>{error}</p>
        <button type="button" onClick={onRetry} className={`${externalLink} bg-ocean-800 hover:bg-ocean-900 text-white`}>
          Thử lại
        </button>
      </div>
    ) : !data ? (
      <Skeleton shape="list" label="Đang tải…" />
    ) : empty ? (
      <p className="rounded-2xl bg-white border border-slate-200 p-5 text-lg text-gray-800">
        Chưa có dữ liệu ở đây. Bác bấm “Xem trang gốc” ở trên để xem trực tiếp trên cổng phường.
      </p>
    ) : (
      children
    )}
  </div>
);
