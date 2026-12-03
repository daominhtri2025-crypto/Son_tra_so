/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 5 nhiệm vụ của phiếu quan sát năng lực số (thang 0–3), dùng chung cho phiếu trên web và phiếu giấy in A4.
 */

import { AssessmentScores } from '../types';

export const STANDARD_TASKS = [
  {
    id: 'task1' as keyof AssessmentScores,
    title: 'Nhiệm vụ 1: Sử dụng thiết bị cơ bản & Kết nối',
    desc: 'Chỉnh cỡ chữ to dễ nhìn, khóa xoay màn hình, bật/tắt Wifi và 4G khi ra chợ.',
  },
  {
    id: 'task2' as keyof AssessmentScores,
    title: 'Nhiệm vụ 2: Tra cứu thông tin & Dịch vụ công Sơn Trà',
    desc: 'Vào cổng sontra.danang.gov.vn, biết số Tổng đài dịch vụ công 1022 Đà Nẵng.',
  },
  {
    id: 'task3' as keyof AssessmentScores,
    title: 'Nhiệm vụ 3: Giao tiếp & Mạng xã hội an toàn',
    desc: 'Nhận thông báo nhóm Zalo tổ dân phố, gọi video cho người thân, chặn tin nhắn rác.',
  },
  {
    id: 'task4' as keyof AssessmentScores,
    title: 'Nhiệm vụ 4: Thanh toán số & Tiện ích dân sinh',
    desc: 'Quét mã QR mua bán tại chợ dân sinh Sơn Trà, tra cứu và nộp tiền điện nước.',
  },
  {
    id: 'task5' as keyof AssessmentScores,
    title: 'Nhiệm vụ 5: Tự bảo vệ & Phòng chống lừa đảo số',
    desc: 'Nhận diện cuộc gọi giả danh công an, tuyệt đối giữ kín mã OTP, không ấn link lạ.',
  },
];
