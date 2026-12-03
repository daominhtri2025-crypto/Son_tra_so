<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\SensitiveText;
use SonTra\Domain\VietnameseText;
use SonTra\Repositories\ChatRepository;
use SonTra\Repositories\RateLimitRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Trợ lý hỏi đáp chạy hoàn toàn trên máy chủ này (không gọi dịch vụ ngoài): khớp ý theo kho chủ đề
 * (api/knowledge/chat_topics.php) và các bài học ĐÃ ĐĂNG. Thứ tự xét: an toàn → chủ đề → liên hệ → chào → tìm theo tên bài.
 */
final class ChatService
{
    private const LIMIT = 60;          // câu hỏi mỗi địa chỉ IP
    private const WINDOW = 600;        // trong 10 phút
    private const MAX_STEPS = 4;
    private const MAX_LESSONS = 3;
    private const STATS_DAYS = 30;

    /** @var array<string, mixed>|null */
    private ?array $knowledge = null;

    public function __construct(
        private readonly LessonService $lessons,
        private readonly SupportService $support,
        private readonly ChatRepository $chats,
        private readonly RateLimitRepository $limits,
    ) {
    }

    /** @param array<string, mixed> $input {question, quick?} @return array<string, mixed> */
    public function ask(array $input, string $ip): array
    {
        $question = Validator::text($input['question'] ?? null, 'Câu hỏi', 2, 300);
        if ($this->limits->hit('chat:ip:' . $ip, self::WINDOW) > self::LIMIT) {
            throw new HttpException(429, 'Bác hỏi nhiều quá. Bác chờ vài phút, hoặc bấm số hỗ trợ để gọi trực tiếp nhé.');
        }
        $safe = SensitiveText::redact($question);
        $answer = $this->answer(VietnameseText::fold($safe));
        $this->remember($answer, ($input['quick'] ?? false) === true, $safe);
        return $answer + [
            'summary' => $safe,
            'redacted' => $safe !== $question,
            'supportPhone' => $this->support->info()['phone'],
        ];
    }

