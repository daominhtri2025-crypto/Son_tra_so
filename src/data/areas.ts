/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 8 miền năng lực số M0–M7. Giữ khớp với bảng competency_areas (migration 0004); để ở đây để trang học
 * phân nhóm được cả khi mất mạng.
 */

export interface CompetencyArea {
  code: string;
  name: string;
  /** Tên ngắn cho nút lọc. */
  short: string;
  summary: string;
}

export const AREAS: CompetencyArea[] = [
  { code: 'M0', name: 'Sử dụng thiết bị cơ bản', short: 'Thiết bị', summary: 'Dùng điện thoại, vào mạng, cài ứng dụng an toàn' },
  { code: 'M1', name: 'Thông tin và tin giả', short: 'Thông tin', summary: 'Tìm thông tin chính thống, nhận ra tin giả' },
  { code: 'M2', name: 'Giao tiếp và hành vi số', short: 'Giao tiếp', summary: 'Liên lạc qua mạng, ứng xử văn minh' },
  { code: 'M3', name: 'Công dân số và dịch vụ công', short: 'Dịch vụ công', summary: 'VNeID, nộp hồ sơ trực tuyến, phản ánh kiến nghị' },
  { code: 'M4', name: 'Tài chính và thương mại số', short: 'Thanh toán', summary: 'Thanh toán số, ngân hàng, mua bán trực tuyến' },
  { code: 'M5', name: 'An toàn, quyền riêng tư và sức khỏe số', short: 'An toàn số', summary: 'Chống lừa đảo, bảo vệ tài khoản, sức khỏe số' },
  { code: 'M6', name: 'Công cụ số và sáng tạo nội dung', short: 'Công cụ số', summary: 'Email, lưu trữ, quét giấy tờ, soạn văn bản' },
  { code: 'M7', name: 'Trí tuệ nhân tạo cơ bản', short: 'Trí tuệ nhân tạo', summary: 'Hiểu AI, dùng trợ lý AI an toàn, nhận ra ảnh và giọng giả' },
];

/**
 * Thứ tự học trong từng miền, từ cơ bản đến nâng cao (số bài). Bài không có trong danh sách (bài thêm sau)
 * xếp cuối miền theo số bài.
 */
export const LEARNING_ORDER: number[] = [
  0, 9, 10, 14, 1, 12, 11, 13, // M0
  2, // M1
  4, 26, 28, // M2
  3, 21, 22, 23, // M3
  5, 6, 24, 25, // M4
  8, 15, 16, 18, 17, 7, 19, 30, 31, 32, 27, 29, // M5
  20, // M7
];

export const findArea = (code: string | null | undefined): CompetencyArea | undefined => AREAS.find((a) => a.code === code);
