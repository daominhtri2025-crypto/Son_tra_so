<?php

declare(strict_types=1);

namespace SonTra\Support;

/**
 * Khóa bí mật của ứng dụng dùng cho HMAC (băm số điện thoại, ký kết quả trắc nghiệm của khách).
 * Lấy từ APP_KEY nếu có; nếu không, tự sinh 256 bit một lần và lưu trong site_settings
 * để hosting không phải cấu hình thêm. Khóa không bao giờ trả về client.
 */
final class Secrets
{
    private const SETTING_KEY = 'app_secret';
    private static ?string $key = null;

    public static function hmac(string $purpose, string $data): string
    {
        return hash_hmac('sha256', $purpose . '|' . $data, self::key());
    }

    private static function key(): string
    {
        if (self::$key !== null) {
            return self::$key;
        }
        $fromEnv = Env::get('APP_KEY');
        if ($fromEnv !== '') {
            return self::$key = $fromEnv;
        }
        $pdo = Database::connection();
        // INSERT IGNORE: hai request đồng thời vẫn dùng chung một khóa (bản ghi đầu tiên thắng).
        $pdo->prepare('INSERT IGNORE INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)')
            ->execute([self::SETTING_KEY, bin2hex(random_bytes(32)), Clock::nowUtc()]);
        $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = ?');
        $stmt->execute([self::SETTING_KEY]);
        return self::$key = (string) $stmt->fetchColumn();
    }
}
