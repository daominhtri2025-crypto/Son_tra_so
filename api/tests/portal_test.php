<?php

declare(strict_types=1);

/** Lịch công tác, danh bạ, tin nổi bật lấy từ cổng phường. Dùng cổng giả (portal_fixtures.php), không gọi mạng. */

use SonTra\Services\Portal\SontraParser;

echo "[Đơn vị] Đọc trang cổng phường\n";
$parser = new SontraParser();
check($parser->absolute('/Uploads/anh đẹp.jpg') === SontraParser::BASE . 'Uploads/anh%20%C4%91%E1%BA%B9p.jpg', 'Đường dẫn tương đối: ghép đúng cổng, mã hóa khoảng trắng và chữ có dấu');
check($parser->absolute('https://noi-khac.example/a.jpg') === null && $parser->absolute('//noi-khac.example/a') === null && $parser->absolute('javascript:alert(1)') === null,
    'Liên kết ngoài cổng hoặc javascript: bị bỏ');
check(mb_strlen($parser->shorten(str_repeat('chữ ', 300))) <= 301, 'Tóm tắt luôn ngắn, không chép nguyên bài');

echo "[Tích hợp] Dữ liệu từ cổng phường\n";
$pdo->exec('TRUNCATE TABLE portal_snapshots');
$r = call($router, 'GET', '/portal/schedule', [], null, [], '10.7.0.1');
check($r->status === 200 && $r->body['items'] === [] && $r->body['fetchedAt'] === null, 'Chưa lấy lần nào: trang công khai trả danh sách rỗng');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'all'], $volCookie, [], '10.7.0.2');
check($r->status === 403 && $portal->requested === [], 'Tình nguyện viên không được lấy dữ liệu, không gọi nguồn');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'khac'], $adminCookie, [], '10.7.0.3');
check($r->status === 400, 'Tên nguồn lạ bị từ chối');

$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'all'], $adminCookie, [], '10.7.0.4');
check($r->status === 200 && array_column($r->body['results'], 'ok') === [true, true, true], 'Quản trị lấy cả ba nguồn thành công');
$r = call($router, 'GET', '/portal/schedule', [], null, [], '10.7.0.5');
check($r->body['items'][0]['title'] === 'Lịch công tác tuần thử' && $r->body['items'][0]['date'] === '2026-09-14'
    && str_ends_with((string) $r->body['items'][0]['fileUrl'], '.pdf') && $r->body['stale'] === false && $r->body['fetchedAt'] !== null,
    'Lịch công tác: tiêu đề, ngày, tệp đính kèm, thời điểm cập nhật');
$r = call($router, 'GET', '/portal/directory', [], null, [], '10.7.0.6');
check(count($r->body['groups'][0]['people']) === 1 && $r->body['groups'][0]['people'][0]['phone'] === '0900.000001'
    && $r->body['groups'][0]['people'][0]['title'] === 'Trưởng phòng', 'Danh bạ: chỉ lấy người đang hiển thị, bỏ khối cổng đã chú thích đi');

$row = $pdo->query("SELECT * FROM news WHERE source = 'sontra_gov'")->fetch(PDO::FETCH_ASSOC);
check($row !== false && $row['content'] === null && mb_strlen($row['summary']) <= 301 && str_contains($row['source_url'], 'ID=900002')
    && $row['created_by'] === 'UBND phường Sơn Trà' && str_starts_with((string) $row['published_at'], '2026-08-06'),
    'Tin nổi bật: tóm tắt ngắn, ngày đăng, nguồn UBND phường, liên kết bài gốc');
check(str_starts_with((string) $row['image_url'], '/uploads/media/image-portal-') && count(json_decode((string) $row['gallery_json'], true)) === 1,
    'Ảnh được lưu trên máy chủ, ảnh ngoài cổng bị bỏ qua');
$r = call($router, 'GET', '/news', [], null, [], '10.7.0.7');
$item = array_values(array_filter($r->body['news'], static fn(array $n): bool => $n['source'] === 'sontra_gov'))[0] ?? null;
check($item !== null && count($item['gallery']) === 1, '/news trả kèm ảnh trong bài');

call($router, 'POST', "/admin/news/{$row['id']}/toggle", [], $adminCookie, [], '10.7.0.8');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.7.0.9');
check($r->body['results'][0]['added'] === 0 && (int) $pdo->query("SELECT hidden FROM news WHERE id = " . (int) $row['id'])->fetchColumn() === 1,
    'Lấy lại không tạo trùng và không bật lại tin quản trị đã ẩn');

$portal->down = true;
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'schedule'], $adminCookie, [], '10.7.0.10');
check($r->status === 200 && $r->body['results'][0]['ok'] === false && str_contains($r->body['results'][0]['message'], '503'), 'Nguồn lỗi: báo đúng lỗi cho quản trị');
$r = call($router, 'GET', '/portal/schedule', [], null, [], '10.7.0.11');
check(count($r->body['items']) === 1 && $r->body['stale'] === true && $r->body['fetchedAt'] !== null, 'Nguồn lỗi: vẫn hiện bản cũ, đánh dấu có thể đã cũ');
$portal->down = false;

