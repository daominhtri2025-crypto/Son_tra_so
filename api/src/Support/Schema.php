<?php

declare(strict_types=1);

namespace SonTra\Support;

use PDO;

/**
 * Giữ lại để tương thích: trước đây áp dụng database/schema.sql. Nay chuyển sang Migrator
 * (database/migrations/NNNN_*.sql, có bảng theo dõi schema_migrations).
 */
final class Schema
{
    /** @return int số migration vừa áp dụng */
    public static function apply(PDO $pdo): int
    {
        return count((new Migrator($pdo))->migrate());
    }
}
