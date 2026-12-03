<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Cài đặt chung dạng khóa-giá trị (bảng site_settings). */
final class SettingsRepository
{
    public function get(string $key): ?string
    {
        $stmt = Database::connection()->prepare('SELECT setting_value FROM site_settings WHERE setting_key = ?');
        $stmt->execute([$key]);
        $value = $stmt->fetchColumn();
        return $value === false ? null : (string) $value;
    }

    public function set(string $key, string $value): void
    {
        Database::connection()->prepare(
            'INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)'
        )->execute([$key, $value, Clock::nowUtc()]);
    }

    public function delete(string $key): void
    {
        Database::connection()->prepare('DELETE FROM site_settings WHERE setting_key = ?')->execute([$key]);
    }
}
