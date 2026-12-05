<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\LessonContentRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Support\Clock;
use SonTra\Support\Database;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Đóng góp tệp cho bài học: ảnh chụp Android và âm thanh ghi âm/tải lên, cho cả bài hoặc từng bước.
 * Một quy tắc quyền cho mọi loại tệp:
 *   - chỉ Quản trị viên và Tình nguyện viên đã đổi mật khẩu tạm;
 *   - Tình nguyện viên chỉ điền vào chỗ còn trống, Quản trị viên được thay và xóa;
 *   - tệp phải được tải lên hệ thống trước; mọi lần gắn đều ghi audit_log;
 *   - gắn tệp là sửa nội dung: bài về nháp, người học vẫn thấy bản đã đăng cho tới khi duyệt và đăng lại.
 */
final class LessonMediaService
{
    public function __construct(
        private readonly LessonRepository $lessons,
        private readonly LessonContentRepository $content,
        private readonly LessonService $lessonService,
        private readonly AuditRepository $audit,
    ) {
    }

    /**
     * Danh sách ảnh Android cần chụp: mỗi bước có hướng dẫn chụp ảnh mà chưa có ảnh.
     *
     * @return array{tasks: list<array<string, mixed>>, total: int, done: int}
     */
    public function photoTasks(array $account, mixed $level): array
    {
        $this->assertContributor($account);
        $level = in_array($level, LessonContentRepository::LEVELS, true) ? $level : null;
        $steps = $this->content->photoSteps($level, false);
        $tasks = [];
        $done = 0;
        foreach ($steps as $s) {
            // Ảnh có đường dẫn nhưng tệp không còn trên máy chủ thì vẫn là việc cần chụp lại.
            if ($s['image_url'] !== null && !MediaService::isMissing($s['image_url'])) {
                $done++;
                continue;
            }
            $tasks[] = [
                'lesson' => (int) $s['lesson_no'],
                'lessonTitle' => $s['title'],
                'status' => $s['status'],
                'level' => $s['level'],
                'step' => (int) $s['step_no'],
                'text' => $s['text'],
                'brief' => $s['photo_brief'],
            ];
        }
        return ['tasks' => $tasks, 'total' => count($steps), 'done' => $done];
    }

    /**
     * Mọi bài (bản đang soạn) kèm các chỗ gắn ảnh, âm thanh. Không có câu hỏi và đáp án.
     *
     * @return array{lessons: list<array<string, mixed>>}
     */
    public function slots(array $account): array
    {
        $this->assertContributor($account);
        $lessons = [];
        foreach ($this->lessons->list(true, false) as $row) {
            $steps = [];
            foreach ($this->content->variants((int) $row['lesson_no']) as $level => $variant) {
                foreach ($variant['steps'] as $i => $step) {
                    $steps[] = [
                        'level' => $level,
                        'step' => $i + 1,
                        'text' => $step['text'],
                        'imageUrl' => $step['image_url'],
                        'audioUrl' => $step['audio_url'],
                        'imageMissing' => is_string($step['image_url']) && MediaService::isMissing($step['image_url']),
                        'audioMissing' => is_string($step['audio_url']) && MediaService::isMissing($step['audio_url']),
                        'brief' => $step['photo_brief'],
                    ];
                }
            }
            $lessons[] = [
                'lesson' => (int) $row['lesson_no'],
                'title' => $row['title'],
                'status' => $row['status'],
                'body' => $row['body'],
                'audioUrl' => $row['audio_url'],
                'steps' => $steps,
            ];
        }
        return ['lessons' => $lessons];
    }

    public function setStepImage(array $account, int $lessonNo, string $level, int $stepNo, mixed $imageUrl, mixed $imageAlt): array
    {
        $url = $this->uploadedUrl($imageUrl, 'image', 'Ảnh phải được tải lên hệ thống trước khi gắn vào bước.');
        $alt = Validator::text($imageAlt, 'Mô tả ảnh', 3, 300);
        return $this->attach($account, $lessonNo, function () use ($account, $lessonNo, $level, $stepNo, $url, $alt): array {
            $this->assertSlotOpen($account, $this->requireStep($lessonNo, $level, $stepNo)['image_url'], 'Bước này đã có ảnh. Chỉ Quản trị viên được thay ảnh.');
            return [
                'write' => fn() => $this->content->setStepImage($lessonNo, $level, $stepNo, $url, $alt),
                'action' => 'lesson.step_image',
                'detail' => ['level' => $level, 'step' => $stepNo],
                'result' => ['lesson' => $lessonNo, 'level' => $level, 'step' => $stepNo, 'imageUrl' => $url],
            ];
        });
    }

