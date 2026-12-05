<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\MediaIntegrity;
use SonTra\Support\Database;
use SonTra\Support\Migrator;

/**
 * GET /api/health — kiểm tra nhanh sau deploy, mở được bằng trình duyệt (không cần Terminal):
 * kết nối CSDL, số hiệu các migration CHƯA chạy, và các tệp ảnh/âm thanh mà CSDL trỏ tới nhưng KHÔNG có
 * trong thư mục media của máy chủ (nguyên nhân khung ảnh hỏng). Không lộ cấu hình hay đường dẫn trên đĩa;
 * tên tệp media vốn đã công khai qua URL /uploads/media/.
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
        $media = MediaIntegrity::report();
        return Response::json(200, [
            'ok' => $pending === [],
            'database' => 'ok',
            'pendingMigrations' => $pending,
            'hint' => $pending === [] ? 'CSDL đã ở phiên bản mới nhất.'
                : 'Còn migration chưa chạy. Chạy: php api/bin/migrate.php (không có Terminal: Cron chạy một lần).',
            'media' => [
                'ok' => $media['missing_count'] === 0 && $media['directory_writable'],
                'directoryWritable' => $media['directory_writable'],
                'missingCount' => $media['missing_count'],
                'missing' => $media['missing'],
                'hint' => match (true) {
                    !$media['directory_writable'] => 'Thư mục public_html/uploads/media chưa có hoặc PHP không ghi được (quyền 755, đúng chủ sở hữu).',
                    $media['missing_count'] > 0 => 'CSDL trỏ tới tệp không có trên host. Tải các tệp này (từ máy đã tải ảnh lên, thư mục uploads/media) vào public_html/uploads/media, hoặc tải lại ảnh trong Quản trị.',
                    default => 'Mọi tệp ảnh, âm thanh mà CSDL trỏ tới đều có trên máy chủ.',
                },
            ],
        ], ['Cache-Control' => 'no-store']);
    }
}
