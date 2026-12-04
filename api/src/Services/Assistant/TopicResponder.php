<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Domain\VietnameseText;

/**
 * Hiểu ý theo cách nói đời thường. Chủ đề khớp cụm từ dài nhất thắng; mỗi chủ đề lấy câu trả lời từ một nguồn
 * của website: bài học (mặc định), tin tức, lịch công tác, danh bạ, miền năng lực hoặc kênh hỗ trợ.
 */
final class TopicResponder implements Responder
{
    private const MAX_NEWS = 3;

    /** @param array<string, array<string, mixed>> $topics */
    public function __construct(private readonly array $topics, private readonly LessonSearch $search)
    {
    }

    public function respond(string $folded, SiteKnowledge $site): ?array
    {
        // "M5", "miền m5": hỏi thẳng một miền năng lực.
        if (preg_match('/\bm([0-7])\b/', $folded, $m) === 1) {
            return $this->area('M' . $m[1], $site);
        }
        [$key, $heard] = $this->match($folded);
        if ($key === null) {
            return null;
        }
        $topic = $this->topics[$key];
        return match ($topic['source'] ?? 'lessons') {
            'news' => $this->news($key, $folded, $site),
            'schedule' => $this->schedule($key, $site),
            'directory' => Answer::make('contact', $key, 'Số điện thoại các cơ quan, cán bộ phường ở trang Danh bạ (lấy từ cổng phường). Việc khẩn cấp thì gọi 113.', [
                'links' => [['label' => 'Mở Danh bạ điện thoại', 'path' => '/danh-ba']],
            ]),
            'areas' => $this->areas($folded, $site),
            'contact' => Answer::make('contact', $key, 'Bác bấm số dưới đây trên điện thoại để gọi, hoặc để lại số cho tình nguyện viên gọi lại.', [
                'lessons' => $site->cards($topic['lessons'] ?? []),
                'offerCallback' => true,
            ]),
            default => $this->lessons($key, $topic, $heard, $folded, $site),
        };
    }

    /** @return array{0: ?string, 1: list<string>} chủ đề thắng và các cụm từ đã nghe thấy */
    private function match(string $folded): array
    {
        $best = null;
        $bestScore = 0;
        $bestHeard = [];
        foreach ($this->topics as $key => $topic) {
            $heard = array_values(array_filter($topic['keywords'], static fn(string $p): bool => VietnameseText::contains($folded, $p)));
            foreach ($topic['patterns'] ?? [] as $pattern) {
                if (preg_match($pattern, $folded, $m) === 1) {
                    $heard[] = trim($m[0]);
                }
            }
            // 'weight' < 1: chủ đề chung chung nhường chủ đề cụ thể ("học gì để dùng Zalo" là hỏi Zalo).
            $score = array_sum(array_map('strlen', $heard)) * ($topic['weight'] ?? 1);
            if ($score > $bestScore) {
                [$best, $bestScore, $bestHeard] = [$key, $score, $heard];
            }
        }
        return [$best, $bestHeard];
    }

    /** Bài khai trong chủ đề đứng trước; bài mới (chưa chủ đề nào nhận) được bổ sung nếu tên hoặc nội dung đúng việc hỏi. */
    private function lessons(string $key, array $topic, array $heard, string $folded, SiteKnowledge $site): array
    {
        $claimed = array_merge(...array_values(array_map(static fn(array $t): array => $t['lessons'] ?? [], $this->topics)));
        $fresh = array_diff_key($site->lessons(), array_flip($claimed));
        $titled = array_keys(array_filter($fresh, static fn(Lesson $l): bool => VietnameseText::containsAny($l->foldedTitle, $heard)));
        $cards = $site->cards([...$topic['lessons'], ...$titled]) ?: $site->cards($this->search->rank($folded, $fresh));
        if ($cards === []) {
            return Answer::make('answer', $key, "Hiện trang chưa đăng bài về {$topic['label']}. Bác nhờ tình nguyện viên hướng dẫn trực tiếp nhé.", ['offerCallback' => true]);
        }
        $answer = Answer::lesson($key, $site->lessons()[$cards[0]['lesson']], $cards);
        if (isset($topic['intro'])) {
            return ['text' => $topic['intro'] . ' ' . $answer['text'], 'offerCallback' => true] + $answer;
        }
        return $answer;
    }

