<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Repositories\CompetencyRepository;
use SonTra\Services\LessonService;
use SonTra\Services\NewsService;
use SonTra\Services\Portal\PortalService;
use SonTra\Services\SupportService;

/**
 * Tri thức của trợ lý, đọc thẳng từ dữ liệu website đang hiển thị cho người dân. Không có bản sao riêng:
 * đăng, sửa, ẩn bài hay tin là câu trả lời đổi theo ngay. Mỗi câu hỏi dùng một bản chụp mới (clone).
 */
final class SiteKnowledge
{
    /** @var array<string, mixed> */
    private array $cache = [];

    public function __construct(
        private readonly LessonService $lessonService,
        private readonly CompetencyRepository $competency,
        private readonly NewsService $newsService,
        private readonly PortalService $portal,
        private readonly SupportService $support,
    ) {
    }

    public function __clone()
    {
        $this->cache = [];
    }

    /** Chỉ bài người dân xem được. @return array<int, Lesson> theo số bài */
    public function lessons(): array
    {
        return $this->cache['lessons'] ??= $this->readLessons();
    }

    /** @return list<array{code:string, name:string, description:string}> M0–M7 */
    public function areas(): array
    {
        return $this->cache['areas'] ??= $this->optional(fn(): array => $this->competency->areas());
    }

    /** @return list<array{id:int, title:string, date:?string}> tin đang hiện, mới nhất trước */
    public function news(): array
    {
        return $this->cache['news'] ??= $this->optional(fn(): array => array_map(
            static fn(array $n): array => ['id' => $n['id'], 'title' => $n['title'], 'date' => $n['published_at']],
            $this->newsService->listFor(null),
        ));
    }

    /** @return list<array{title:string, date:?string}> lịch công tác đã lấy từ cổng phường */
    public function schedule(): array
    {
        return $this->cache['schedule'] ??= $this->optional(fn(): array => $this->portal->schedule()['items']);
    }

    public function supportPhone(): ?string
    {
        return $this->support->info()['phone'];
    }

    /** @param list<int> $numbers @return list<array{lesson:int, title:string, area:?string}> bỏ số bài không còn đăng */
    public function cards(array $numbers, int $limit = 3): array
    {
        $found = [];
        foreach (array_unique($numbers) as $no) {
            $lesson = $this->lessons()[$no] ?? null;
            if ($lesson !== null) {
                $found[] = ['lesson' => $lesson->number, 'title' => $lesson->title, 'area' => $lesson->area];
            }
        }
        return array_slice($found, 0, $limit);
    }

    /** @return array<int, Lesson> */
    private function readLessons(): array
    {
        $lessons = [];
        foreach ($this->lessonService->listFor(null) as $view) {
            $lessons[$view['lesson']] = Lesson::fromView($view);
        }
        ksort($lessons);
        return $lessons;
    }

    /** Nguồn phụ lỗi (ví dụ máy chủ chưa chạy migration) thì trợ lý vẫn trả lời bằng các nguồn còn lại. */
    private function optional(callable $read): array
    {
        try {
            return $read();
        } catch (\PDOException $e) {
            error_log('Trợ lý không đọc được một nguồn dữ liệu: ' . $e->getMessage());
            return [];
        }
    }
}
