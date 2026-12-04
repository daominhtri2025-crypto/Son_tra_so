<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

/** Câu hỏi gợi ý chỉ gồm việc website đang thật sự trả lời được. */
final class Suggestions
{
    private const SAFETY = 'Gặp cuộc gọi lừa đảo thì làm sao?';
    private const CONTACT = 'Liên hệ hỗ trợ 1022';

    /** @param array<string, array<string, mixed>> $topics */
    public function __construct(private readonly array $topics)
    {
    }

    /** @return list<string> */
    public function for(SiteKnowledge $site, int $limit = 4): array
    {
        $questions = [];
        foreach ($this->topics as $topic) {
            if (!isset($topic['ask'])) {
                continue;
            }
            $ready = match ($topic['source'] ?? 'lessons') {
                'news' => $site->news() !== [],
                'schedule' => $site->schedule() !== [],
                'areas' => $site->lessons() !== [],
                default => $site->cards($topic['lessons'] ?? []) !== [],
            };
            if ($ready) {
                $questions[] = $topic['ask'];
            }
        }
        // Chừa hai chỗ cuối cho câu phòng lừa đảo và liên hệ.
        return [...array_slice($questions, 0, max(0, $limit - 2)), self::SAFETY, self::CONTACT];
    }
}
