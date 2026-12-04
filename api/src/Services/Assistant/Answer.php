<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

/** Khuôn chung của mọi câu trả lời gửi về trình duyệt. */
final class Answer
{
    private const MAX_STEPS = 4;

    /**
     * @param array{steps?:list<string>, note?:?string, lessons?:list<array<string, mixed>>, news?:list<array<string, mixed>>,
     *   links?:list<array{label:string, path:string}>, suggestions?:list<string>, offerCallback?:bool, matched?:bool} $parts
     * @return array<string, mixed>
     */
    public static function make(string $kind, string $intent, string $text, array $parts = []): array
    {
        return ['kind' => $kind, 'intent' => $intent, 'text' => $text] + $parts + [
            'steps' => [], 'note' => null, 'lessons' => [], 'news' => [], 'links' => [], 'suggestions' => [],
            'offerCallback' => false, 'matched' => true,
        ];
    }

    /** Tóm tắt một bài: mục tiêu, vài bước đầu, lưu ý an toàn và nút mở bài. @param list<array<string, mixed>> $cards */
    public static function lesson(string $intent, Lesson $first, array $cards): array
    {
        $more = count($first->steps) > self::MAX_STEPS ? ' Còn bước nữa trong bài.' : '';
        $text = "Bài \"{$first->title}\"" . ($first->goal === '' ? '.' : ': ' . rtrim($first->goal, '. ') . '.')
            . ($first->steps === [] ? ' Bác bấm vào bài để xem.' : $more . ' Các bước chính:');
        return self::make('answer', $intent, $text, [
            'steps' => array_slice($first->steps, 0, self::MAX_STEPS),
            'note' => $first->safetyNote,
            'lessons' => $cards,
        ]);
    }
}