    private function news(string $key, string $folded, SiteKnowledge $site): array
    {
        $all = $site->news();
        $link = ['label' => 'Xem tất cả tin', 'path' => '/tin-tuc'];
        if ($all === []) {
            return Answer::make('answer', $key, 'Hiện trang chưa có tin mới. Bác mở trang Tin tức để xem lại sau.', ['links' => [$link]]);
        }
        // Hỏi "tin về lũ lụt": ưu tiên tin có từ đó trong tiêu đề.
        $words = array_diff($this->search->words($folded), ['tin', 'tuc', 'moi', 'phuong', 'xem', 'nhat', 'thong', 'bao', 'noi', 'bat', 'son', 'tra']);
        $related = array_filter($all, static function (array $n) use ($words): bool {
            $title = VietnameseText::fold($n['title']);
            return $words !== [] && count(array_filter($words, static fn(string $w): bool => VietnameseText::contains($title, $w))) >= min(2, count($words));
        });
        return Answer::make('answer', $key, $related !== [] ? 'Tin liên quan trên trang. Bác chạm vào tin để đọc:' : 'Tin mới nhất trên trang. Bác chạm vào tin để đọc:', [
            'news' => array_slice(array_values($related !== [] ? $related : $all), 0, self::MAX_NEWS),
            'links' => [$link],
        ]);
    }

    private function schedule(string $key, SiteKnowledge $site): array
    {
        $items = $site->schedule();
        $link = ['label' => 'Mở Lịch công tác', 'path' => '/lich-cong-tac'];
        $text = $items === []
            ? 'Trang chưa lấy được lịch công tác từ cổng phường. Bác mở trang Lịch công tác để xem liên kết gốc.'
            : "Lịch mới nhất trang đang có: {$items[0]['title']}.";
        return Answer::make('answer', $key, $text, ['links' => [$link]]);
    }

    /** Hỏi "học gì trước", "có những miền nào": đếm bài đang đăng theo M0–M7; hỏi đúng tên miền thì mở miền đó. */
    private function areas(string $folded, SiteKnowledge $site): array
    {
        $areas = $site->areas();
        foreach ($areas as $area) {
            if (VietnameseText::contains($folded, VietnameseText::fold($area['name']))) {
                return $this->area($area['code'], $site);
            }
        }
        $counts = array_count_values(array_filter(array_map(static fn(Lesson $l): ?string => $l->area, $site->lessons())));
        $lines = array_map(
            static fn(array $a): string => "{$a['code']} {$a['name']}: " . (isset($counts[$a['code']]) ? "{$counts[$a['code']]} bài" : 'chưa có bài'),
            $areas,
        );
        // Người mới: một bài dùng máy cơ bản và một bài phòng lừa đảo.
        $firstOf = static function (string $code) use ($site): ?int {
            foreach ($site->lessons() as $lesson) {
                if ($lesson->area === $code) {
                    return $lesson->number;
                }
            }
            return null;
        };
        return Answer::make('answer', 'mien', 'Mới bắt đầu thì bác học M0 (dùng điện thoại) trước, rồi M5 (phòng lừa đảo). Bài đang có theo 8 miền:', [
            'steps' => $lines,
            'lessons' => $site->cards(array_filter([$firstOf('M0'), $firstOf('M5')], 'is_int')),
            'links' => [['label' => 'Xem tất cả bài học', 'path' => '/bai-hoc']],
        ]);
    }

    private function area(string $code, SiteKnowledge $site): array
    {
        $name = array_column($site->areas(), 'name', 'code')[$code] ?? '';
        $numbers = array_keys(array_filter($site->lessons(), static fn(Lesson $l): bool => $l->area === $code));
        $title = trim("{$code} {$name}");
        $text = $numbers === []
            ? "Miền {$title} hiện chưa có bài đăng. Bác chọn miền khác, hoặc nhờ tình nguyện viên hướng dẫn."
            : "Miền {$title} đang có " . count($numbers) . ' bài. Bác chạm vào bài muốn học:';
        return Answer::make('answer', 'mien', $text, [
            'lessons' => $site->cards($numbers, 4),
            'links' => [['label' => 'Xem tất cả bài học', 'path' => '/bai-hoc']],
            'offerCallback' => $numbers === [],
        ]);
    }
}
