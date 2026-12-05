<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Phiên đăng nhập lưu dưới dạng băm SHA-256 của token; token gốc chỉ nằm trong cookie. */
final class SessionRepository
{
    public function create(string $tokenHash, string $accountId, string $expiresAt): void
    {
        $now = Clock::nowUtc();
        Database::connection()->prepare(
            'INSERT INTO sessions (token_hash, account_id, expires_at, created_at, last_active_at) VALUES (?, ?, ?, ?, ?)'
        )->execute([$tokenHash, $accountId, $expiresAt, $now, $now]);
    }

    /**
     * @return array<string, mixed>|null  bản ghi tài khoản nếu phiên còn hạn, kèm session_expires_at,
     *                                    session_created_at, session_last_active_at
     */
    public function findActiveAccount(string $tokenHash): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT a.*, s.expires_at AS session_expires_at, s.created_at AS session_created_at,
                    s.last_active_at AS session_last_active_at
             FROM sessions s JOIN accounts a ON a.id = s.account_id
             WHERE s.token_hash = ? AND s.expires_at > ?'
        );
        $stmt->execute([$tokenHash, Clock::nowUtc()]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** Gia hạn phiên; $lastActiveAt null thì giữ nguyên mốc thao tác cuối (tín hiệu duy trì trang). */
    public function touch(string $tokenHash, string $expiresAt, ?string $lastActiveAt): void
    {
        if ($lastActiveAt === null) {
            Database::connection()->prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
                ->execute([$expiresAt, $tokenHash]);
            return;
        }
        Database::connection()->prepare('UPDATE sessions SET expires_at = ?, last_active_at = ? WHERE token_hash = ?')
            ->execute([$expiresAt, $lastActiveAt, $tokenHash]);
    }

    public function delete(string $tokenHash): void
    {
        Database::connection()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([$tokenHash]);
    }

    /** Thu hồi mọi phiên của một tài khoản (đổi mật khẩu, vô hiệu hóa). */
    public function deleteForAccount(string $accountId): void
    {
        Database::connection()->prepare('DELETE FROM sessions WHERE account_id = ?')->execute([$accountId]);
    }

    public function purgeExpired(): void
    {
        Database::connection()->prepare('DELETE FROM sessions WHERE expires_at <= ?')->execute([Clock::nowUtc()]);
    }
}
