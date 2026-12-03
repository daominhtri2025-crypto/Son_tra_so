<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\LessonContentRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Support\Clock;

/**
 * Bản chụp cố định của bài học (nội dung, câu hỏi, 2 mức trình bày, các bước) và quy tắc
 * "người học chỉ thấy phiên bản đã đăng" (Đ1). Dùng chung cho LessonService, EditorialService, ProgressService.
 */
final class LessonSnapshots
{
    /** Trạng thái mà bản đang làm việc (chưa từng qua thẩm định) vẫn được coi là đang đăng: dữ liệu có từ trước quy trình mới. */
    private const LEGACY_LIVE = ['published', 'needs_update'];

    private const CONTENT_KEYS = [
        'lesson_no', 'title', 'group_no', 'body', 'quiz_json', 'next_step',
        'video_url', 'video_type', 'video_filename', 'audio_url', 'audio_type', 'audio_filename',
    ];

    public function __construct(
        private readonly LessonRepository $lessons,
        private readonly LessonContentRepository $content,
    ) {
    }

    /** @return array<string, mixed> */
    public function capture(array $row): array
    {
        $snapshot = array_intersect_key($row, array_flip(self::CONTENT_KEYS));
        $snapshot['variants'] = $this->content->variants((int) $row['lesson_no']);
        return $snapshot;
    }

    /** Lưu phiên bản (kind = review: bản gửi thẩm định, history: bản cũ trước khi sửa); trả về id. */
    public function save(array $row, string $kind, string $savedBy): int
    {
        return $this->lessons->insertVersion([
            'lesson_no' => $row['lesson_no'],
            'title' => $row['title'],
            'group_no' => $row['group_no'],
            'body' => $row['body'],
            'quiz_json' => $row['quiz_json'],
            'next_step' => $row['next_step'],
            'video_url' => $row['video_url'],
            'video_type' => $row['video_type'],
            'video_filename' => $row['video_filename'],
            'audio_url' => $row['audio_url'],
            'audio_type' => $row['audio_type'],
            'audio_filename' => $row['audio_filename'],
            'hidden' => $row['hidden'],
            'deleted_at' => $row['deleted_at'],
            'kind' => $kind,
            'snapshot_json' => json_encode($this->capture($row), JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'saved_by' => $savedBy,
            'saved_at' => Clock::nowUtc(),
        ]);
    }

    /**
     * Bài có từ trước quy trình thẩm định đang hiển thị trực tiếp từ bản làm việc. Trước lần sửa đầu tiên,
     * chụp bản đó làm "phiên bản đang đăng" để người học không thấy bản nháp.
     */
    public function ensureBaseline(array $row, string $by): void
    {
        if (in_array($row['status'], self::LEGACY_LIVE, true) && $this->content->published((int) $row['lesson_no']) === null) {
            $this->content->setPublished((int) $row['lesson_no'], $this->save($row, 'review', $by), null);
        }
    }

    /**
     * Phiên bản người học được thấy, hoặc null nếu bài đang ẩn, đã xóa, hay chưa từng được đăng.
     *
     * @param array<string, mixed> $row
     * @param array<string, mixed>|null $published bản chụp đang đăng (nếu đã biết)
     * @return array<string, mixed>|null
     */
    public function publicRow(array $row, ?array $published): ?array
    {
        if ($row['deleted_at'] !== null || (int) $row['hidden'] === 1) {
            return null;
        }
        if ($published !== null) {
            return $published + $row;
        }
        if (in_array($row['status'], self::LEGACY_LIVE, true)) {
            return $row + ['variants' => $this->content->variants((int) $row['lesson_no'])];
        }
        return null;
    }

    /** @return array<string, mixed>|null */
    public function publicLesson(int $lessonNo): ?array
    {
        $row = $this->lessons->find($lessonNo);
        return $row === null ? null : $this->publicRow($row, $this->content->published($lessonNo)['snapshot'] ?? null);
    }
}
