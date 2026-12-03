/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kho ảnh chụp màn hình có sẵn trong mã nguồn (public/images/lessons), chỉ gồm ảnh có giấy phép cho phép dùng lại;
 * nguồn và giấy phép từng ảnh ghi ở docs/NGUON_ANH.md. Ảnh được chọn theo số bài và chữ của bước, nên sửa nội dung
 * bước thành việc khác thì ảnh không còn bám theo. Ảnh do biên tập viên tải lên luôn được ưu tiên hơn ảnh trong kho;
 * biên tập viên bỏ được ảnh kho ở từng bước (hide_stock_photo).
 */

import { LessonStep } from '../../types';

export interface LibraryPhoto {
  src: string;
  alt: string;
  caption: string;
  credit: string;
}

const photo = (file: string, alt: string, caption: string, credit: string): LibraryPhoto => ({
  src: `/images/lessons/${file}.webp`,
  alt,
  caption,
  credit,
});

const ANDROID_GO = 'Paowee, Apache 2.0, Wikimedia Commons';
const HOME = 'Màn hình chính điện thoại Android, ảnh chụp máy tiếng Anh. ';

const PHONE = photo(
  'man-hinh-chinh-dien-thoai',
  'Màn hình chính Android, khoanh đỏ biểu tượng ống nghe ở góc dưới bên trái',
  `${HOME}Chạm biểu tượng ống nghe được khoanh đỏ.`,
  ANDROID_GO,
);
const MESSAGES = photo(
  'man-hinh-chinh-tin-nhan',
  'Màn hình chính Android, khoanh đỏ biểu tượng Tin nhắn hình bong bóng chat',
  `${HOME}Chạm biểu tượng Tin nhắn được khoanh đỏ.`,
  ANDROID_GO,
);
const PLAY = photo(
  'man-hinh-chinh-ch-play',
  'Màn hình chính Android, khoanh đỏ biểu tượng CH Play hình tam giác nhiều màu',
  `${HOME}Chạm CH Play (ghi là Play Store) được khoanh đỏ.`,
  ANDROID_GO,
);
const CAMERA = photo(
  'man-hinh-chinh-may-anh',
  'Màn hình chính Android, khoanh đỏ biểu tượng Máy ảnh ở góc dưới bên phải',
  `${HOME}Chạm biểu tượng Máy ảnh được khoanh đỏ.`,
  ANDROID_GO,
);
const UPDATE = photo(
  'cap-nhat-phan-mem',
  'Màn hình báo có bản cập nhật, khoanh đỏ nút Download and install ở góc dưới bên phải',
  'Máy tiếng Anh: nút "Download and install" nghĩa là "Tải về và cài đặt".',
  'Google (Android 12), phạm vi công cộng, Wikimedia Commons',
);
const DIAL = photo(
  'ban-phim-quay-so',
  'Bàn phím quay số, khoanh đỏ các phím 1, 0, 2 và nút gọi',
  'Bấm lần lượt 1, 0, 2, 2 rồi bấm nút gọi được khoanh đỏ.',
  'SuPich, Apache 2.0, Wikimedia Commons',
);
const BATTERY = photo(
  'bieu-tuong-pin',
  'Góc trên bên phải màn hình, khoanh đỏ hình pin và số phần trăm',
  'Hình pin và số phần trăm ở góc trên bên phải được khoanh đỏ.',
  'tomsky, Apache 2.0, Wikimedia Commons',
);

/** [số bài, dấu hiệu trong chữ của bước, ảnh]. */
const LIBRARY: Array<[number, RegExp, LibraryPhoto]> = [
  [3, /(bấm|gọi)( số)? 1022/i, DIAL],
  [9, /mở ứng dụng có hình ống nghe/i, PHONE],
  [10, /mở ứng dụng tin nhắn/i, MESSAGES],
  [11, /mở ứng dụng ch play/i, PLAY],
  [12, /nhìn hình pin/i, BATTERY],
  [13, /tải về và cài đặt/i, UPDATE],
  [14, /mở ứng dụng máy ảnh/i, CAMERA],
  [21, /mở ch play/i, PLAY],
];

export function libraryPhotoFor(lessonNo: number, stepText: string): LibraryPhoto | null {
  return LIBRARY.find(([no, pattern]) => no === lessonNo && pattern.test(stepText))?.[2] ?? null;
}

/** Ảnh kho đang hiện ở bước này: không có nếu bước đã có ảnh tải lên hoặc ảnh kho bị bỏ. */
export function stockPhotoOf(lessonNo: number, step: LessonStep): LibraryPhoto | null {
  return step.image_url || step.hide_stock_photo ? null : libraryPhotoFor(lessonNo, step.text);
}
