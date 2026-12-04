<?php

declare(strict_types=1);

/**
 * Lấy lịch công tác, danh bạ điện thoại và tin nổi bật từ cổng phường Sơn Trà.
 *   php api/bin/portal_sync.php                 (cả ba nguồn)
 *   php api/bin/portal_sync.php --feed=news     (schedule | directory | news)
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Http\Container;
use SonTra\Services\Portal\PortalFeed;
use SonTra\Services\Portal\PortalSyncService;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$name = getopt('', ['feed:'])['feed'] ?? null;
$feeds = $name === null ? PortalFeed::cases() : array_filter([PortalFeed::tryFrom((string) $name)]);
if ($feeds === []) {
    fwrite(STDERR, "Nguồn không hợp lệ. Dùng: schedule, directory hoặc news.\n");
    exit(1);
}

$failed = false;
foreach ((new Container())->get(PortalSyncService::class)->sync(array_values($feeds)) as $result) {
    echo ($result['ok'] ? 'ĐẠT ' : 'LỖI ') . "{$result['label']}: {$result['message']}\n";
    $failed = $failed || !$result['ok'];
}
exit($failed ? 1 : 0);
