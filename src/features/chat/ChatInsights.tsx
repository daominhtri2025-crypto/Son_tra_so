/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Quản trị: người dân đang hỏi trợ lý điều gì, và câu nào chưa trả lời được (để bổ sung bài học, từ khóa).
 */

import React, { useEffect, useState } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { apiClient } from '../../services/apiClient';

interface Stats {
  days: number;
  intents: { intent: string; label: string; total: number; answered: number }[];
  unanswered: { question: string; askedAt: string }[];
}

export const ChatInsights: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiClient.request<Stats>({ method: 'GET', path: '/admin/chat/stats' }).then((res) => {
      if (res.status === 200) setStats(res.body);
      else setError('Chưa đọc được số liệu trợ lý. Kiểm tra đã chạy php api/bin/migrate.php.');
    });
  }, []);

  return (
    <section aria-labelledby="chat-insights" className="bg-white rounded-3xl border border-gray-200 p-5 space-y-4">
      <h3 id="chat-insights" className="text-lg font-bold text-gray-900 flex items-center gap-2">
        <MessageCircleQuestion className="w-5 h-5" aria-hidden="true" /> Người dân hỏi trợ lý ({stats?.days ?? 30} ngày)
      </h3>
      <p className="text-sm text-gray-700">Số liệu ẩn danh: không lưu người hỏi; chỉ giữ chữ của câu chưa trả lời được, đã che số, và xóa sau 90 ngày.</p>
      {error && <p className="text-sm font-bold text-rose-800">{error}</p>}
      {stats && stats.intents.length === 0 && <p className="text-sm text-gray-700">Chưa có câu hỏi nào.</p>}
      {stats && stats.intents.length > 0 && (
        <ul className="divide-y divide-gray-200">
          {stats.intents.map((i) => (
            <li key={i.intent} className="py-2 flex items-center justify-between gap-3 text-sm text-gray-900">
              <span>{i.label}</span>
              <strong>{i.total} lượt</strong>
            </li>
          ))}
        </ul>
      )}
      {stats && stats.unanswered.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-gray-900">Câu chưa trả lời được</h4>
          <ul className="space-y-1">
            {stats.unanswered.map((q, i) => (
              <li key={i} className="text-sm text-gray-800 break-words">
                {new Date(q.askedAt).toLocaleDateString('vi-VN')} · {q.question}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
