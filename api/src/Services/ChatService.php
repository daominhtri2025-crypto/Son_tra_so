<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\SensitiveText;
use SonTra\Domain\VietnameseText;
use SonTra\Repositories\ChatRepository;
use SonTra\Repositories\RateLimitRepository;
use SonTra\Services\Assistant\LessonSearch;
use SonTra\Services\Assistant\Responder;
use SonTra\Services\Assistant\SafetyResponder;
use SonTra\Services\Assistant\SearchResponder;
use SonTra\Services\Assistant\SiteKnowledge;
use SonTra\Services\Assistant\SmallTalkResponder;
use SonTra\Services\Assistant\Suggestions;
use SonTra\Services\Assistant\TopicResponder;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Trợ lý hỏi đáp chạy hoàn toàn trên máy chủ này (không gọi dịch vụ ngoài). Cách hiểu câu hỏi nằm ở
 * api/knowledge/chat_topics.php; nội dung trả lời lấy từ dữ liệu website đang hiển thị (SiteKnowledge).
 * Thứ tự xét: an toàn → chủ đề → tìm trong nội dung bài → chào hỏi hoặc gợi ý.
 */
final class ChatService
{
    private const LIMIT = 60;          // câu hỏi mỗi địa chỉ IP
    private const WINDOW = 600;        // trong 10 phút
    private const STATS_DAYS = 30;

    /** @var array<string, mixed>|null */
    private ?array $rules = null;

    public function __construct(
        private readonly SiteKnowledge $site,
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
        $site = clone $this->site;
        $answer = $this->answer(VietnameseText::fold($safe), $site);
        $this->remember($answer, ($input['quick'] ?? false) === true, $safe);
        return $answer + [
            'summary' => $safe,
            'redacted' => $safe !== $question,
            'supportPhone' => $site->supportPhone(),
        ];
    }

    /** @return list<string> câu hỏi gợi ý theo dữ liệu hiện hành */
    public function suggestions(): array
    {
        return (new Suggestions($this->rules()['topics']))->for(clone $this->site, 6);
    }

    /** @return array<string, mixed> thống kê nhu cầu hỏi trong 30 ngày, chỉ Quản trị viên */
    public function stats(array $admin): array
    {
        if ($admin['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
        $since = Clock::inUtc('-' . self::STATS_DAYS . ' days');
        $labels = ['khan_cap' => 'Đã bị lừa, khẩn cấp', 'canh_bao' => 'Hỏi về lừa đảo, OTP', 'chao' => 'Chào hỏi',
            'tim_bai' => 'Tìm trong nội dung bài', 'chua_ro' => 'Chưa trả lời được'];
        foreach ($this->rules()['topics'] as $key => $topic) {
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

    /** Chuỗi trách nhiệm: mắt xích đầu tiên trả lời được thì dừng; mắt xích cuối luôn trả lời. @return array<string, mixed> */
    private function answer(string $folded, SiteKnowledge $site): array
    {
        $rules = $this->rules();
        $search = new LessonSearch($rules['stopwords']);
        /** @var list<Responder> $chain */
        $chain = [
            new SafetyResponder($rules['safety']),
            new TopicResponder($rules['topics'], $search),
            new SearchResponder($search),
        ];
        foreach ($chain as $responder) {
            $answer = $responder->respond($folded, $site);
            if ($answer !== null) {
                return $answer;
            }
        }
        return (new SmallTalkResponder($rules, new Suggestions($rules['topics'])))->respond($folded, $site);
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
    private function rules(): array
    {
        return $this->rules ??= require __DIR__ . '/../../knowledge/chat_topics.php';
    }
}
