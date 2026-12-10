<?php

declare(strict_types=1);

/**
 * Nạp 24 bài Đợt 1 ở trạng thái NHÁP (chưa thẩm định) và gói "An toàn số tối thiểu". Chạy lại an toàn.
 * Dùng: php api/bin/seed.php && php api/bin/seed_phase1.php
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Http\Container;
use SonTra\Services\ContentSeeder;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$seeder = (new Container())->get(ContentSeeder::class);
$result = $seeder->seed(__DIR__ . '/../database/seed/lessons_phase1.json');
echo "Đã thêm {$result['inserted']} bài nháp (chưa được cơ quan chuyên môn duyệt), bổ sung hướng dẫn chụp ảnh cho {$result['briefsFilled']} bước, gán miền cho {$result['areasAssigned']} bài cũ, "
    . "gói An toàn số tối thiểu có {$result['bundleLessons']} bài, thêm Bản dễ/Bản đầy đủ cho {$result['variantsAdded']} bài cũ.\n";
echo "Các bài này CHƯA hiển thị cho người học. Gửi thẩm định ở Quản trị → Biên tập & Thẩm định.\n";
