<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;
use SonTra\Support\SchemaFallback;

/**
 * Phiên đăng nhập lưu dưới dạng băm SHA-256 của token; token gốc chỉ nằm trong cookie.
 *
 * Cột sessions.last_active_at có từ migration 0012. Nếu host đã cập nhật mã nhưng chưa chạy migration,
 * kho này chạy ở chế độ dự phòng (không theo dõi thời gian rảnh) thay vì làm hỏng đăng nhập,
 * và ghi nhật ký nêu rõ migration còn thiếu (SchemaFallback).
 */
final class SessionRepository
{
    private const MIGRATION = '0012_phien_ranh_va_anh_tin';
    private const EFFECT = 'Đăng nhập vẫn chạy ở chế độ dự phòng, CHƯA tự đăng xuất khi rảnh 30 phút.';

    public function create(string $tokenHash, string $accountId, string $expiresAt): void
    {
        $now = Clock::nowUtc();
        if (!$this->legacy()) {
            try {
                Database::connection()->prepare(
                    'INSERT INTO sessions (token_hash, account_id, expires_at, created_at, last_active_at) VALUES (?, ?, ?, ?, ?)'
                )->execute([$tokenHash, $accountId, $expiresAt, $now, $now]);
                return;
            } catch (\PDOException $e) {
                $this->fallbackOrRethrow($e);
            }
        }
        Database::connection()->prepare(
            'INSERT INTO sessions (token_hash, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
        )->execute([$tokenHash, $accountId, $expiresAt, $now]);
    }

    /**
     * @return array<string, mixed>|null  bản ghi tài khoản nếu phiên còn hạn, kèm session_expires_at,
     *                                    session_created_at, session_last_active_at
     */
    public function findActiveAccount(string $tokenHash): ?array
    {
        $sql = 'SELECT a.*, s.expires_at AS session_expires_at, s.created_at AS session_created_at,
                       %s AS session_last_active_at, %d AS session_idle_tracked
                FROM sessions s JOIN accounts a ON a.id = s.account_id
                WHERE s.token_hash = ? AND s.expires_at > ?';
        if (!$this->legacy()) {
            try {
                $stmt = Database::connection()->prepare(sprintf($sql, 's.last_active_at', 1));
                $stmt->execute([$tokenHash, Clock::nowUtc()]);
                $row = $stmt->fetch();
                return $row === false ? null : $row;
            } catch (\PDOException $e) {
                $this->fallbackOrRethrow($e);
            }
        }
        $stmt = Database::connection()->prepare(sprintf($sql, 'NULL', 0));
        $stmt->execute([$tokenHash, Clock::nowUtc()]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** Gia hạn phiên; $lastActiveAt null thì giữ nguyên mốc thao tác cuối (tín hiệu duy trì trang). */
    public function touch(string $tokenHash, string $expiresAt, ?string $lastActiveAt): void
    {
        if ($lastActiveAt === null || $this->legacy()) {
            Database::connection()->prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
                ->execute([$expiresAt, $tokenHash]);
            return;
        }
        Database::connection()->prepare('UPDATE sessions SET expires_at = ?, last_active_at = ? WHERE token_hash = ?')
            ->execute([$expiresAt, $lastActiveAt, $tokenHash]);
    }

    /** CSDL chưa có cột last_active_at (chưa chạy migration 0012). */
    private function legacy(): bool
    {
        return SchemaFallback::knownMissing('sessions', 'last_active_at');
    }

    private function fallbackOrRethrow(\PDOException $e): void
    {
        if (!SchemaFallback::isUnknownColumn($e, 'last_active_at')) {
            throw $e;
        }
        SchemaFallback::markMissing('sessions', 'last_active_at', self::MIGRATION, self::EFFECT);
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
