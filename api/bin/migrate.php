<?php

declare(strict_types=1);

/**
 * Áp dụng các migration chưa chạy (api/database/migrations/NNNN_*.sql). An toàn chạy lại.
 *   php api/bin/migrate.php            chạy migration còn thiếu
 *   php api/bin/migrate.php --status   chỉ xem trạng thái, không thay đổi CSDL
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Support\Database;
use SonTra\Support\Migrator;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$migrator = new Migrator(Database::connection());

try {
    if (in_array('--status', $argv, true)) {
        foreach ($migrator->status() as $row) {
            $state = $row['modified'] ? 'ĐÃ BỊ SỬA' : ($row['applied'] ? 'đã chạy ' . $row['applied_at'] . ' UTC' : 'chưa chạy');
            echo str_pad($row['name'], 40) . " {$state}\n";
        }
        exit(0);
    }
    $applied = $migrator->migrate();
} catch (Throwable $e) {
    fwrite(STDERR, 'Migration thất bại: ' . $e->getMessage() . "\n");
    exit(1);
}

if ($applied === []) {
    echo "CSDL đã ở phiên bản mới nhất, không có migration nào cần chạy.\n";
} else {
    echo 'Đã áp dụng ' . count($applied) . " migration:\n";
    foreach ($applied as $name) {
        echo "  - {$name}\n";
    }
}
