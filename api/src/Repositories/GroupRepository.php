<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use PDO;
use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Tổ dân phố và phân công tình nguyện viên theo tổ. */
final class GroupRepository
{
    /** @return list<array<string, mixed>> */
    public function all(): array
    {
        return Database::connection()->query('SELECT id, name, is_pilot FROM residential_groups ORDER BY name')->fetchAll();
    }

    /** @return list<array<string, mixed>> */
    public function forVolunteer(string $accountId): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT g.id, g.name, g.is_pilot FROM residential_groups g JOIN volunteer_groups v ON v.group_id = g.id
             WHERE v.account_id = ? ORDER BY g.name'
        );
        $stmt->execute([$accountId]);
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $stmt = Database::connection()->prepare('SELECT id, name FROM residential_groups WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findByName(string $name): ?array
    {
        $stmt = Database::connection()->prepare('SELECT id, name FROM residential_groups WHERE name = ?');
        $stmt->execute([$name]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function create(string $name): int
    {
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO residential_groups (name, created_at) VALUES (?, ?)')->execute([$name, Clock::nowUtc()]);
        return (int) $pdo->lastInsertId();
    }

    /** @return list<string> id các tình nguyện viên được giao tổ */
    public function volunteerIds(int $groupId): array
    {
        $stmt = Database::connection()->prepare('SELECT account_id FROM volunteer_groups WHERE group_id = ? ORDER BY account_id');
        $stmt->execute([$groupId]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    /** @param list<string> $accountIds */
    public function replaceVolunteers(int $groupId, array $accountIds): void
    {
        Database::transaction(function (PDO $pdo) use ($groupId, $accountIds): void {
            $pdo->prepare('DELETE FROM volunteer_groups WHERE group_id = ?')->execute([$groupId]);
            $insert = $pdo->prepare('INSERT INTO volunteer_groups (account_id, group_id) VALUES (?, ?)');
            foreach ($accountIds as $accountId) {
                $insert->execute([$accountId, $groupId]);
            }
        });
    }

    public function volunteerHasGroup(string $accountId, int $groupId): bool
    {
        $stmt = Database::connection()->prepare('SELECT 1 FROM volunteer_groups WHERE account_id = ? AND group_id = ?');
        $stmt->execute([$accountId, $groupId]);
        return $stmt->fetchColumn() !== false;
    }
}
