/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NewsItem } from '../../types';

/** Ghi đúng nơi đăng: tin lấy từ cổng phường, tin RSS theo người đăng, tin quản trị tự viết. */
export function newsSource(item: NewsItem): string {
  if (item.source === 'sontra_gov') return 'UBND phường Sơn Trà';
  if (item.source === 'feed') return item.created_by?.replace(/^Nguồn RSS: /, '') || 'nguồn RSS';
  return 'quản trị Sơn Trà Số';
}
