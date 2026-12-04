<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Domain\VietnameseText;

/** Phần của một bài đã đăng mà trợ lý dùng: tên, miền, mục tiêu, các bước, lưu ý an toàn. */
final class Lesson
{
    public readonly string $foldedTitle;
    public readonly string $foldedGoal;
    public readonly string $foldedContent;

    /** @param list<string> $steps */
    private function __construct(
        public readonly int $number,
        public readonly string $title,
        public readonly ?string $area,
        public readonly string $goal,
        public readonly array $steps,
        public readonly ?string $safetyNote,
        string $content,
    ) {
        $this->foldedTitle = VietnameseText::fold($title);
        $this->foldedGoal = VietnameseText::fold($goal);
        $this->foldedContent = VietnameseText::fold($content);
    }

    /** Ưu tiên bản "dễ" (từng bước); bài chưa có bản dễ thì lấy dòng "Mục tiêu:" và các dòng đánh số trong phần chữ. */
    public static function fromView(array $view): self
    {
        $easy = $view['variants']['easy'] ?? [];
        $body = (string) $view['body'];
        $goal = trim((string) ($easy['goal'] ?? ''));
        if ($goal === '' && preg_match('/^\s*Mục tiêu\s*:\s*(.+)$/mu', $body, $m) === 1) {
            $goal = trim($m[1]);
        }
        $steps = array_column($easy['steps'] ?? [], 'text');
        if ($steps === []) {
            preg_match_all('/^\s*\d+[.)]\s+(.+)$/mu', $body, $m);
            $steps = $m[1];
        }
        $note = trim((string) ($easy['safety_note'] ?? ''));
        $content = implode("\n", [...$steps, $note, $body, (string) ($view['next_step'] ?? '')]);
        return new self(
            (int) $view['lesson'],
            (string) $view['title'],
            $view['area_code'] ?? null,
            $goal,
            array_values(array_map(static fn(string $s): string => trim($s), $steps)),
            $note === '' ? null : $note,
            $content,
        );
    }
}
