/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Đ2 — Nén và chuyển ảnh sang WebP ngay trên trình duyệt trước khi tải lên, để không phụ thuộc thư viện ảnh
 * của hosting. Riêng ảnh GIF của bước học được giữ nguyên. Máy chủ chỉ kiểm tra chữ ký tệp và dung lượng. Trình duyệt chưa mã hóa được WebP
 * (Safari cũ) thì dùng JPEG thay thế.
 */

export interface CompressOptions {
  /** Chiều rộng tối đa (px). Ảnh hẹp hơn giữ nguyên kích thước. */
  maxWidth: number;
  /** Chất lượng 0..1. */
  quality?: number;
}

/** Ảnh minh họa từng bước học: rộng tối đa 720 px, WebP 0,8 (Đ2). */
export const STEP_IMAGE: CompressOptions = { maxWidth: 720, quality: 0.8 };
/** Ảnh trình chiếu trang chủ: cần rộng hơn để đẹp trên máy tính. */
export const HERO_IMAGE: CompressOptions = { maxWidth: 1600, quality: 0.82 };

export const STEP_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
/** Giới hạn máy chủ cho một tệp ảnh. */
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Ảnh tin tức: như ảnh trình chiếu (rộng tối đa 1600 px). */
export const NEWS_IMAGE: CompressOptions = HERO_IMAGE;

/** Ảnh của một bước học: GIF giữ nguyên tệp để không mất ảnh động, ảnh khác nén WebP. Trả về chuỗi nếu không nhận được. */
export async function prepareStepImage(file: File, options: CompressOptions = STEP_IMAGE): Promise<File | string> {
  if (file.type === 'image/gif') {
    return file.size > IMAGE_MAX_BYTES ? 'Ảnh GIF vượt quá 5 MB. Hãy cắt ngắn hoặc thu nhỏ ảnh rồi tải lại.' : file;
  }
  const ready = await compressToWebp(file, options).catch(() => file);
  return ready.size > IMAGE_MAX_BYTES
    ? `Ảnh vẫn quá lớn sau khi thu nhỏ (${(ready.size / 1024 / 1024).toFixed(1)} MB). Hãy chọn ảnh khác, nhỏ hơn.`
    : ready;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressToWebp(file: File, { maxWidth, quality = 0.8 }: CompressOptions): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  // Nền trắng cho ảnh PNG trong suốt (JPEG dự phòng không có kênh alpha).
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const base = file.name.replace(/\.[^.]+$/, '') || 'anh';
  const webp = await toBlob(canvas, 'image/webp', quality);
  if (webp && webp.type === 'image/webp') {
    return new File([webp], `${base}.webp`, { type: 'image/webp' });
  }
  const jpeg = await toBlob(canvas, 'image/jpeg', quality);
  return jpeg ? new File([jpeg], `${base}.jpg`, { type: 'image/jpeg' }) : file;
}
