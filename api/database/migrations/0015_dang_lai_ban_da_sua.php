<?php

declare(strict_types=1);

/**
 * Migration 0015: đưa nội dung đã sửa ở 0013–0014 tới người học.
 *
 * Người học thấy và được chấm theo "bản chụp đang đăng" (lesson_published), không theo bản làm việc. Migration SQL
 * chỉ sửa bản làm việc, nên bài đã có bản chụp vẫn hiện nội dung cũ. Ở đây: với bài đang ở trạng thái "Đã đăng"
 * (bản làm việc chính là bản đã được duyệt), chụp lại bản làm việc và đăng bản chụp mới nếu khác bản đang đăng.
 * Bài đang có bản sửa chờ thẩm định (trạng thái khác "Đã đăng") được giữ nguyên bản đang đăng; danh sách ghi vào nhật ký.
 * Chạy lại an toàn: bài không đổi thì không tạo phiên bản mới.
 */

use SonTra\Http\Container;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\LessonContentRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Services\LessonSnapshots;

return static function (PDO $pdo): void {
    $container = new Container();
    $lessons = $container->get(LessonRepository::class);
    $content = $container->get(LessonContentRepository::class);
    $snapshots = $container->get(LessonSnapshots::class);
    $audit = $container->get(AuditRepository::class);

    $republished = [];
    $kept = [];
    foreach ($content->publishedSnapshots() as $lessonNo => $live) {
        $row = $lessons->find((int) $lessonNo);
        if ($row === null || $row['deleted_at'] !== null) {
            continue;
        }
        $current = $snapshots->capture($row);
        if ($current == $live) {
            continue;
        }
        if ($row['status'] !== 'published') {
            $kept[] = (int) $lessonNo;
            continue;
        }
        $versionId = $snapshots->save($row, 'review', 'migration-0015');
        $content->setPublished((int) $lessonNo, $versionId, null);
        $republished[] = (int) $lessonNo;
    }
    $audit->record(null, 'lesson.republish', null, ['migration' => '0015', 'republished' => $republished, 'keptPending' => $kept]);
    if ($kept !== []) {
        error_log('[SonTra] Migration 0015: bài đang có bản sửa chờ thẩm định, chưa đăng lại: #' . implode(', #', $kept));
    }
};
