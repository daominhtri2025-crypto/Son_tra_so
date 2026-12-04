<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Domain\VietnameseText;

/**
 * Tìm trong nội dung các bài đang đăng (tên, mục tiêu, từng bước, lưu ý). Nhờ vậy bài mới thêm hoặc vừa sửa
 * được tìm thấy mà không phải khai từ khóa. Tên bài nặng điểm nhất; hai từ đi liền nhau nặng hơn từ rời.
 */
final class LessonSearch
{
    private const MIN_SCORE = 10;

    /** @param list<string> $stopwords */
    public function __construct(private readonly array $stopwords)
    {
    }

    /** @return list<string> từ có nghĩa trong câu đã bỏ dấu */
    public function words(string $folded): array
    {
        return array_values(array_filter(
            array_diff(explode(' ', $folded), $this->stopwords),
            static fn(string $w): bool => strlen($w) > 1,
        ));
    }

    /** @param array<int, Lesson> $lessons @return list<int> số bài đủ liên quan, sát nhất trước */
    public function rank(string $folded, array $lessons): array
    {
        $words = array_values(array_unique($this->words($folded)));
        if ($words === []) {
            return [];
        }
        $all = explode(' ', $folded);
        $pairs = [];
        for ($i = 1; $i < count($all); $i++) {
            // Cặp từ phải có ít nhất một từ có nghĩa.
            if (in_array($all[$i - 1], $words, true) || in_array($all[$i], $words, true)) {
                $pairs[] = $all[$i - 1] . ' ' . $all[$i];
            }
        }
        $scores = [];
        foreach ($lessons as $no => $lesson) {
            $score = $matched = $titleHits = $pairHits = 0;
            foreach ($words as $word) {
                $inTitle = VietnameseText::contains($lesson->foldedTitle, $word);
                $weight = $inTitle ? 5 : (VietnameseText::contains($lesson->foldedGoal, $word) ? 3
                    : (VietnameseText::contains($lesson->foldedContent, $word) ? 1 : 0));
                $score += $weight;
                $matched += $weight > 0 ? 1 : 0;
                $titleHits += $inTitle ? 1 : 0;
            }
            foreach ($pairs as $pair) {
                $weight = VietnameseText::contains($lesson->foldedTitle, $pair) ? 6
                    : (VietnameseText::contains($lesson->foldedGoal, $pair) ? 4
                    : (VietnameseText::contains($lesson->foldedContent, $pair) ? 3 : 0));
                $score += $weight;
                $pairHits += $weight > 0 ? 1 : 0;
            }
            // Phải khớp quá nửa số từ, và khớp ở tên bài hoặc thành cụm: tránh gắn bài chỉ vì trùng một từ chung.
            $enough = $matched * 2 >= count($words)
                && ($titleHits >= min(2, count($words)) || ($pairHits > 0 && $score >= self::MIN_SCORE));
            if ($enough) {
                $scores[$no] = $score;
            }
        }
        arsort($scores);
        return array_keys($scores);
    }
}
