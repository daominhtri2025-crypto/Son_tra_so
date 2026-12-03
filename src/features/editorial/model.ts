/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kiểu dữ liệu và nhãn tiếng Việt dùng chung cho màn hình biên tập (quản trị) và thẩm định (người thẩm định).
 */

import { LessonStatus, LessonVariant } from '../../types';

export const ORG_LABEL: Record<string, string> = {
  ward: 'Ban chỉ đạo chuyển đổi số phường',
  police: 'Công an phường',
  bank: 'Ngân hàng',
  health: 'Cơ sở y tế',
};

export const STATUS_LABEL: Record<LessonStatus, string> = {
  draft: 'Nháp',
  tested: 'Đã kiểm tra',
  in_review: 'Đang thẩm định',
  approved: 'Đã duyệt',
  published: 'Đã đăng',
  needs_update: 'Đến hạn rà soát',
};

export const STATUS_STYLE: Record<LessonStatus, string> = {
  draft: 'bg-gray-100 text-gray-900 border-gray-500',
  tested: 'bg-sky-50 text-sky-900 border-sky-700',
  in_review: 'bg-amber-50 text-amber-900 border-amber-700',
  approved: 'bg-ocean-50 text-ocean-900 border-ocean-700',
  published: 'bg-ocean-800 text-white border-ocean-800',
  needs_update: 'bg-rose-50 text-rose-900 border-rose-700',
};

/** Thứ tự hiển thị trên thanh tiến trình của quy trình. */
export const STATUS_FLOW: LessonStatus[] = ['draft', 'tested', 'in_review', 'approved', 'published'];

export type ReviewStatus = 'pending' | 'approved' | 'changes_requested' | 'superseded';

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: 'Đang chờ',
  approved: 'Đã duyệt',
  changes_requested: 'Yêu cầu sửa',
  superseded: 'Hết hiệu lực',
};

export interface ReviewRequest {
  id: number;
  lesson: number;
  lessonTitle: string | null;
  versionId: number;
  org: string;
  orgLabel: string;
  status: ReviewStatus;
  method: 'self' | 'proxy' | 'admin' | null;
  /** Chỉ có khi Quản trị viên duyệt thay: "Admin duyệt, chưa có xác nhận của cơ quan chuyên môn". */
  methodNote?: string | null;
  evidence: { orgName: string; reviewerName: string; date: string; fileUrl: string } | null;
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
  /** Chỉ có khi xem chi tiết: bản chụp cố định của phiên bản cần duyệt. */
  snapshot?: ReviewSnapshot;
}

export interface ReviewSnapshot {
  title: string;
  group_no: number;
  body: string;
  quiz_json: string;
  next_step: string | null;
  audio_url?: string | null;
  variants: Record<string, Pick<LessonVariant, 'goal' | 'safety_note' | 'practice' | 'steps'>>;
}

export const ADMIN_APPROVAL_NOTE = 'Admin duyệt, chưa có xác nhận của cơ quan chuyên môn';

/** Kết quả của một yêu cầu; duyệt bởi Quản trị viên không được hiện như cơ quan đã duyệt. */
export const reviewOutcome = (r: ReviewRequest): string => (r.method === 'admin' ? ADMIN_APPROVAL_NOTE : REVIEW_STATUS_LABEL[r.status]);

export function formatDate(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString('vi-VN') : '—';
}