    /** @return array<string, mixed> thống kê nhu cầu hỏi trong 30 ngày, chỉ Quản trị viên */
    public function stats(array $admin): array
    {
        if ($admin['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
        $since = Clock::inUtc('-' . self::STATS_DAYS . ' days');
        $labels = ['khan_cap' => 'Đã bị lừa, khẩn cấp', 'canh_bao' => 'Hỏi về lừa đảo, OTP', 'lien_he' => 'Xin liên hệ hỗ trợ',
            'chao' => 'Chào hỏi', 'tim_bai' => 'Tìm theo tên bài', 'chua_ro' => 'Chưa trả lời được'];
        foreach ($this->knowledge()['topics'] as $key => $topic) {
            $labels[$key] = 'Chủ đề: ' . $topic['label'];
        }
        return [
            'days' => self::STATS_DAYS,
            'intents' => array_map(static fn(array $r): array => [
                'intent' => $r['intent'],
                'label' => $labels[$r['intent']] ?? $r['intent'],
                'total' => (int) $r['total'],
                'answered' => (int) $r['answered'],
            ], $this->chats->countsByIntent($since)),
            'unanswered' => array_map(static fn(array $r): array => [
                'question' => $r['question'],
                'askedAt' => Clock::toIso($r['asked_at']),
            ], $this->chats->unanswered($since, 50)),
        ];
    }

    /** @return array<string, mixed> {kind, intent, matched, text, steps, lessons, offerCallback} */
    private function answer(string $folded): array
    {
        $k = $this->knowledge();
        $published = [];
        foreach ($this->lessons->listFor(null) as $lesson) {
            $published[$lesson['lesson']] = $lesson;
        }
        return $this->safetyAnswer($folded, $published)
            ?? $this->topicAnswer($folded, $published)
            ?? (VietnameseText::containsAny($folded, $k['contact'])
                ? $this->reply('contact', 'lien_he', 'Bác bấm số dưới đây trên điện thoại để gọi, hoặc để lại số cho tình nguyện viên gọi lại.', [], $this->pick([3], $published), true)
                : null)
            ?? $this->titleAnswer($folded, $published)
            ?? (VietnameseText::containsAny($folded, $k['greeting'])
                ? $this->reply('greeting', 'chao', 'Chào bác. Bác muốn hỏi việc gì? Bác có thể chạm một câu hỏi có sẵn bên dưới.', [], [], false)
                : null)
            ?? $this->reply('fallback', 'chua_ro', 'Trợ lý chưa có hướng dẫn cho câu này. Bác thử hỏi ngắn hơn, hoặc nhờ tình nguyện viên gọi lại.', [], [], true, false);
    }

    private function safetyAnswer(string $folded, array $published): ?array
    {
        $safety = $this->knowledge()['safety'];
        $urgent = VietnameseText::containsAny($folded, $safety['urgent']['phrases'])
            || array_filter($safety['urgent']['patterns'], static fn(string $p): bool => preg_match($p, $folded) === 1) !== [];
        if (!$urgent && !VietnameseText::containsAny($folded, $safety['warning']['phrases'])) {
            return null;
        }
        $wanted = [];
        foreach ($safety['lessons'] as $phrase => $numbers) {
            if ($phrase !== 'default' && VietnameseText::contains($folded, (string) $phrase)) {
                $wanted = [...$wanted, ...$numbers];
            }
        }
        // Người đã bị hại: bài "Lỡ bị lừa rồi thì làm gì" đứng đầu.
        $wanted = $urgent ? [19, ...$wanted, ...$safety['lessons']['default']] : [...$wanted, ...$safety['lessons']['default']];
        $block = $safety[$urgent ? 'urgent' : 'warning'];
        return $this->reply($urgent ? 'emergency' : 'warning', $urgent ? 'khan_cap' : 'canh_bao', $block['text'], $block['steps'], $this->pick($wanted, $published), true);
    }

    private function topicAnswer(string $folded, array $published): ?array
    {
        $best = null;
        $bestScore = 0;
        foreach ($this->knowledge()['topics'] as $key => $topic) {
            $score = 0;
            foreach ($topic['keywords'] as $phrase) {
                if (VietnameseText::contains($folded, $phrase)) {
                    $score += strlen($phrase);
                }
            }
            if ($score > $bestScore) {
                [$best, $bestScore] = [$key, $score];
            }
        }
        if ($best === null) {
            return null;
        }
        $topic = $this->knowledge()['topics'][$best];
        $lessons = $this->pick($topic['lessons'], $published);
        if ($lessons === []) {
            return $this->reply('answer', $best, "Bài về {$topic['label']} đang chờ cơ quan chuyên môn duyệt nên chưa đăng. Bác có thể nhờ tình nguyện viên hướng dẫn.", [], [], true);
        }
        return $this->lessonReply($best, $published[$lessons[0]['lesson']], $lessons);
    }

    /** Tìm trong tên các bài đã đăng; cần khớp ít nhất 2 từ có nghĩa (hoặc đủ mọi từ nếu câu chỉ có 1 từ). */
    private function titleAnswer(string $folded, array $published): ?array
    {
        $words = array_values(array_unique(array_diff(explode(' ', $folded), $this->knowledge()['stopwords'], [''])));
        if ($words === []) {
            return null;
        }
        $scores = [];
        foreach ($published as $no => $lesson) {
            $title = VietnameseText::fold($lesson['title']);
            $hits = count(array_filter($words, static fn(string $w): bool => strlen($w) > 1 && VietnameseText::contains($title, $w)));
            if ($hits >= min(2, count($words))) {
                $scores[$no] = $hits;
            }
        }
        if ($scores === []) {
            return null;
        }
        arsort($scores);
        $lessons = $this->pick(array_keys($scores), $published);
        return $this->lessonReply('tim_bai', $published[$lessons[0]['lesson']], $lessons);
    }

    private function lessonReply(string $intent, array $first, array $lessons): array
    {
        $steps = $this->stepsOf($first);
        $text = $steps === []
            ? "Bác xem bài \"{$first['title']}\" bên dưới nhé."
            : "Mấy bước đầu của bài \"{$first['title']}\". Bác bấm vào bài để xem đầy đủ.";
        return $this->reply('answer', $intent, $text, $steps, $lessons, false);
    }

    /** Các bước lấy nguyên từ bài đã đăng: bản dễ nếu có, nếu không thì các dòng đánh số trong phần chữ. @return list<string> */
    private function stepsOf(array $lesson): array
    {
        $steps = array_column($lesson['variants']['easy']['steps'] ?? [], 'text');
        if ($steps === []) {
            preg_match_all('/^\s*\d+[.)]\s+(.+)$/mu', (string) $lesson['body'], $m);
            $steps = $m[1];
        }
        return array_slice(array_map(static fn(string $s): string => trim($s), $steps), 0, self::MAX_STEPS);
    }

    /** @param list<int> $numbers @return list<array{lesson:int, title:string, area:?string}> chỉ bài đã đăng */
    private function pick(array $numbers, array $published): array
    {
        $found = [];
        foreach (array_unique($numbers) as $no) {
            if (isset($published[$no])) {
                $found[] = ['lesson' => (int) $no, 'title' => $published[$no]['title'], 'area' => $published[$no]['area_code']];
            }
        }
        return array_slice($found, 0, self::MAX_LESSONS);
    }

    private function reply(string $kind, string $intent, string $text, array $steps, array $lessons, bool $offerCallback, bool $matched = true): array
    {
        return compact('kind', 'intent', 'matched', 'text', 'steps', 'lessons', 'offerCallback');
    }

    /**
     * Ghi số liệu ẩn danh. Chỉ giữ chữ của câu chưa trả lời được (đã che). Lỗi ghi (ví dụ chưa chạy migration)
     * không được làm người dân mất câu trả lời.
     */
    private function remember(array $answer, bool $quick, string $safe): void
    {
        try {
            $this->chats->record(
                Clock::nowUtc(),
                $answer['intent'],
                $answer['lessons'][0]['lesson'] ?? null,
                $answer['matched'],
                $quick,
                $answer['matched'] ? null : mb_substr($safe, 0, 300, 'UTF-8'),
            );
        } catch (\PDOException $e) {
            error_log('Không ghi được số liệu trợ lý hỏi đáp: ' . $e->getMessage());
        }
    }

    /** @return array<string, mixed> */
    private function knowledge(): array
    {
        return $this->knowledge ??= require __DIR__ . '/../../knowledge/chat_topics.php';
    }
}
