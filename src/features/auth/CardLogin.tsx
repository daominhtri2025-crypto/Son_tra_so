/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B2 — Đăng nhập cho người học được tình nguyện viên cấp thẻ (/dang-nhap):
 *  - quét QR trên thẻ: mở https://…/dang-nhap#t=<token> rồi chỉ cần nhập PIN 6 số;
 *  - hoặc nhập số điện thoại + PIN.
 * Token nằm sau dấu # nên không bị gửi lên máy chủ trong URL hay ghi vào nhật ký truy cập; đọc xong thì xóa khỏi thanh địa chỉ.
 */

import React, { useEffect, useState } from 'react';
import { UserContext } from '../../types';
import { apiClient } from '../../services/apiClient';
import { navigate, PATHS } from '../../shared/navigation';
import { telHref, useSupportInfo } from '../../shared/support';
import { KeyRound, Phone, QrCode } from 'lucide-react';

interface CardLoginProps {
  onLoginSuccess: (user: UserContext) => Promise<void> | void;
}

function readCardToken(): string | null {
  const match = /(?:^#|&)t=([0-9a-f]{32})(?:&|$)/i.exec(window.location.hash);
  return match ? match[1].toLowerCase() : null;
}

export const CardLogin: React.FC<CardLoginProps> = ({ onLoginSuccess }) => {
  const { phone: helpPhone } = useSupportInfo();
  const [cardToken] = useState<string | null>(readCardToken);
  const [usePhone, setUsePhone] = useState<boolean>(cardToken === null);
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash) window.history.replaceState({}, '', window.location.pathname);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res =
      !usePhone && cardToken
        ? await apiClient.request<{ user: UserContext }>({ method: 'POST', path: '/auth/card', body: { token: cardToken, pin } })
        : await apiClient.request<{ user: UserContext }>({ method: 'POST', path: '/auth/phone', body: { phone, pin } });
    setBusy(false);
    if (res.status === 200) {
      await onLoginSuccess(res.body.user);
      navigate(PATHS.home);
    } else {
      setError(res.body.error || 'Chưa đăng nhập được. Bác thử lại nhé.');
      setPin('');
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-5 text-lg">
      <div className="bg-white rounded-3xl border-4 border-emerald-800 p-6 space-y-5">
        <h2 className="text-2xl font-black text-gray-900 flex items-center gap-3">
          {usePhone ? <Phone className="w-8 h-8 text-emerald-800" aria-hidden="true" /> : <QrCode className="w-8 h-8 text-emerald-800" aria-hidden="true" />}
          {usePhone ? 'Đăng nhập bằng số điện thoại' : 'Đã nhận thẻ học viên'}
        </h2>

        <form onSubmit={submit} className="space-y-4">
          {usePhone && (
            <label className="block">
              <span className="block text-lg font-bold text-gray-900 mb-1">Số điện thoại</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                required
                placeholder="0905 123 456"
                className="w-full min-h-[64px] px-4 text-2xl tracking-wide border-4 border-gray-400 rounded-2xl"
              />
            </label>
          )}
          <label className="block">
            <span className="block text-lg font-bold text-gray-900 mb-1">Mã PIN 6 số (in trên thẻ hoặc tình nguyện viên đưa)</span>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              required
              autoFocus
              className="w-full min-h-[72px] px-4 text-4xl text-center tracking-[0.5em] border-4 border-gray-400 rounded-2xl"
              aria-describedby={error ? 'pin-error' : undefined}
            />
          </label>
          {error && (
            <p id="pin-error" role="alert" className="text-lg font-bold text-rose-800">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || pin.length !== 6}
            className="w-full min-h-[72px] rounded-2xl bg-emerald-800 hover:bg-emerald-900 disabled:bg-gray-400 text-white text-2xl font-black flex items-center justify-center gap-3"
          >
            <KeyRound className="w-7 h-7" aria-hidden="true" /> Vào học
          </button>
        </form>

        {cardToken && (
          <button type="button" onClick={() => setUsePhone((v) => !v)} className="w-full min-h-[48px] text-lg font-bold text-emerald-900 underline">
            {usePhone ? 'Dùng thẻ vừa quét' : 'Đăng nhập bằng số điện thoại'}
          </button>
        )}
      </div>

      <p className="text-base text-gray-800 text-center">
        Quên PIN? Nhờ tình nguyện viên của tổ cấp lại, hoặc gọi{' '}
        <a className="font-bold text-emerald-900 underline" href={telHref(helpPhone)}>
          {helpPhone}
        </a>
        .
      </p>
    </div>
  );
};
