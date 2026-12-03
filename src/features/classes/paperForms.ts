/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Mẫu in A4 dùng tại tổ dân phố thí điểm: lịch lớp, phiếu đăng ký, phiếu đánh giá (quan sát 5 nhiệm vụ).
 * Phiếu giấy được tình nguyện viên nhập lại vào hệ thống sau buổi học.
 */

import { STANDARD_TASKS } from '../../data/observationTasks';
import { documentHeader, esc } from '../../shared/print/printA4';

export interface ClassSession {
  id: number;
  groupId: number;
  groupName: string;
  title: string;
  place: string;
  startsAt: string;
  capacity: number;
  lessonNos: number[];
  facilitatorName: string | null;
  registered: number;
  attended: number;
}

const UNIT = 'TỔ HỖ TRỢ CHUYỂN ĐỔI SỐ';

function when(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}, ${d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
}

function lessonList(nos: number[], titles: Map<number, string>): string {
  return nos.length === 0 ? '—' : nos.map((n) => esc(titles.get(n) ?? `Bài ${n}`)).join('<br>');
}

function sessionLine(s: ClassSession | null): string {
  return s
    ? `<p class="sub"><strong>${esc(s.title)}</strong><br>${esc(when(s.startsAt))} · ${esc(s.place)} · ${esc(s.groupName)}</p>`
    : '<p class="sub">Buổi học: ............................................ Ngày: ....../....../20...... Địa điểm: ..............................</p>';
}

/** Lịch lớp của một tổ dân phố, để dán ở nhà văn hóa hoặc gửi vào nhóm Zalo. */
export function scheduleHtml(groupName: string, sessions: ClassSession[], titles: Map<number, string>): string {
  const rows = sessions
    .map(
      (s, i) => `<tr><td class="center">${i + 1}</td><td>${esc(when(s.startsAt))}</td><td>${esc(s.title)}</td>
        <td>${lessonList(s.lessonNos, titles)}</td><td>${esc(s.place)}</td><td>${esc(s.facilitatorName ?? '')}</td></tr>`
    )
    .join('');
  return `${documentHeader(UNIT)}
    <h1>Lịch lớp học kỹ năng số</h1>
    <p class="sub">${esc(groupName)} · Miễn phí · Mang theo điện thoại đang dùng hằng ngày</p>
    <table><thead><tr><th>STT</th><th>Thời gian</th><th>Nội dung</th><th>Bài học</th><th>Địa điểm</th><th>Người hướng dẫn</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6" class="center">Chưa có buổi học</td></tr>'}</tbody></table>
    <p class="note">Đăng ký: gặp tình nguyện viên của tổ hoặc ghi tên vào phiếu đăng ký tại nhà văn hóa. Học trên web: ${esc(window.location.origin)} → "Học từng bước".</p>`;
}

/** Phiếu đăng ký giấy: một dòng mỗi người; cột đồng ý để TNV xin phép dùng số điện thoại. */
export function registrationHtml(session: ClassSession | null, rows = 15): string {
  const body = Array.from(
    { length: rows },
    (_, i) => `<tr><td class="center">${i + 1}</td><td class="blank"></td><td class="blank"></td><td class="blank"></td><td class="center"><span class="box"></span></td><td class="blank"></td></tr>`
  ).join('');
  return `${documentHeader(UNIT)}
    <h1>Phiếu đăng ký lớp học kỹ năng số</h1>
    ${sessionLine(session)}
    <table><thead><tr><th style="width:9mm">STT</th><th>Họ và tên</th><th style="width:38mm">Số điện thoại</th><th style="width:24mm">Năm sinh</th>
    <th style="width:22mm">Đồng ý gọi lại*</th><th style="width:26mm">Ký tên</th></tr></thead><tbody>${body}</tbody></table>
    <p class="note">* Đánh dấu nếu người học đồng ý để tình nguyện viên dùng số điện thoại này nhắc lịch và hỗ trợ. Chỉ ghi năm sinh, không ghi ngày sinh hay số căn cước.</p>
    <div class="sign"><div>Người lập phiếu<br><br><br>..............................</div><div>Tình nguyện viên nhập vào hệ thống<br><br><br>..............................</div></div>`;
}

/** Phiếu đánh giá (quan sát) giấy: một trang mỗi người học, thang 0–3 cho 5 nhiệm vụ, lần đo trước / sau. */
export function assessmentHtml(session: ClassSession | null, copies = 1): string {
  const scale = [0, 1, 2, 3].map((n) => `<span class="box"></span>${n}`).join(' &nbsp; ');
  const page = `<div class="page">${documentHeader(UNIT)}
    <h1>Phiếu quan sát năng lực số</h1>
    ${sessionLine(session)}
    <p>Họ tên người học: ................................................................ Mã học viên (nếu có): ....................</p>
    <p>Lần đo: <span class="box"></span>Trước khóa học &nbsp;&nbsp; <span class="box"></span>Sau khóa học &nbsp;&nbsp; Ngày: ....../....../20......</p>
    <table><thead><tr><th style="width:9mm">STT</th><th>Nhiệm vụ (người học tự làm, TNV chỉ quan sát)</th><th style="width:62mm">Mức đạt</th></tr></thead>
    <tbody>${STANDARD_TASKS.map(
      (t, i) => `<tr><td class="center">${i + 1}</td><td><strong>${esc(t.title.replace(/^Nhiệm vụ \d+: /, ''))}</strong><br>${esc(t.desc)}</td><td>${scale}<br><span class="box"></span>Chưa đánh giá</td></tr>`
    ).join('')}</tbody></table>
    <p class="note">Thang điểm: 0 = chưa làm được; 1 = làm được khi có người làm mẫu; 2 = tự làm được nhưng còn chậm, cần nhắc; 3 = tự làm thành thạo.
    Nhiệm vụ không quan sát được thì đánh dấu "Chưa đánh giá" (không ghi 0).</p>
    <p>Ghi chú: ...........................................................................................................................</p>
    <div class="sign"><div>Người học<br><br><br>..............................</div><div>Tình nguyện viên quan sát<br><br><br>..............................</div></div></div>`;
  return Array.from({ length: copies }, () => page).join('');
}
