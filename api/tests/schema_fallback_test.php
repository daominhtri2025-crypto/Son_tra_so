<?php

declare(strict_types=1);

/**
 * Host đã chép mã mới nhưng CSDL chưa chạy migration 0012 (sự cố 05/12/2026: đăng nhập Quản trị báo
 * "Lỗi xử lý yêu cầu trên máy chủ"). Đăng nhập, phiên và sửa tin phải chạy được ở chế độ dự phòng;
 * /api/health phải chỉ ra migration còn thiếu.
 */

use SonTra\Support\SchemaFallback;

echo "[Tích hợp] CSDL chưa chạy migration 0012: đăng nhập không được sập\n";
$h = call($router, 'GET', '/health', [], null, [], '10.9.2.1');
check($h->status === 200 && $h->body['ok'] === true && $h->body['pendingMigrations'] === [], '/health: CSDL đủ migration');

$pdo->exec('ALTER TABLE sessions DROP COLUMN last_active_at');
$pdo->exec('ALTER TABLE news DROP COLUMN images_edited_at');
$pdo->exec("DELETE FROM schema_migrations WHERE version = '0012'");
SchemaFallback::reset();
$logFile = tempnam(sys_get_temp_dir(), 'st-log');
$oldLog = ini_set('error_log', $logFile);
try {
    $h = call($router, 'GET', '/health', [], null, [], '10.9.2.2');
    check($h->body['ok'] === false && $h->body['pendingMigrations'] === ['0012'], '/health chỉ ra đúng migration 0012 chưa chạy');

    $r = call($router, 'POST', '/auth/login', ['email' => 'admin@t.test', 'password' => 'AdminPass2026!'], null, [], '10.9.2.3');
    $c = cookieFrom($r);
    check($r->status === 200 && $c !== null, 'Thiếu cột sessions.last_active_at: Quản trị vẫn đăng nhập được');
    $me = call($router, 'GET', '/me', [], $c, [], '10.9.2.4');
    check(($me->body['authenticated'] ?? false) === true, 'Phiên dự phòng dùng được cho các yêu cầu sau');
    $hb = call($router, 'POST', '/auth/heartbeat', [], $c, [], '10.9.2.5');
    check($hb->status === 200, 'Tín hiệu duy trì trang chạy ở chế độ dự phòng');
    $hash = hash('sha256', (string) $c);
    $pdo->exec("UPDATE sessions SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE token_hash = '{$hash}'");
    $me = call($router, 'GET', '/me', [], $c, [], '10.9.2.6');
    check(($me->body['authenticated'] ?? true) === false, 'Chế độ dự phòng vẫn hủy phiên khi trang không còn mở');

    $r = call($router, 'POST', '/auth/login', ['email' => 'admin@t.test', 'password' => 'AdminPass2026!'], null, [], '10.9.2.7');
    $c = cookieFrom($r);
    $newsId = (int) $pdo->query('SELECT id FROM news ORDER BY id LIMIT 1')->fetchColumn();
    $r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => null, 'gallery' => []], $c, [], '10.9.2.8');
    check($r->status === 200, 'Thiếu cột news.images_edited_at: sửa ảnh tin vẫn lưu được');

    $log = (string) file_get_contents($logFile);
    check(substr_count($log, 'CHƯA CHẠY MIGRATION 0012_phien_ranh_va_anh_tin (thiếu cột sessions.last_active_at)') === 1
        && str_contains($log, 'php api/bin/migrate.php'), 'error_log ghi MỘT dòng nêu đúng migration thiếu và cách sửa');
} finally {
    ini_set('error_log', (string) $oldLog);
    @unlink($logFile);
    SchemaFallback::reset();
    $pdo->exec('ALTER TABLE sessions ADD COLUMN last_active_at DATETIME NULL');
    $pdo->exec('ALTER TABLE news ADD COLUMN images_edited_at DATETIME NULL');
    foreach (\SonTra\Support\Migrator::forApp($pdo)->available() as $m) {
        if ($m['version'] === '0012') {
            $pdo->prepare('INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, UTC_TIMESTAMP())')
                ->execute([$m['version'], $m['name'], $m['checksum']]);
        }
    }
}
$h = call($router, 'GET', '/health', [], null, [], '10.9.2.9');
check($h->body['ok'] === true, 'Sau khi khôi phục cột và ghi nhận migration: /health báo đủ');

