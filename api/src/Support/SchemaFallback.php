<?php

declare(strict_types=1);

namespace SonTra\Support;

use PDOException;

/**
 * Dự phòng khi mã mới đã lên host nhưng CSDL chưa chạy migration tương ứng (thiếu cột).
 *
 * Mục đích: một bước deploy bị quên (chưa chạy php api/bin/migrate.php) không được làm sập các chức năng
 * sống còn như đăng nhập. Nơi gọi bắt lỗi "Unknown column", chạy lại câu lệnh dạng cũ, và ghi MỘT dòng
 * nhật ký nêu đúng migration cần chạy để người vận hành tìm thấy trong error_log của host.
 */
final class SchemaFallback
{
    /** @var array<string, true> cột đã biết là thiếu trong yêu cầu/tiến trình này */
    private static array $missing = [];

    /** Lỗi MySQL/MariaDB 1054 (SQLSTATE 42S22) nói về đúng cột $column. */
    public static function isUnknownColumn(\Throwable $e, string $column): bool
    {
        if (!$e instanceof PDOException) {
            return false;
        }
        $driverCode = (int) ($e->errorInfo[1] ?? 0);
        $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
        return ($driverCode === 1054 || $sqlState === '42S22') && str_contains($e->getMessage(), $column);
    }

    /** Đã biết cột thiếu (khỏi thử câu lệnh mới lần nữa trong cùng tiến trình). */
    public static function knownMissing(string $table, string $column): bool
    {
        return isset(self::$missing["{$table}.{$column}"]);
    }

    /** Ghi nhận cột thiếu và ghi nhật ký một lần cho mỗi cột. */
    public static function markMissing(string $table, string $column, string $migration, string $effect): void
    {
        $key = "{$table}.{$column}";
        if (isset(self::$missing[$key])) {
            return;
        }
        self::$missing[$key] = true;
        error_log("[SonTra] CSDL CHƯA CHẠY MIGRATION {$migration} (thiếu cột {$key}). {$effect} "
            . 'Cách sửa: php api/bin/migrate.php (host không có Terminal: dùng Cron chạy một lần, '
            . 'xem HUONG_DAN_DEPLOY_LEN_HOST.md mục 11.6).');
    }

    /** Chỉ dùng trong kiểm thử: quên các cột đã đánh dấu thiếu. */
    public static function reset(): void
    {
        self::$missing = [];
    }
}
