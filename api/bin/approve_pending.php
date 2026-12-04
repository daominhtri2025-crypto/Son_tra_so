<?php

declare(strict_types=1);

/**
 * Quản trị viên phê duyệt và đăng MỘT LẦN mọi bài chưa đăng (nháp, chờ thẩm định, đã duyệt chờ đăng, cần cập nhật).
 * Đi đúng nghiệp vụ "Phê duyệt & Đăng bài" trên trang Quản trị: khóa phiên bản, ghi từng cơ quan còn thiếu là
 * method = admin kèm ghi chú "chưa có xác nhận của cơ quan chuyên môn", và ghi nhật ký. Chạy lại an toàn.
 *
 *   php api/bin/approve_pending.php --admin=admin@sontra.local          (chỉ liệt kê, không đổi gì)
 *   php api/bin/approve_pending.php --admin=admin@sontra.local --yes    (phê duyệt và đăng)
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Http\Container;
use SonTra\Services\EditorialService;
use SonTra\Support\Database;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$options = getopt('', ['admin:', 'yes']);
$email = is_string($options['admin'] ?? null) ? strtolower(trim($options['admin'])) : '';
$statement = Database::connection()->prepare("SELECT * FROM accounts WHERE email = ? AND role = 'admin' AND active = 1");
$statement->execute([$email]);
$admin = $statement->fetch(\PDO::FETCH_ASSOC);
if ($admin === false) {
    fwrite(STDERR, "Cần --admin=<email của một tài khoản Quản trị viên đang hoạt động>.\n");
    exit(1);
}

$pending = Database::connection()
    ->query("SELECT lesson_no, title, status, audience FROM lessons WHERE status <> 'published' AND deleted_at IS NULL ORDER BY lesson_no")
    ->fetchAll(\PDO::FETCH_ASSOC);
echo count($pending) . " bài chưa đăng.\n";
foreach ($pending as $row) {
    echo "  #{$row['lesson_no']} [{$row['status']}] {$row['title']}" . ($row['audience'] === 'volunteer' ? ' (chỉ tình nguyện viên)' : '') . "\n";
}
if (!isset($options['yes'])) {
    echo "Chưa đổi gì. Thêm --yes để phê duyệt và đăng.\n";
    exit(0);
}

$editorial = (new Container())->get(EditorialService::class);
$done = 0;
$failed = 0;
foreach ($pending as $row) {
    try {
        $editorial->approveAndPublish($admin, (int) $row['lesson_no']);
        $done++;
    } catch (\Throwable $e) {
        $failed++;
        fwrite(STDERR, "  Bài #{$row['lesson_no']} chưa đăng được: {$e->getMessage()}\n");
    }
}

$count = static fn(string $where): int => (int) Database::connection()->query("SELECT COUNT(*) FROM lessons WHERE deleted_at IS NULL AND {$where}")->fetchColumn();
echo "Đã phê duyệt và đăng {$done} bài" . ($failed > 0 ? ", {$failed} bài lỗi" : '') . ".\n";
echo 'Đang hiển thị: ' . $count("status = 'published' AND hidden = 0") . ' bài, trong đó người dân thấy '
    . $count("status = 'published' AND hidden = 0 AND audience = 'learner'") . " bài.\n";
echo "Ghi chú đã lưu cho phần cơ quan chưa tự xác nhận: \"" . EditorialService::ADMIN_APPROVAL_NOTE . "\".\n";
exit($failed > 0 ? 1 : 0);
