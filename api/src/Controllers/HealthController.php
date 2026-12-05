<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Support\Database;
use SonTra\Support\Migrator;

/**
 * GET /api/health — kiểm tra nhanh sau deploy, mở được bằng trình duyệt (không cần Terminal):
 * kết nối CSDL và số hiệu các migration CHƯA chạy. Chỉ trả số hiệu (vd "0012"), không lộ cấu hình.
 */
final class HealthController
{
    public function show(Request $req, array $params): Response
    {
        $pdo = Database::connection(); // lỗi kết nối → 503 do Database xử lý
        $available = array_column(Migrator::forApp($pdo)->available(), 'version');
        try {
            $applied = $pdo->query('SELECT version FROM schema_migrations')->fetchAll(\PDO::FETCH_COLUMN);
        } catch (\PDOException) {
            $applied = []; // chưa có bảng schema_migrations: chưa từng chạy migrate.php
        }
        $pending = array_values(array_diff($available, array_map('strval', $applied)));
        return Response::json(200, [
            'ok' => $pending === [],
            'database' => 'ok',
            'pendingMigrations' => $pending,
            'hint' => $pending === [] ? 'CSDL đã ở phiên bản mới nhất.'
                : 'Còn migration chưa chạy. Chạy: php api/bin/migrate.php (không có Terminal: Cron chạy một lần).',
        ], ['Cache-Control' => 'no-store']);
    }
}
