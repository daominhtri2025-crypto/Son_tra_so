/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 8 miền năng lực số M0–M7. Giữ khớp với bảng competency_areas (migration 0004); để ở đây để trang học
 * phân nhóm được cả khi mất mạng.
 */

export interface CompetencyArea {
  code: string;
  name: string;
  summary: string;
}

export const AREAS: CompetencyArea[] = [
  { code: 'M0', name: 'Sử dụng thiết bị cơ bản', summary: 'Dùng điện thoại, vào mạng, cài ứng dụng an toàn' },
  { code: 'M1', name: 'Thông tin và tin giả', summary: 'Tìm thông tin chính thống, nhận ra tin giả' },
  { code: 'M2', name: 'Giao tiếp và hành vi số', summary: 'Liên lạc qua mạng, ứng xử văn minh' },
  { code: 'M3', name: 'Công dân số và dịch vụ công', summary: 'VNeID, nộp hồ sơ trực tuyến, phản ánh kiến nghị' },
  { code: 'M4', name: 'Tài chính và thương mại số', summary: 'Thanh toán số, ngân hàng, mua bán trực tuyến' },
  { code: 'M5', name: 'An toàn, quyền riêng tư và sức khỏe số', summary: 'Chống lừa đảo, bảo vệ tài khoản, sức khỏe số' },
  { code: 'M6', name: 'Công cụ số và sáng tạo nội dung', summary: 'Email, lưu trữ, quét giấy tờ, soạn văn bản' },
  { code: 'M7', name: 'Trí tuệ nhân tạo cơ bản', summary: 'Hiểu AI, dùng trợ lý AI an toàn, nhận ra ảnh và giọng giả' },
];

export const findArea = (code: string | null | undefined): CompetencyArea | undefined => AREAS.find((a) => a.code === code);
