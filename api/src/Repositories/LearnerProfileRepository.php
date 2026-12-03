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

    /** @param array{account_id:string, group_id:?int, phone_hash:?string, pin_hash:string, created_by:?string, persona?:?string, birth_year_band?:?string, priority_flag?:int} $row */
    public function insert(array $row): void
    {
        $now = Clock::nowUtc();
        Database::connection()->prepare(
            'INSERT INTO learner_profiles (account_id, group_id, persona, birth_year_band, priority_flag, phone_hash, pin_hash, pin_updated_at, created_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $row['account_id'], $row['group_id'], $row['persona'] ?? null, $row['birth_year_band'] ?? null, $row['priority_flag'] ?? 0,
            $row['phone_hash'], $row['pin_hash'], $now, $row['created_by'], $now,
        ]);
    }

    public function updateDemographics(string $accountId, ?string $persona, ?string $birthYearBand, int $priorityFlag): void
    {
        Database::connection()->prepare('UPDATE learner_profiles SET persona = ?, birth_year_band = ?, priority_flag = ? WHERE account_id = ?')
            ->execute([$persona, $birthYearBand, $priorityFlag, $accountId]);
    }

    /** @return list<string> id học viên đang hoạt động của một tổ, theo mã học viên */
    public function idsInGroup(int $groupId): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT p.account_id FROM learner_profiles p JOIN accounts a ON a.id = p.account_id AND a.active = 1
             WHERE p.group_id = ? ORDER BY a.learner_code'
        );
        $stmt->execute([$groupId]);
        return $stmt->fetchAll(\PDO::FETCH_COLUMN);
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
