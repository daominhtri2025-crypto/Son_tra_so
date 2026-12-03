<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Thẻ đăng nhập QR. CSDL chỉ giữ SHA-256 của token in trên thẻ. */
final class LoginCardRepository
{
    public function insert(string $id, string $accountId, string $tokenHash, ?string $createdBy): void
    {
        Database::connection()->prepare(
            'INSERT INTO login_cards (id, account_id, token_hash, created_by, created_at) VALUES (?, ?, ?, ?, ?)'
        )->execute([$id, $accountId, $tokenHash, $createdBy, Clock::nowUtc()]);
    }

    /** @return array<string, mixed>|null thẻ còn hiệu lực */
    public function findActiveByTokenHash(string $tokenHash): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM login_cards WHERE token_hash = ? AND revoked_at IS NULL');
        $stmt->execute([$tokenHash]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return list<array<string, mixed>> */
    public function forAccount(string $accountId): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, created_at, last_used_at, revoked_at FROM login_cards WHERE account_id = ? ORDER BY created_at, id'
        );
        $stmt->execute([$accountId]);
        return $stmt->fetchAll();
    }

    public function touch(string $id): void
    {
        Database::connection()->prepare('UPDATE login_cards SET last_used_at = ? WHERE id = ?')->execute([Clock::nowUtc(), $id]);
    }

    /** Thu hồi mọi thẻ đang hiệu lực của tài khoản; trả về số thẻ bị thu hồi. */
    public function revokeAll(string $accountId): int
    {
        $stmt = Database::connection()->prepare('UPDATE login_cards SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL');
        $stmt->execute([Clock::nowUtc(), $accountId]);
        return $stmt->rowCount();
    }

    public function deleteForAccount(string $accountId): void
    {
        Database::connection()->prepare('DELETE FROM login_cards WHERE account_id = ?')->execute([$accountId]);
    }
}
