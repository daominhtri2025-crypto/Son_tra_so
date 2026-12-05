<?php

declare(strict_types=1);

/**
 * Phiên đăng nhập an toàn khi quên đăng xuất (cookie phiên, rảnh quá lâu, đóng trình duyệt) và
 * Quản trị sửa ảnh tin đã đăng (không bị lần lấy tin tự động ghi đè).
 */

use SonTra\Domain\SessionPolicy;

echo "[Tích hợp] Phiên: cookie phiên, hết hạn khi rảnh hoặc khi trang không còn mở\n";
$login = static function (string $ip) use ($router): array {
    $r = call($router, 'POST', '/auth/login', ['email' => 'admin@t.test', 'password' => 'AdminPass2026!'], null, [], $ip);
    return [$r, cookieFrom($r)];
};
[$r, $c] = $login('10.9.0.1');
$sc = (string) ($r->headers['Set-Cookie'] ?? '');
check($c !== null && !str_contains($sc, 'Max-Age') && !str_contains($sc, 'Expires'), 'Cookie phiên: không có Max-Age/Expires (đóng trình duyệt là mất)');
check(($r->body['user']['session']['idleMinutes'] ?? null) === 30 && ($r->body['user']['session']['heartbeatSeconds'] ?? null) === 120,
    'Giao diện nhận thời gian rảnh tối đa 30 phút và chu kỳ duy trì 2 phút cho cán bộ');
$hash = hash('sha256', (string) $c);
$exp = (string) $pdo->query("SELECT expires_at FROM sessions WHERE token_hash = '{$hash}'")->fetchColumn();
check(abs(strtotime($exp . ' UTC') - (time() + SessionPolicy::aliveSeconds('admin'))) <= 5, 'Phiên cán bộ mới chỉ sống 5 phút nếu trang không còn gửi tín hiệu');

// Đóng trình duyệt/tắt máy: không còn yêu cầu nào, hạn "còn mở trang" trôi qua.
$pdo->exec("UPDATE sessions SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE token_hash = '{$hash}'");
$me = call($router, 'GET', '/me', [], $c, [], '10.9.0.2');
check(($me->body['authenticated'] ?? true) === false, 'Đóng trình duyệt quá 5 phút (kể cả khi trình duyệt khôi phục cookie): phải đăng nhập lại');

[, $c] = $login('10.9.0.3');
$hash = hash('sha256', (string) $c);
$pdo->exec("UPDATE sessions SET expires_at = UTC_TIMESTAMP() + INTERVAL 1 MINUTE WHERE token_hash = '{$hash}'");
$hb = call($router, 'POST', '/auth/heartbeat', [], $c, [], '10.9.0.4');
$exp = (string) $pdo->query("SELECT expires_at FROM sessions WHERE token_hash = '{$hash}'")->fetchColumn();
check($hb->status === 200 && strtotime($exp . ' UTC') > time() + 240, 'Tín hiệu duy trì trang gia hạn phiên thêm 5 phút');

// Trang vẫn mở nhưng không ai thao tác 31 phút: tín hiệu duy trì không cứu được phiên.
$pdo->exec("UPDATE sessions SET last_active_at = UTC_TIMESTAMP() - INTERVAL 31 MINUTE WHERE token_hash = '{$hash}'");
$hb = call($router, 'POST', '/auth/heartbeat', [], $c, [], '10.9.0.5');
check($hb->status === 401 && str_contains((string) ($hb->headers['Set-Cookie'] ?? ''), 'Max-Age=0'), 'Rảnh quá 30 phút: tín hiệu duy trì bị từ chối, xóa cookie');
check($pdo->query("SELECT COUNT(*) FROM sessions WHERE token_hash = '{$hash}'")->fetchColumn() == 0, 'Phiên rảnh quá lâu bị xóa khỏi CSDL');

[, $c] = $login('10.9.0.6');
$hash = hash('sha256', (string) $c);
$pdo->exec("UPDATE sessions SET last_active_at = UTC_TIMESTAMP() - INTERVAL 20 MINUTE WHERE token_hash = '{$hash}'");
call($router, 'POST', '/auth/heartbeat', [], $c, [], '10.9.0.7');
$la = (string) $pdo->query("SELECT last_active_at FROM sessions WHERE token_hash = '{$hash}'")->fetchColumn();
check(strtotime($la . ' UTC') < time() - 1100, 'Tín hiệu duy trì không tính là thao tác (không kéo dài thời gian rảnh)');
call($router, 'GET', '/admin/hero-slides', [], $c, [], '10.9.0.8');
$la = (string) $pdo->query("SELECT last_active_at FROM sessions WHERE token_hash = '{$hash}'")->fetchColumn();
check(strtotime($la . ' UTC') >= time() - 5, 'Thao tác thật (gọi API) đặt lại mốc rảnh');

// Hạn tuyệt đối 12 giờ dù luôn thao tác.
$pdo->exec("UPDATE sessions SET created_at = UTC_TIMESTAMP() - INTERVAL 12 HOUR WHERE token_hash = '{$hash}'");
$me = call($router, 'GET', '/me', [], $c, [], '10.9.0.9');
check(($me->body['authenticated'] ?? true) === false, 'Quá 12 giờ kể từ lúc đăng nhập: phải đăng nhập lại');

