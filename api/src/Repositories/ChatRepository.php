<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Số liệu ẩn danh của trợ lý hỏi đáp (bảng chat_questions). */
final class ChatRepository
{
    public function record(string $askedAt, string $intent, ?int $lessonNo, bool $matched, bool $quick, ?string $question): void
    {
        Database::connection()
            ->prepare('INSERT INTO chat_questions (asked_at, intent, lesson_no, matched, quick, question) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$askedAt, $intent, $lessonNo, (int) $matched, (int) $quick, $question]);
    }

    /** @return list<array<string, mixed>> số lượt theo chủ đề, nhiều trước */
    public function countsByIntent(string $sinceUtc): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT intent, COUNT(*) AS total, SUM(matched) AS answered FROM chat_questions WHERE asked_at >= ? GROUP BY intent ORDER BY total DESC, intent'
        );
        $stmt->execute([$sinceUtc]);
        return $stmt->fetchAll();
    }

    /** @return list<array<string, mixed>> câu chưa trả lời được, mới trước */
    public function unanswered(string $sinceUtc, int $limit): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT asked_at, question FROM chat_questions WHERE matched = 0 AND question IS NOT NULL AND asked_at >= ? ORDER BY id DESC LIMIT ' . $limit
        );
        $stmt->execute([$sinceUtc]);
        return $stmt->fetchAll();
    }
}
