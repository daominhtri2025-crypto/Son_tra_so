/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Sửa tin đã đăng: tiêu đề, tóm tắt, nội dung và ảnh (thay ảnh đại diện, thêm/bớt ảnh trong bài).
 * Ảnh nhận JPG, PNG, WebP, GIF; ảnh tĩnh được nén WebP trên trình duyệt như ảnh trình chiếu, GIF giữ nguyên.
 * Lưu ảnh xong, máy chủ đánh dấu "ảnh do Quản trị chọn" nên lần lấy tin tự động sau không ghi đè.
 */

import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Star, X } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { NEWS_IMAGE, prepareStepImage, STEP_IMAGE_TYPES } from '../../shared/media/webp';
import type { NewsItem } from '../../types';

const MAX_GALLERY = 6;

export interface NewsEditInput {
  title: string;
  summary: string;
  content?: string | null;
  imageUrl: string | null;
  gallery: string[];
}

interface Props {
  item: NewsItem;
  onClose: () => void;
  onSave: (id: number, input: NewsEditInput) => Promise<void>;
}

export const NewsEditModal: React.FC<Props> = ({ item, onClose, onSave }) => {
  const [title, setTitle] = useState(item.title);
  const [summary, setSummary] = useState(item.summary);
  const [content, setContent] = useState(item.content ?? '');
  const [image, setImage] = useState<string | null>(item.image_url || null);
  const [gallery, setGallery] = useState<string[]>(item.gallery ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const mainInput = useRef<HTMLInputElement>(null);
  const extraInput = useRef<HTMLInputElement>(null);
  // Tin lấy từ cổng phường không có nội dung đầy đủ (chỉ tóm tắt + liên kết bài gốc).
  const hasContent = item.source !== 'sontra_gov';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const upload = async (file: File): Promise<string | null> => {
    if (!STEP_IMAGE_TYPES.includes(file.type)) {
      setError('Ảnh phải là JPG, PNG, WebP hoặc GIF.');
      return null;
    }
    const ready = await prepareStepImage(file, NEWS_IMAGE);
    if (typeof ready === 'string') {
      setError(ready);
      return null;
    }
    const res = await apiClient.uploadMedia('image', ready, ready.name);
    if (res.status !== 201) {
      setError(res.body.error || 'Tải ảnh lên thất bại.');
      return null;
    }
    return res.body.url;
  };

  const replaceMain = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBusy('Đang thu nhỏ và tải ảnh đại diện…');
    const url = await upload(file);
    setBusy(null);
    if (url) setImage(url);
  };

  const addExtra = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    const room = MAX_GALLERY - gallery.length;
    if (room <= 0) {
      setError(`Mỗi tin có tối đa ${MAX_GALLERY} ảnh trong bài. Hãy bỏ bớt ảnh cũ trước.`);
      return;
    }
    const picked = Array.from(files).slice(0, room);
    const added: string[] = [];
    for (let i = 0; i < picked.length; i++) {
      setBusy(`Đang tải ảnh ${i + 1}/${picked.length}…`);
      const url = await upload(picked[i]);
      if (url) added.push(url);
    }
    setBusy(null);
    setGallery((g) => [...g, ...added]);
  };

  const makeMain = (url: string) => {
    setGallery((g) => [...g.filter((p) => p !== url), ...(image ? [image] : [])]);
    setImage(url);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy('Đang lưu…');
    try {
      await onSave(item.id, {
        title: title.trim(),
        summary: summary.trim(),
        ...(hasContent ? { content: content.trim() || null } : {}),
        imageUrl: image,
        gallery,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được tin.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-3 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-edit-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h4 id="news-edit-title" className="font-bold text-base text-gray-900">Sửa tin và ảnh</h4>
          <button type="button" onClick={onClose} disabled={!!busy} aria-label="Đóng" className="min-h-[44px] min-w-[44px] grid place-items-center text-gray-600 hover:text-gray-900">
            <X className="w-5 h-5" />
          </button>
        </div>

        {item.source === 'sontra_gov' && (
          <p className="p-3 rounded-xl bg-ocean-50 border border-ocean-200 text-ocean-900 text-sm">
            Tin lấy từ Cổng thông tin phường. Ảnh bạn chọn ở đây được giữ nguyên, lần lấy tin tự động sau sẽ không thay ảnh của tin này.
          </p>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="news-edit-title-input" className="block text-sm font-bold text-gray-700 mb-1">Tiêu đề</label>
            <input id="news-edit-title-input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={5} maxLength={500}
              className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500" />
          </div>
          <div>
            <label htmlFor="news-edit-summary" className="block text-sm font-bold text-gray-700 mb-1">Tóm tắt</label>
            <textarea id="news-edit-summary" value={summary} onChange={(e) => setSummary(e.target.value)} required minLength={5} maxLength={1000} rows={3}
              className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500" />
          </div>
          {hasContent && (
            <div>
              <label htmlFor="news-edit-content" className="block text-sm font-bold text-gray-700 mb-1">Nội dung đầy đủ</label>
              <textarea id="news-edit-content" value={content} onChange={(e) => setContent(e.target.value)} rows={6} maxLength={20000}
                className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500" />
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-gray-700">Ảnh đại diện</legend>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="w-full sm:w-56 h-36 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 grid place-items-center shrink-0">
                {image ? <img src={image} alt="Ảnh đại diện hiện tại" className="w-full h-full object-cover" /> : <span className="text-sm text-gray-600">Chưa có ảnh</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={mainInput} type="file" accept={STEP_IMAGE_TYPES.join(',')} className="sr-only" tabIndex={-1}
                  onChange={(e) => { void replaceMain(e.target.files?.[0]); e.target.value = ''; }} />
                <button type="button" disabled={!!busy} onClick={() => mainInput.current?.click()}
                  className="min-h-[44px] px-4 py-2 bg-ocean-700 hover:bg-ocean-800 disabled:opacity-60 text-white rounded-xl text-sm font-bold flex items-center gap-2">
                  <ImagePlus className="w-4 h-4" /> {image ? 'Tải ảnh thay thế' : 'Tải ảnh lên'}
                </button>
                {image && (
                  <button type="button" disabled={!!busy} onClick={() => setImage(null)}
                    className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-800 flex items-center gap-2">
                    <Trash2 className="w-4 h-4" /> Bỏ ảnh
                  </button>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-gray-700">Ảnh trong bài ({gallery.length}/{MAX_GALLERY})</legend>
            {gallery.length > 0 && (
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((url, i) => (
                  <li key={url} className="rounded-2xl border border-gray-200 overflow-hidden bg-gray-50">
                    <img src={url} alt={`Ảnh trong bài ${i + 1}`} className="w-full h-28 object-cover" />
                    <div className="flex">
                      <button type="button" disabled={!!busy} onClick={() => makeMain(url)} title="Đặt làm ảnh đại diện"
                        className="flex-1 min-h-[44px] text-sm font-semibold text-ocean-800 hover:bg-ocean-50 flex items-center justify-center gap-1">
                        <Star className="w-4 h-4" /> Đại diện
                      </button>
                      <button type="button" disabled={!!busy} onClick={() => setGallery((g) => g.filter((p) => p !== url))} aria-label={`Bỏ ảnh trong bài ${i + 1}`}
                        className="min-h-[44px] px-3 text-rose-700 hover:bg-rose-50 grid place-items-center">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <input ref={extraInput} type="file" multiple accept={STEP_IMAGE_TYPES.join(',')} className="sr-only" tabIndex={-1}
              onChange={(e) => { void addExtra(e.target.files); e.target.value = ''; }} />
            <button type="button" disabled={!!busy || gallery.length >= MAX_GALLERY} onClick={() => extraInput.current?.click()}
              className="min-h-[44px] px-4 py-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-60 text-gray-800 rounded-xl text-sm font-semibold flex items-center gap-2">
              <ImagePlus className="w-4 h-4" /> Thêm ảnh trong bài
            </button>
            <p className="text-sm text-gray-600">JPG, PNG, WebP hoặc GIF, tối đa 5 MB. Ảnh tĩnh được thu nhỏ và chuyển WebP trước khi tải lên.</p>
          </fieldset>

          {busy && <p role="status" className="text-sm font-semibold text-ocean-900">{busy}</p>}
          {error && <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button type="button" onClick={onClose} disabled={!!busy} className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700">
              Hủy
            </button>
            <button type="submit" disabled={!!busy} className="min-h-[44px] px-6 py-2 bg-marine-700 hover:bg-marine-800 disabled:opacity-60 text-white rounded-xl text-sm font-bold">
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
