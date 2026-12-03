<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Ca trực hỗ trợ và yêu cầu "Nhờ người gọi lại". */
final class SupportRepository
{
    private const REQUEST_UPDATABLE = ['status', 'assigned_to', 'note', 'first_contact_at', 'resolved_at'];
    private const OPEN_STATUSES = "('new','assigned','contacted','unreachable')";

    /** @return array<string, mixed>|null ca đang trực tại thời điểm $nowUtc */
    public function currentShift(string $nowUtc): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT * FROM support_shifts WHERE starts_at <= ? AND ends_at > ? ORDER BY starts_at DESC LIMIT 1'
        );
        $stmt->execute([$nowUtc, $nowUtc]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return list<array<string, mixed>> ca chưa kết thúc */
    public function upcomingShifts(string $nowUtc): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT s.*, a.full_name AS volunteer_name FROM support_shifts s JOIN accounts a ON a.id = s.volunteer_id
             WHERE s.ends_at > ? ORDER BY s.starts_at'
        );
        $stmt->execute([$nowUtc]);
        return $stmt->fetchAll();
    }

    public function createShift(string $volunteerId, string $phone, string $startsAt, string $endsAt): int
    {
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO support_shifts (volunteer_id, phone_display, starts_at, ends_at) VALUES (?, ?, ?, ?)')
            ->execute([$volunteerId, $phone, $startsAt, $endsAt]);
        return (int) $pdo->lastInsertId();
    }

    public function deleteShift(int $id): bool
    {
        $stmt = Database::connection()->prepare('DELETE FROM support_shifts WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->rowCount() === 1;
    }

    /** @param array<string, mixed> $row */
    public function insertRequest(array $row): int
    {
        $pdo = Database::connection();
        $columns = array_keys($row);
        $pdo->prepare(sprintf(
            'INSERT INTO support_requests (%s) VALUES (%s)',
            implode(', ', $columns),
            implode(', ', array_fill(0, count($columns), '?'))
        ))->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    }

    /** @return array<string, mixed>|null */
    public function findRequest(int $id): ?array
    {
        $stmt = Database::connection()->prepare(self::selectRequests() . ' WHERE r.id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findRequestByClientId(string $clientId): ?array
    {
        $stmt = Database::connection()->prepare(self::selectRequests() . ' WHERE r.client_id = ?');
        $stmt->execute([$clientId]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /**
     * Hàng đợi đang mở. $groupIds = null: mọi yêu cầu (quản trị); ngược lại: các tổ được giao và yêu cầu chưa rõ tổ.
     *
     * @param list<int>|null $groupIds
     * @return list<array<string, mixed>>
     */
    public function openQueue(?array $groupIds): array
    {
        $where = 'r.status IN ' . self::OPEN_STATUSES;
        $values = [];
        if ($groupIds !== null) {
            $scope = $groupIds === [] ? '' : 'r.group_id IN (' . implode(', ', array_fill(0, count($groupIds), '?')) . ') OR ';
            $where .= ' AND (' . $scope . 'r.group_id IS NULL)';
            $values = $groupIds;
        }
        $stmt = Database::connection()->prepare(self::selectRequests() . ' WHERE ' . $where . ' ORDER BY r.created_at');
        $stmt->execute($values);
        return $stmt->fetchAll();
    }

    /** @param array<string, mixed> $fields */
    public function updateRequest(int $id, array $fields): void
    {
        $sets = [];
        $values = [];
        foreach ($fields as $column => $value) {
            if (!in_array($column, self::REQUEST_UPDATABLE, true)) {
                throw new \InvalidArgumentException('Cột không được phép cập nhật: ' . $column);
            }
            $sets[] = $column . ' = ?';
            $values[] = $value;
        }
        $values[] = $id;
        Database::connection()->prepare('UPDATE support_requests SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($values);
    }

    /** @return list<array<string, mixed>> */
    public function requestsForAccount(string $accountId): array
    {
        $stmt = Database::connection()->prepare(self::selectRequests() . ' WHERE r.account_id = ? ORDER BY r.created_at');
        $stmt->execute([$accountId]);
        return $stmt->fetchAll();
    }

    /** Xóa dữ liệu định danh trong các yêu cầu của tài khoản (B10), giữ số liệu tổng hợp. */
    public function anonymizeForAccount(string $accountId): void
    {
        Database::connection()->prepare(
            "UPDATE support_requests SET full_name = 'Người học đã xóa dữ liệu', phone = '', topic = '', note = NULL, account_id = NULL
             WHERE account_id = ?"
        )->execute([$accountId]);
    }

    private static function selectRequests(): string
    {
        return 'SELECT r.*, g.name AS group_name, l.title AS lesson_title, a.full_name AS assignee_name
            FROM support_requests r
            LEFT JOIN residential_groups g ON g.id = r.group_id
            LEFT JOIN lessons l ON l.lesson_no = r.lesson_no
            LEFT JOIN accounts a ON a.id = r.assigned_to';
    }
}