// Phiên tạo trước khi nâng cấp (last_active_at NULL) vẫn dùng được, tính rảnh từ lúc tạo.
[, $c] = $login('10.9.0.10');
$hash = hash('sha256', (string) $c);
$pdo->exec("UPDATE sessions SET last_active_at = NULL WHERE token_hash = '{$hash}'");
$me = call($router, 'GET', '/me', [], $c, [], '10.9.0.11');
check(($me->body['authenticated'] ?? false) === true, 'Phiên cũ chưa có mốc thao tác vẫn hợp lệ sau khi nâng cấp');
check(SessionPolicy::idleSeconds('learner') === 3600 && SessionPolicy::aliveSeconds('learner') === 3600
    && SessionPolicy::aliveSeconds('volunteer') === 300 && SessionPolicy::aliveSeconds('reviewer') === 300,
    'Học viên: 60 phút; tình nguyện viên, thẩm định: như quản trị');
$adminCookieEdit = $c;

echo "[Tích hợp] Quản trị sửa ảnh tin đã đăng\n";
$newsRow = $pdo->query("SELECT * FROM news WHERE source = 'sontra_gov' ORDER BY id LIMIT 1")->fetch(PDO::FETCH_ASSOC);
$newsId = (int) $newsRow['id'];
$mediaDir = \SonTra\Services\MediaService::directory();
$prefix = \SonTra\Services\MediaService::publicPrefix();
// Hai ảnh "tải lên" (giả lập kết quả /admin/media đã nén WebP và GIF).
file_put_contents($mediaDir . '/image-thaythe01.webp', "RIFF\x00\x00\x00\x00WEBPVP8 ");
file_put_contents($mediaDir . '/image-thaythe02.gif', 'GIF89a');
$main = $prefix . '/image-thaythe01.webp';
$extra = $prefix . '/image-thaythe02.gif';

$r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => $main], $volCookie, [], '10.9.1.1');
check($r->status === 403, 'Tình nguyện viên không được sửa tin');
$r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => '/uploads/media/../../.env'], $adminCookieEdit, [], '10.9.1.2');
check($r->status === 400, 'Đường dẫn ảnh lạ (thoát thư mục) bị từ chối');
$r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => $prefix . '/image-khong-co.webp'], $adminCookieEdit, [], '10.9.1.3');
check($r->status === 400, 'Ảnh không còn tệp trên máy chủ bị từ chối');
$r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => $main, 'gallery' => [$extra, $main]], $adminCookieEdit, [], '10.9.1.4');
check($r->status === 200 && $r->body['news']['image_url'] === $main && $r->body['news']['gallery'] === [$extra]
    && $r->body['news']['images_edited'] === true, 'Thay ảnh đại diện, thêm ảnh GIF trong bài, bỏ ảnh trùng');
$r = call($router, 'PUT', "/admin/news/{$newsId}", ['title' => 'Tiêu đề đã sửa tay', 'summary' => 'Tóm tắt đã sửa tay'], $adminCookieEdit, [], '10.9.1.5');
check($r->status === 200 && $r->body['news']['title'] === 'Tiêu đề đã sửa tay' && $r->body['news']['image_url'] === $main,
    'Sửa tiêu đề, tóm tắt không đụng ảnh');

$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.9.1.6');
$after = $pdo->query("SELECT * FROM news WHERE id = {$newsId}")->fetch(PDO::FETCH_ASSOC);
check($r->body['results'][0]['ok'] === true && $after['image_url'] === $main && json_decode((string) $after['gallery_json'], true) === [$extra]
    && $after['title'] === 'Tiêu đề đã sửa tay', 'Lấy tin tự động lần sau giữ nguyên ảnh và tiêu đề Quản trị đã sửa');
@unlink($mediaDir . '/image-thaythe02.gif');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.9.1.7');
$after = $pdo->query("SELECT * FROM news WHERE id = {$newsId}")->fetch(PDO::FETCH_ASSOC);
check(!str_contains($r->body['results'][0]['message'], 'tải lại ảnh') && json_decode((string) $after['gallery_json'], true) === [$extra],
    'Ảnh Quản trị chọn bị mất tệp: không lấy ảnh cổng đè lên, chờ Quản trị tải lại');

$r = call($router, 'PUT', "/admin/news/{$newsId}", ['imageUrl' => null, 'gallery' => []], $adminCookieEdit, [], '10.9.1.8');
check($r->status === 200 && $r->body['news']['image_url'] === null && $r->body['news']['gallery'] === [], 'Bỏ hết ảnh của tin');
$r = call($router, 'PUT', "/admin/news/{$newsId}", ['gallery' => array_fill(0, 7, $main)], $adminCookieEdit, [], '10.9.1.9');
check($r->status === 200, 'Ảnh trùng trong danh sách được gộp');
$r = call($router, 'PUT', "/admin/news/999999", ['title' => 'Không có tin này'], $adminCookieEdit, [], '10.9.1.10');
check($r->status === 404, 'Sửa tin không tồn tại → 404');
@unlink($mediaDir . '/image-thaythe01.webp');
