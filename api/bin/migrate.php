<?php

declare(strict_types=1);

/**
 * Áp dụng các migration chưa chạy trong database/migrations (mỗi tệp đúng một lần). An toàn chạy lại.
 * Dùng: php api/bin/migrate.php            — áp dụng
 *       php api/bin/migrate.php --status   — chỉ xem migration nào đã/chưa áp dụng
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Support\Database;
use SonTra\Support\Migrator;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$migrator = Migrator::forApp(Database::connection());

try {
    if (in_array('--status', $argv, true)) {
        $applied = $migrator->applied();
        foreach ($migrator->available() as $migration) {
            echo (isset($applied[$migration['version']]) ? '  [đã áp dụng] ' : '  [chưa]       ') . $migration['name'] . "\n";
        }
        exit(0);
    }
    $done = $migrator->migrate();
} catch (RuntimeException $e) {
    fwrite(STDERR, 'Lỗi migration: ' . $e->getMessage() . "\n");
    exit(1);
}

if ($done === []) {
    echo "CSDL đã ở phiên bản mới nhất, không có migration nào cần chạy.\n";
} else {
    echo 'Đã áp dụng ' . count($done) . " migration:\n";
    foreach ($done as $name) {
        echo "  - {$name}\n";
    }
}