$r = call($router, 'PUT', '/admin/portal/settings', ['showPhones' => false], $volCookie, [], '10.7.0.12');
check($r->status === 403, 'Tình nguyện viên không được đổi cài đặt số điện thoại');
call($router, 'PUT', '/admin/portal/settings', ['showPhones' => false], $adminCookie, [], '10.7.0.13');
$r = call($router, 'GET', '/portal/directory', [], null, [], '10.7.0.14');
check($r->body['showPhones'] === false && !str_contains(json_encode($r->body), '0900'), 'Ẩn số: máy chủ không gửi số điện thoại nào');
call($router, 'PUT', '/admin/portal/settings', ['showPhones' => true], $adminCookie, [], '10.7.0.15');

echo "[Tích hợp] Ảnh tin bị mất trên máy chủ (deploy/chuyển host) được tải lại\n";
call($router, 'POST', "/admin/news/{$row['id']}/toggle", [], $adminCookie, [], '10.7.0.16'); // hiện lại tin
$mediaFile = static fn(string $p): string => \SonTra\Services\MediaService::directory() . '/' . basename($p);
$oldPaths = [$row['image_url'], ...json_decode((string) $row['gallery_json'], true)];
foreach ($oldPaths as $path) {
    @unlink($mediaFile((string) $path));
}
$r = call($router, 'GET', '/news', [], null, [], '10.7.0.17');
$item = array_values(array_filter($r->body['news'], static fn(array $n): bool => $n['source'] === 'sontra_gov'))[0] ?? null;
check($item !== null && $item['image_url'] === null && $item['gallery'] === [], 'Tệp ảnh mất: /news không gửi đường dẫn ảnh hỏng');
check((string) $pdo->query("SELECT image_url FROM news WHERE id = " . (int) $row['id'])->fetchColumn() === $row['image_url'],
    'Tệp ảnh mất: CSDL vẫn giữ đường dẫn để tải lại');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.7.0.18');
check($r->body['results'][0]['ok'] === true && $r->body['results'][0]['added'] === 0
    && str_contains($r->body['results'][0]['message'], 'tải lại ảnh'), 'Lấy tin lại: báo đã tải lại ảnh, không tạo tin trùng');
check(array_filter($oldPaths, static fn($p): bool => !is_file($mediaFile((string) $p))) === [], 'Ảnh được ghi lại đúng tên tệp cũ');
$r = call($router, 'GET', '/news', [], null, [], '10.7.0.19');
$item = array_values(array_filter($r->body['news'], static fn(array $n): bool => $n['source'] === 'sontra_gov'))[0] ?? null;
check($item !== null && $item['image_url'] === $row['image_url'] && count($item['gallery']) === 1, '/news hiện lại ảnh đại diện và ảnh trong bài');
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.7.0.20');
check(!str_contains($r->body['results'][0]['message'], 'tải lại ảnh'), 'Ảnh đủ thì lượt sau không tải lại');

// Tin cũ đã rời khung tin nổi bật: vẫn được tải lại ảnh từ bài gốc, bỏ đường dẫn không khôi phục được.
$pdo->prepare("INSERT INTO news (title, summary, source_url, source_hash, image_url, gallery_json, source, hidden, published_at, created_by, created_at, updated_at)
    VALUES ('Tin cũ thử', 'Tóm tắt', ?, ?, '/uploads/media/image-portal-khong-con.webp', '[\"/uploads/media/image-portal-khong-con-2.webp\"]', 'sontra_gov', 0, '2026-01-01 05:00:00', 'UBND phường Sơn Trà', NOW(), NOW())")
    ->execute([$row['source_url'], hash('sha256', 'tin-cu-thu')]);
$oldId = (int) $pdo->lastInsertId();
$r = call($router, 'POST', '/admin/portal/sync', ['feed' => 'news'], $adminCookie, [], '10.7.0.21');
$old = $pdo->query("SELECT image_url, gallery_json FROM news WHERE id = {$oldId}")->fetch(PDO::FETCH_ASSOC);
check(str_contains($r->body['results'][0]['message'], 'ảnh bị thiếu cho 1 tin')
    && $old['image_url'] === json_decode((string) $row['gallery_json'], true)[0] && $old['gallery_json'] === null,
    'Tin cũ ngoài khung nổi bật: tải lại ảnh từ bài gốc, bỏ đường dẫn hỏng');
$pdo->exec("DELETE FROM news WHERE id = {$oldId}");

// Dọn tệp ảnh giả do kiểm thử tạo ra.
foreach ([$row['image_url'], ...json_decode((string) $row['gallery_json'], true)] as $path) {
    @unlink(\SonTra\Services\MediaService::directory() . '/' . basename((string) $path));
}

$before = count($portal->requested);
check($container->get(\SonTra\Services\Portal\PortalSyncService::class)->syncIfDue() === 0 && count($portal->requested) === $before,
    'Tác vụ nền không gọi nguồn khi PORTAL_SYNC_ENABLED chưa bật');
