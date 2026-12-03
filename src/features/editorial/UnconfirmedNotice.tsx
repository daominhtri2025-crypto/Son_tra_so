/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Nhắc rằng phiên bản đang đăng mới được Quản trị viên duyệt, cơ quan chuyên môn chưa xác nhận.
 */

import React from 'react';
import { Lesson } from '../../types';
import { ADMIN_APPROVAL_NOTE, ORG_LABEL } from './model';

export const orgNames = (orgs: string[]): string => orgs.map((o) => ORG_LABEL[o] ?? o).join(', ');

export const UnconfirmedNotice: React.FC<{ lesson: Lesson }> = ({ lesson }) =>
  lesson.unconfirmed_orgs?.length ? (
    <p className="rounded-xl border-2 border-amber-600 bg-amber-50 px-3 py-2 text-sm font-bold text-gray-900">
      {ADMIN_APPROVAL_NOTE} ({orgNames(lesson.unconfirmed_orgs)}).
    </p>
  ) : null;