    /** Gỡ ảnh gắn nhầm khỏi bước (chỉ Quản trị viên). */
    public function removeStepImage(array $account, int $lessonNo, string $level, int $stepNo): array
    {
        if ($account['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên được xóa ảnh.');
        }
        return $this->attach($account, $lessonNo, function () use ($lessonNo, $level, $stepNo): array {
            $current = $this->requireStep($lessonNo, $level, $stepNo)['image_url'];
            if ($current === null || $current === '') {
                throw new HttpException(409, 'Bước này không có ảnh để xóa.');
            }
            return [
                'write' => fn() => $this->content->setStepImage($lessonNo, $level, $stepNo, null, null),
                'action' => 'lesson.step_image_remove',
                'detail' => ['level' => $level, 'step' => $stepNo, 'imageUrl' => $current],
                'result' => ['lesson' => $lessonNo, 'level' => $level, 'step' => $stepNo, 'imageUrl' => null],
            ];
        });
    }

    public function setStepAudio(array $account, int $lessonNo, string $level, int $stepNo, mixed $audioUrl): array
    {
        $url = $this->uploadedUrl($audioUrl, 'audio', 'Âm thanh phải được tải lên hệ thống trước khi gắn vào bước.');
        return $this->attach($account, $lessonNo, function () use ($account, $lessonNo, $level, $stepNo, $url): array {
            $this->assertSlotOpen($account, $this->requireStep($lessonNo, $level, $stepNo)['audio_url'], 'Bước này đã có âm thanh. Chỉ Quản trị viên được thay.');
            return [
                'write' => fn() => $this->content->setStepAudio($lessonNo, $level, $stepNo, $url),
                'action' => 'lesson.step_audio',
                'detail' => ['level' => $level, 'step' => $stepNo],
                'result' => ['lesson' => $lessonNo, 'level' => $level, 'step' => $stepNo, 'audioUrl' => $url],
            ];
        });
    }

    /** Âm thanh đọc cho cả bài. */
    public function setLessonAudio(array $account, int $lessonNo, mixed $audioUrl, mixed $filename): array
    {
        $url = $this->uploadedUrl($audioUrl, 'audio', 'Âm thanh phải được tải lên hệ thống trước khi gắn vào bài.');
        $name = Validator::optionalText($filename, 255);
        return $this->attach($account, $lessonNo, function (array $row) use ($account, $lessonNo, $url, $name): array {
            $this->assertSlotOpen($account, $row['audio_url'], 'Bài này đã có âm thanh. Chỉ Quản trị viên được thay.');
            return [
                'write' => fn() => $this->lessons->update($lessonNo, ['audio_url' => $url, 'audio_type' => 'file', 'audio_filename' => $name]),
                'action' => 'lesson.audio',
                'detail' => [],
                'result' => ['lesson' => $lessonNo, 'audioUrl' => $url],
            ];
        });
    }

    /**
     * Khung chung cho mọi lần gắn tệp: kiểm tra quyền, giao dịch, đưa bài về nháp TRƯỚC khi ghi
     * (để bản đang đăng được chụp lại nguyên vẹn), ghi audit_log.
     *
     * @param callable(array<string, mixed>): array{write: callable, action: string, detail: array<string, mixed>, result: array<string, mixed>} $plan
     */
    private function attach(array $account, int $lessonNo, callable $plan): array
    {
        $this->assertContributor($account);
        return Database::transaction(function () use ($account, $lessonNo, $plan): array {
            $row = $this->lessons->find($lessonNo);
            if ($row === null || $row['deleted_at'] !== null) {
                throw new HttpException(404, sprintf('Không tìm thấy bài học #%d.', $lessonNo));
            }
            $change = $plan($row);
            if ($row['status'] !== 'draft') {
                $this->lessonService->markEdited($row, $account['email'] ?? $account['id']);
            }
            $change['write']();
            $this->lessons->update($lessonNo, ['updated_at' => Clock::nowUtc()]);
            $this->audit->record($account['id'], $change['action'], (string) $lessonNo, $change['detail']);
            return $change['result'];
        });
    }

    private function uploadedUrl(mixed $url, string $kind, string $message): string
    {
        if (!MediaService::isStored($url, $kind)) {
            throw new HttpException(400, $message);
        }
        return $url;
    }

    /** @return array<string, mixed> */
    private function requireStep(int $lessonNo, string $level, int $stepNo): array
    {
        if (!in_array($level, LessonContentRepository::LEVELS, true)) {
            throw new HttpException(400, 'Mức trình bày phải là easy hoặc full.');
        }
        return $this->content->findStep($lessonNo, $level, $stepNo) ?? throw new HttpException(404, 'Không tìm thấy bước học.');
    }

    private function assertSlotOpen(array $account, ?string $current, string $message): void
    {
        if ($current !== null && $current !== '' && $account['role'] !== 'admin') {
            throw new HttpException(403, $message);
        }
    }

    private function assertContributor(array $account): void
    {
        if (!in_array($account['role'], ['admin', 'volunteer'], true)) {
            throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được đóng góp ảnh và âm thanh.');
        }
        if ($account['role'] === 'volunteer' && (int) $account['must_change'] === 1) {
            throw new HttpException(403, 'Vui lòng đổi mật khẩu tạm trước khi gắn ảnh hoặc âm thanh.');
        }
    }
}
