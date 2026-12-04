/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Chữ thường không dấu, để tìm "cong an" vẫn ra "Công an". */
export const fold = (text: string): string =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
