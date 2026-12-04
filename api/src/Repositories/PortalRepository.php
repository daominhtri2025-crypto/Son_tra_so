<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Bản lưu đệm dữ liệu lấy từ cổng phường (bảng portal_snapshots). */
final class PortalRepository
{
    /** @return array<string, mixed>|null */
    public function find(string $feed): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM portal_snapshots WHERE feed = ?');
        $stmt->execute([$feed]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function saveSuccess(string $feed, string $sourceUrl, ?string $json, int $count, string $now): void
    {
        Database::connection()->prepare(
            'INSERT INTO portal_snapshots (feed, source_url, data_json, item_count, fetched_at, attempted_at, last_error)
             VALUES (?, ?, ?, ?, ?, ?, NULL)
             ON DUPLICATE KEY UPDATE source_url = VALUES(source_url), data_json = VALUES(data_json), item_count = VALUES(item_count),
               fetched_at = VALUES(fetched_at), attempted_at = VALUES(attempted_at), last_error = NULL'
        )->execute([$feed, $sourceUrl, $json, $count, $now, $now]);
    }

    /** Ghi lần thử thất bại; dữ liệu đã lưu trước đó được giữ nguyên. */
    public function saveFailure(string $feed, string $sourceUrl, string $error, string $now): void
    {
        Database::connection()->prepare(
            'INSERT INTO portal_snapshots (feed, source_url, attempted_at, last_error) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE attempted_at = VALUES(attempted_at), last_error = VALUES(last_error)'
        )->execute([$feed, $sourceUrl, $now, mb_substr($error, 0, 300)]);
    }
}
