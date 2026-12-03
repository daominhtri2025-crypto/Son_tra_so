<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Lớp học tại tổ dân phố và danh sách đăng ký (trên web hoặc nhập lại từ phiếu giấy). */
final class ClassRepository
{
    /** @param array<string, mixed> $row */
    public function insert(array $row): int
    {
        $pdo = Database::connection();
        $columns = array_keys($row);
        $pdo->prepare(sprintf(
            'INSERT INTO class_sessions (%s) VALUES (%s)',
            implode(', ', $columns),
            implode(', ', array_fill(0, count($columns), '?'))
        ))->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $stmt = Database::connection()->prepare(self::selectSessions() . ' WHERE c.id = ? GROUP BY c.id');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /**
     * Lớp từ 30 ngày trước trở đi. $groupIds = null: mọi tổ.
     *
     * @param list<int>|null $groupIds
     * @return list<array<string, mixed>>
     */
    public function list(?array $groupIds): array
    {
        $where = 'c.starts_at >= ?';
        $values = [Clock::inUtc('-30 days')];
        if ($groupIds !== null) {
            if ($groupIds === []) {
                return [];
            }
            $where .= ' AND c.group_id IN (' . implode(', ', array_fill(0, count($groupIds), '?')) . ')';
            $values = array_merge($values, $groupIds);
        }
        $stmt = Database::connection()->prepare(self::selectSessions() . ' WHERE ' . $where . ' GROUP BY c.id ORDER BY c.starts_at');
        $stmt->execute($values);
        return $stmt->fetchAll();
    }

    public function addRegistration(int $sessionId, string $fullName, ?string $phone, ?string $accountId, string $source, ?string $enteredBy): int
    {
        $pdo = Database::connection();
        $pdo->prepare(
            'INSERT INTO class_registrations (session_id, full_name, phone, account_id, source, entered_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([$sessionId, $fullName, $phone, $accountId, $source, $enteredBy, Clock::nowUtc()]);
        return (int) $pdo->lastInsertId();
    }

    /** @return list<array<string, mixed>> */
    public function registrations(int $sessionId): array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM class_registrations WHERE session_id = ? ORDER BY id');
        $stmt->execute([$sessionId]);
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function findRegistration(int $id): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM class_registrations WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function setAttended(int $id, bool $attended): void
    {
        Database::connection()->prepare('UPDATE class_registrations SET attended = ? WHERE id = ?')->execute([$attended ? 1 : 0, $id]);
    }

    /** @return list<array<string, mixed>> */
    public function registrationsForAccount(string $accountId): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT r.*, c.title, c.starts_at FROM class_registrations r JOIN class_sessions c ON c.id = r.session_id WHERE r.account_id = ?'
        );
        $stmt->execute([$accountId]);
        return $stmt->fetchAll();
    }

    public function anonymizeForAccount(string $accountId): void
    {
        Database::connection()->prepare(
            "UPDATE class_registrations SET full_name = 'Người học đã xóa dữ liệu', phone = NULL, account_id = NULL WHERE account_id = ?"
        )->execute([$accountId]);
    }

    private static function selectSessions(): string
    {
        return 'SELECT c.*, g.name AS group_name, a.full_name AS facilitator_name,
                COUNT(r.id) AS registered, COALESCE(SUM(r.attended), 0) AS attended
            FROM class_sessions c
            JOIN residential_groups g ON g.id = c.group_id
            LEFT JOIN accounts a ON a.id = c.facilitator_id
            LEFT JOIN class_registrations r ON r.session_id = c.id';
    }
}
