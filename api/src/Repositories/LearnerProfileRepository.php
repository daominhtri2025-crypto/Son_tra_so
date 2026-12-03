<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Hồ sơ học viên do tình nguyện viên cấp (tổ, băm số điện thoại, PIN). */
final class LearnerProfileRepository
{
    private const SELECT = 'SELECT p.*, a.full_name, a.learner_code, a.phone, a.active, g.name AS group_name
        FROM learner_profiles p JOIN accounts a ON a.id = p.account_id
        LEFT JOIN residential_groups g ON g.id = p.group_id';

    /** @param array{account_id:string, group_id:?int, phone_hash:?string, pin_hash:string, created_by:?string} $row */
    public function insert(array $row): void
    {
        $now = Clock::nowUtc();
        Database::connection()->prepare(
            'INSERT INTO learner_profiles (account_id, group_id, phone_hash, pin_hash, pin_updated_at, created_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([$row['account_id'], $row['group_id'], $row['phone_hash'], $row['pin_hash'], $now, $row['created_by'], $now]);
    }

    /** @return array<string, mixed>|null */
    public function find(string $accountId): ?array
    {
        $stmt = Database::connection()->prepare(self::SELECT . ' WHERE p.account_id = ?');
        $stmt->execute([$accountId]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findByPhoneHash(string $phoneHash): ?array
    {
        $stmt = Database::connection()->prepare(self::SELECT . ' WHERE p.phone_hash = ?');
        $stmt->execute([$phoneHash]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function updatePin(string $accountId, string $pinHash): void
    {
        Database::connection()->prepare('UPDATE learner_profiles SET pin_hash = ?, pin_updated_at = ? WHERE account_id = ?')
            ->execute([$pinHash, Clock::nowUtc(), $accountId]);
    }

    public function delete(string $accountId): void
    {
        Database::connection()->prepare('DELETE FROM learner_profiles WHERE account_id = ?')->execute([$accountId]);
    }
}
