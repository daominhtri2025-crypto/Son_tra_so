<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Phiếu quan sát trước–sau: phiên đo, mức năng lực theo miền, thang tự tin. */
final class ObservationRepository
{
    /** @return array<string, mixed>|null */
    public function findByClientId(string $learnerId, string $clientId): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM assessment_sessions WHERE learner_id = ? AND client_id = ?');
        $stmt->execute([$learnerId, $clientId]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /**
     * @param array<string, mixed> $session
     * @param array<string, ?int> $levels mã miền => mức (null = chưa đánh giá)
     * @param array<string, int> $confidence mã câu hỏi => điểm 1–5
     */
    public function insert(array $session, array $levels, array $confidence): int
    {
        return Database::transaction(function (\PDO $pdo) use ($session, $levels, $confidence): int {
            $columns = array_keys($session);
            $pdo->prepare(sprintf(
                'INSERT INTO assessment_sessions (%s) VALUES (%s)',
                implode(', ', $columns),
                implode(', ', array_fill(0, count($columns), '?'))
            ))->execute(array_values($session));
            $id = (int) $pdo->lastInsertId();
            $result = $pdo->prepare('INSERT INTO competency_results (session_id, area_code, level) VALUES (?, ?, ?)');
            foreach ($levels as $area => $level) {
                $result->execute([$id, $area, $level]);
            }
            $rating = $pdo->prepare('INSERT INTO confidence_ratings (session_id, item_code, score) VALUES (?, ?, ?)');
            foreach ($confidence as $item => $score) {
                $rating->execute([$id, $item, $score]);
            }
            return $id;
        });
    }

    /** @return list<array<string, mixed>> các phiên của người học, kèm mức và tự tin */
    public function forLearner(string $learnerId): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT s.*, a.full_name AS assessor_name FROM assessment_sessions s JOIN accounts a ON a.id = s.assessor_id
             WHERE s.learner_id = ? ORDER BY s.created_at, s.id'
        );
        $stmt->execute([$learnerId]);
        $sessions = $stmt->fetchAll();
        $levels = $pdo->prepare('SELECT area_code, level FROM competency_results WHERE session_id = ?');
        $ratings = $pdo->prepare('SELECT item_code, score FROM confidence_ratings WHERE session_id = ?');
        foreach ($sessions as &$s) {
            $levels->execute([$s['id']]);
            $s['levels'] = $levels->fetchAll(\PDO::FETCH_KEY_PAIR);
            $ratings->execute([$s['id']]);
            $s['confidence'] = $ratings->fetchAll(\PDO::FETCH_KEY_PAIR);
        }
        return $sessions;
    }

    public function clearNotesForLearner(string $learnerId): void
    {
        Database::connection()->prepare('UPDATE assessment_sessions SET note = NULL WHERE learner_id = ?')->execute([$learnerId]);
    }
}
