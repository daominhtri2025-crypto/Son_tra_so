/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bảng theo dõi 3 chỉ số quyết định mở rộng Giai đoạn 1 tại các tổ thí điểm:
 *  (a) tỷ lệ đạt mức ≥ 1 gói "An toàn số tối thiểu", (b) mức tăng tự tin trước–sau, (c) độ phủ nhóm yếu thế.
 * Nhóm dưới 5 người hiển thị "< 5" (máy chủ đã ẩn số, giao diện không tự suy ra).
 */

import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { documentHeader, esc, printA4 } from '../../shared/print/printA4';
import { BarChart3, Printer } from 'lucide-react';
import { Skeleton } from '../../shared/ui/Skeleton';

interface Cell {
  suppressed: boolean;
  display: string | null;
  numerator: number | null;
  denominator: number | null;
  percent: number | null;
}

interface Metric {
  code: 'a' | 'b' | 'c';
  label: string;
  target: number;
  total: Cell & { meetsTarget: boolean | null };
  groups: (Cell & { groupId: number; groupName: string })[];
  meanGain?: number | null;
}

interface Report {
  generatedAt: string;
  threshold: number;
  groups: { id: number; name: string }[];
  metrics: Record<'a' | 'b' | 'c', Metric>;
}

const TITLE: Record<'a' | 'b' | 'c', string> = {
  a: '(a) Đạt mức ≥ 1 ở gói "An toàn số tối thiểu"',
  b: '(b) Tăng tự tin ≥ 1 bậc giữa trước và sau khóa học',
  c: '(c) Người tham gia thuộc nhóm yếu thế',
};

function show(cell: Cell): string {
  if (cell.suppressed) return cell.display ?? '< 5';
  return cell.percent === null ? '—' : `${cell.percent.toLocaleString('vi-VN')}%`;
}

function counts(cell: Cell): string {
  return cell.suppressed || cell.denominator === null ? 'ẩn để bảo vệ quyền riêng tư' : `${cell.numerator}/${cell.denominator} người`;
}

export const PilotDashboard: React.FC = () => {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiClient.request<Report>({ method: 'GET', path: '/admin/pilot/metrics' });
    if (res.status === 200) setReport(res.body);
    else setError(res.body.error || 'Không tải được bảng chỉ số.');
  };

  useEffect(() => {
    void load();
  }, []);

  const print = () => {
    if (!report) return;
    const sections = (['a', 'b', 'c'] as const)
      .map((code) => {
        const m = report.metrics[code];
        const rows = m.groups.map((g) => `<tr><td>${esc(g.groupName)}</td><td class="center">${esc(show(g))}</td><td>${esc(counts(g))}</td></tr>`).join('');
        return `<h2>${esc(TITLE[code])}</h2><p>Tổng các tổ thí điểm: <strong>${esc(show(m.total))}</strong> (${esc(counts(m.total))}). Chỉ tiêu ≥ ${m.target}%.</p>
          <table><thead><tr><th>Tổ dân phố</th><th style="width:30mm">Tỷ lệ</th><th>Số người</th></tr></thead><tbody>${rows}</tbody></table>`;
      })
      .join('');
    printA4(
      'Báo cáo chỉ số Giai đoạn 1',
      `${documentHeader('BAN ĐIỀU PHỐI CHUYỂN ĐỔI SỐ')}<h1>Chỉ số Giai đoạn 1 tại tổ thí điểm</h1>
       <p class="sub">Tính đến ${esc(new Date(report.generatedAt).toLocaleString('vi-VN'))}</p>${sections}
       <p class="note">Nhóm dưới ${report.threshold} người được ẩn ("&lt; ${report.threshold}") để không nhận ra từng cá nhân; khi một tổ bị ẩn, tổ nhỏ nhất còn lại cũng bị ẩn để không suy ngược từ tổng.</p>`
    );
  };

  if (error) {
    return (
      <p role="alert" className="font-bold text-rose-800">
        {error}
      </p>
    );
  }
  if (!report) return <Skeleton shape="stats" label="Đang tải bảng chỉ số…" />;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-marine-800" aria-hidden="true" /> Chỉ số Giai đoạn 1 tại tổ thí điểm
          </h3>
          <p className="text-sm text-gray-800">
            {report.groups.length === 0
              ? 'Chưa có tổ thí điểm. Đánh dấu 2–3 tổ ở thẻ "Tổ dân phố & Thẻ học viên".'
              : `${report.groups.length} tổ thí điểm: ${report.groups.map((g) => g.name).join(', ')}.`}
          </p>
        </div>
        <button type="button" onClick={print} className="min-h-[44px] px-4 rounded-xl bg-marine-800 hover:bg-marine-900 text-white font-bold flex items-center gap-2">
          <Printer className="w-4 h-4" aria-hidden="true" /> In báo cáo
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {(['a', 'b', 'c'] as const).map((code) => {
          const m = report.metrics[code];
          return (
            <article key={code} className="bg-white rounded-3xl border border-gray-200 p-5 space-y-3" aria-label={TITLE[code]}>
              <h4 className="font-black text-gray-900">{TITLE[code]}</h4>
              <p className="text-4xl font-black text-gray-900">{show(m.total)}</p>
              <p className="text-sm text-gray-800">
                {counts(m.total)} · chỉ tiêu ≥ {m.target}%
              </p>
              {m.total.meetsTarget !== null && (
                <p className={`inline-block px-3 py-1 rounded-full border-2 text-sm font-bold ${m.total.meetsTarget ? 'bg-ocean-50 text-ocean-900 border-ocean-700' : 'bg-rose-50 text-rose-900 border-rose-700'}`}>
                  {m.total.meetsTarget ? 'Đạt chỉ tiêu' : 'Chưa đạt chỉ tiêu'}
                </p>
              )}
              {code === 'b' && (
                <p className="text-sm text-gray-800">Mức tăng tự tin trung bình: {m.meanGain === null || m.meanGain === undefined ? '< 5 người, ẩn' : `+${m.meanGain.toLocaleString('vi-VN')} bậc`}</p>
              )}
              <table className="w-full text-sm">
                <caption className="sr-only">Theo từng tổ</caption>
                <thead>
                  <tr className="text-left text-gray-900">
                    <th className="py-1">Tổ</th>
                    <th className="py-1">Tỷ lệ</th>
                    <th className="py-1">Số người</th>
                  </tr>
                </thead>
                <tbody>
                  {m.groups.map((g) => (
                    <tr key={g.groupId} className="border-t border-gray-200 text-gray-900">
                      <td className="py-1">{g.groupName}</td>
                      <td className="py-1 font-bold">{show(g)}</td>
                      <td className="py-1">{g.suppressed ? '< 5' : counts(g)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          );
        })}
      </div>
      <p className="text-sm text-gray-800">
        Nhóm dưới {report.threshold} người hiển thị "&lt; {report.threshold}". Khi một tổ bị ẩn, tổ nhỏ nhất còn lại cũng bị ẩn để không suy ngược từ tổng.
      </p>
    </section>
  );
};
