<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Nhật ký kiểm toán: chỉ ghi thêm, không sửa, không xóa. */
final class AuditRepository
{
    /** @param array<string, mixed> $detail */
    public function record(?string $actorId, string $action, ?string $targetId, array $detail = []): void
    {
        Database::connection()->prepare(
            'INSERT INTO audit_log (actor_id, action, target_id, detail_json, created_at) VALUES (?, ?, ?, ?, ?)'
        )->execute([
            $actorId,
            $action,
            $targetId,
            $detail === [] ? null : json_encode($detail, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            Clock::nowUtc(),
        ]);
    }

    /** @return list<array<string, mixed>> */
    public function forTarget(string $targetId): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT action, actor_id, detail_json, created_at FROM audit_log WHERE target_id = ? ORDER BY id'
        );
        $stmt->execute([$targetId]);
        return $stmt->fetchAll();
    }
}
