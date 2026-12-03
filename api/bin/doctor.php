<?php

declare(strict_types=1);

/**
 * Kiểm tra môi trường trước khi chạy: phiên bản PHP, extension, tệp cấu hình, kết nối CSDL, bảng.
 * Dùng: php api/bin/doctor.php   (in ra OK / LỖI cho từng mục, kèm cách sửa)
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Support\Database;
use SonTra\Support\Env;
use SonTra\Support\Migrator;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$failures = 0;
$line = static function (bool $ok, string $label, string $fix = '') use (&$failures): void {
    echo ($ok ? '[OK]   ' : '[LỖI]  ') . $label . "\n";
    if (!$ok) {
        $failures++;
        if ($fix !== '') {
            echo '         → ' . $fix . "\n";
        }
    }
};

echo "PHP " . PHP_VERSION . " — đường dẫn php.ini: " . (php_ini_loaded_file() ?: 'không có') . "\n\n";

$line(version_compare(PHP_VERSION, '8.1.0', '>='), 'Phiên bản PHP ≥ 8.1', 'Cài PHP 8.1 trở lên.');
foreach (['pdo', 'pdo_mysql', 'curl', 'mbstring', 'fileinfo', 'dom', 'json'] as $ext) {
    $line(extension_loaded($ext), "Extension {$ext}", "Mở php.ini, bỏ dấu ; trước dòng extension={$ext}, rồi khởi động lại terminal.");
}

$envFile = __DIR__ . '/../.env';
$line(is_file($envFile), 'Tệp api/.env tồn tại', 'Chạy: cp api/.env.example api/.env (Windows: copy api\\.env.example api\\.env)');
if (is_file($envFile)) {
    $line(Env::get('DB_NAME') !== '', 'DB_NAME đã đặt', 'Mở api/.env và đặt DB_NAME=sontra_so');
}

if (extension_loaded('pdo_mysql') && Env::get('DB_NAME') !== '') {
    try {
        $pdo = Database::connection();
        $line(true, 'Kết nối MySQL: ' . Env::get('DB_USER') . '@' . Env::get('DB_HOST') . ':' . Env::get('DB_PORT', '3306') . '/' . Env::get('DB_NAME'));
        $info = $pdo->query('SELECT VERSION() AS v, @@port AS p')->fetch();
        echo "         Máy chủ thực tế: MySQL/MariaDB {$info['v']}, cổng {$info['p']}\n";
        $databases = $pdo->query('SHOW DATABASES')->fetchAll(\PDO::FETCH_COLUMN);
        echo "         Các CSDL trên máy chủ này: " . implode(', ', array_diff($databases, ['information_schema', 'mysql', 'performance_schema', 'sys'])) . "\n";
        echo "         → Nếu CSDL '" . Env::get('DB_NAME') . "' không có trong danh sách trên, bạn đang nhìn nhầm máy chủ (ví dụ SQL Server). Tạo CSDL bằng: php api/bin/create_database.php\n";
        // Trạng thái migration: thiếu migration nào thì báo đúng tên để chạy migrate.php.
        $migrator = Migrator::forApp($pdo);
        $applied = $migrator->applied();
        $pending = array_values(array_filter($migrator->available(), static fn(array $m): bool => !isset($applied[$m['version']])));
        $line(
            $pending === [],
            'Cơ sở dữ liệu đã áp dụng đủ ' . count($migrator->available()) . ' migration' . ($pending ? ' (chưa chạy: ' . implode(', ', array_column($pending, 'name')) . ')' : ''),
            'Chạy: php api/bin/migrate.php'
        );
        if ($pending === []) {
            $count = (int) $pdo->query('SELECT COUNT(*) FROM lessons')->fetchColumn();
            $line($count > 0, "Có nội dung bài học ({$count} bài)", 'Chạy: php api/bin/seed.php rồi php api/bin/seed_phase1.php');
            $admins = (int) $pdo->query("SELECT COUNT(*) FROM accounts WHERE role = 'admin' AND active = 1")->fetchColumn();
            $line($admins > 0, "Có tài khoản Quản trị viên ({$admins})", 'Chạy: php api/bin/create_admin.php email@vi-du.vn "Họ và tên"');
        }
    } catch (\Throwable $e) {
        $line(false, 'Kết nối MySQL: ' . $e->getMessage(), 'Kiểm tra MySQL đang chạy, DB_USER, DB_PASS, DB_NAME trong api/.env.');
    }
}

echo "\n" . ($failures === 0 ? 'Môi trường sẵn sàng.' : "Còn {$failures} mục cần sửa.") . "\n";
exit($failures === 0 ? 0 : 1);
