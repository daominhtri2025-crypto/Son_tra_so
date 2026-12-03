/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * In tài liệu khổ A4 (lịch lớp, phiếu đăng ký, phiếu đánh giá) trong một cửa sổ riêng với CSS in độc lập,
 * để bản in không phụ thuộc giao diện web. Nội dung truyền vào đã được thoát ký tự HTML bằng esc().
 */

const PRINT_CSS = `
  @page { size: A4; margin: 15mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Times New Roman", serif; font-size: 13pt; color: #000; margin: 0; }
  h1 { font-size: 17pt; text-align: center; margin: 0 0 4mm; text-transform: uppercase; }
  h2 { font-size: 14pt; margin: 6mm 0 2mm; }
  .sub { text-align: center; margin: 0 0 6mm; }
  .head { display: flex; justify-content: space-between; font-size: 11pt; margin-bottom: 6mm; }
  table { width: 100%; border-collapse: collapse; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th, td { border: 1px solid #000; padding: 2.5mm 2mm; vertical-align: top; text-align: left; }
  th { background: #eee; }
  td.blank { height: 11mm; }
  .center { text-align: center; }
  .box { display: inline-block; width: 5mm; height: 5mm; border: 1px solid #000; margin-right: 1.5mm; vertical-align: middle; }
  .sign { display: flex; justify-content: space-between; margin-top: 12mm; text-align: center; }
  .sign div { width: 45%; }
  .note { font-size: 11pt; margin-top: 4mm; }
  .page { page-break-after: always; }
  .page:last-child { page-break-after: auto; }
`;

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Phần đầu chung của mọi phiếu: tên đơn vị và quốc hiệu. */
export function documentHeader(unit: string): string {
  return `<div class="head"><div><strong>PHƯỜNG SƠN TRÀ</strong><br>${esc(unit)}</div>
    <div class="center"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br>Độc lập - Tự do - Hạnh phúc</div></div>`;
}

export function printA4(title: string, bodyHtml: string): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${bodyHtml}</body></html>`);
  win.document.close();
  win.focus();
  // Chờ trình duyệt dựng trang rồi mới mở hộp thoại in.
  win.setTimeout(() => win.print(), 300);
  return true;
}
