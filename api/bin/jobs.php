<?php

declare(strict_types=1);

/**
 * Tác vụ nền: dọn phiên hết hạn, bộ đếm cũ, liên kết khôi phục cũ; đánh dấu bài đến hạn rà soát 6 tháng.
 * Cron của cPanel (mỗi 15 phút):  php /home/<tài-khoản>/public_html/api/bin/jobs.php
 * Không có Cron: đặt JOBS_TOKEN rồi gọi POST /api/jobs/run kèm header X-Jobs-Token, hoặc chỉ cần mở trang quản trị.
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Http\Container;
use SonTra\Services\JobsService;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$result = (new Container())->get(JobsService::class)->run('cron');
if (!$result['ran']) {
    echo "Đang có tiến trình khác chạy tác vụ nền, bỏ qua lần này.\n";
    exit(0);
}
foreach ($result['results'] as $name => $count) {
    echo "  {$name}: {$count}\n";
}
echo "Xong lúc {$result['lastRunAt']}.\n";
