<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Dọn dữ liệu hết hạn cho tác vụ nền. Mỗi hàm trả về số dòng đã xóa. */
final class MaintenanceRepository
{
    public function purgeSessions(string $beforeUtc): int
    {
        return $this->delete('DELETE FROM sessions WHERE expires_at < ?', $beforeUtc);
    }

    public function purgeRateLimits(string $beforeUtc): int
    {
        return $this->delete('DELETE FROM rate_limits WHERE window_start < ?', $beforeUtc);
    }

    public function purgePasswordResets(string $beforeUtc): int
    {
        return $this->delete('DELETE FROM password_resets WHERE expires_at < ?', $beforeUtc);
    }

    public function purgeChatQuestions(string $beforeUtc): int
    {
        return $this->delete('DELETE FROM chat_questions WHERE asked_at < ?', $beforeUtc);
    }

    /** Khóa tư vấn của MySQL: true nếu giành được ngay (không chờ). */
    public function tryLock(string $name): bool
    {
        $stmt = Database::connection()->prepare('SELECT GET_LOCK(?, 0)');
        $stmt->execute([$name]);
        return (int) $stmt->fetchColumn() === 1;
    }

    public function releaseLock(string $name): void
    {
        Database::connection()->prepare('SELECT RELEASE_LOCK(?)')->execute([$name]);
    }

    private function delete(string $sql, string $beforeUtc): int
    {
        $stmt = Database::connection()->prepare($sql);
        $stmt->execute([$beforeUtc]);
        return $stmt->rowCount();
    }
}
