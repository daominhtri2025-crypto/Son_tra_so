<?php

declare(strict_types=1);

/**
 * Kiểm thử Giai đoạn 0, bước 2: B1 học không cần tài khoản và gộp tiến độ, B2 thẻ QR + PIN / SĐT + PIN
 * theo phạm vi tổ dân phố, B10 xem và xóa dữ liệu. Được run.php nạp; dùng $router, $pdo, $adminCookie, check(), call().
 */

/** @var \SonTra\Http\Router $router */
/** @var PDO $pdo */
/** @var string $adminCookie */

echo "[Tích hợp] B1: học khi chưa đăng nhập, gộp tiến độ khi đăng nhập\n";
$quiz = json_decode((string) $pdo->query('SELECT quiz_json FROM lessons WHERE lesson_no = 0')->fetchColumn(), true);
$right = (int) $quiz['correctChoice'];
$wrong = $right === 0 ? 1 : 0;
$r = call($router, 'GET', '/lessons', [], null, [], '10.1.0.1');
check($r->status === 200 && count($r->body['lessons']) > 0, 'Khách xem được danh sách bài học công khai');
$progressRows = (int) $pdo->query('SELECT COUNT(*) FROM learner_progress')->fetchColumn();
$r = call($router, 'POST', '/lessons/0/check', ['choice' => $right], null, [], '10.1.0.2');
check($r->status === 200 && $r->body['correct'] === true && is_string($r->body['proof']), 'Khách tự kiểm tra đáp án đúng: có proof của máy chủ');
$proof = $r->body['proof'];
$r = call($router, 'POST', '/lessons/0/check', ['choice' => $wrong], null, [], '10.1.0.3');
check($r->status === 200 && $r->body['correct'] === false && $r->body['proof'] === null, 'Trả lời sai: không có proof');
check((int) $pdo->query('SELECT COUNT(*) FROM learner_progress')->fetchColumn() === $progressRows, 'Kiểm tra của khách không ghi CSDL');

$r = call($router, 'POST', '/auth/register', ['email' => 'khach@t.test', 'password' => 'KhachHoc2026!!', 'fullName' => 'Khách Gộp Tiến Độ'], null, [], '10.1.0.4');
check($r->status === 400, 'Đăng ký khi chưa đồng ý chính sách quyền riêng tư → 400');
$r = call($router, 'POST', '/auth/register', ['email' => 'khach@t.test', 'password' => 'KhachHoc2026!!', 'fullName' => 'Khách Gộp Tiến Độ', 'acceptPrivacy' => true], null, [], '10.1.0.5');
$guestCookie = cookieFrom($r);
$guestId = $r->body['user']['id'];
check($r->status === 201 && $pdo->query("SELECT privacy_consent_at IS NOT NULL FROM accounts WHERE id = '{$guestId}'")->fetchColumn() == 1,
    'Đăng ký có đồng ý: lưu thời điểm đồng ý');
$r = call($router, 'POST', '/progress/merge', ['items' => [
    ['lesson' => 0, 'read' => 1, 'done' => 1, 'score' => 1, 'proof' => $proof],
    ['lesson' => 1, 'read' => 1, 'done' => 0, 'score' => 1, 'proof' => 'gia-mao'],
    ['lesson' => 99999, 'read' => 1],
]], $guestCookie, [], '10.1.0.6');
$byLesson = [];
foreach ($r->body['progress'] ?? [] as $row) {
    $byLesson[$row['lesson']] = $row;
}
check($r->status === 200 && ($byLesson[0]['done'] ?? 0) === 1 && ($byLesson[0]['score'] ?? 0) === 1, 'Gộp: bài 0 giữ trạng thái hoàn thành và điểm có proof');
check(($byLesson[1]['read'] ?? 0) === 1 && ($byLesson[1]['score'] ?? 1) === 0, 'Gộp: điểm kèm proof giả mạo không được nhận');
check(!isset($byLesson[99999]), 'Gộp: bài không tồn tại bị bỏ qua');
$r = call($router, 'POST', '/progress/merge', ['items' => [['lesson' => 0, 'read' => 0, 'done' => 0, 'score' => 0]]], $guestCookie, [], '10.1.0.7');
$after = array_values(array_filter($r->body['progress'], static fn(array $p): bool => $p['lesson'] === 0))[0];
check($after['done'] === 1 && $after['score'] === 1, 'Gộp lần nữa với giá trị thấp hơn: không hạ tiến độ (Quy tắc 4.1)');
$r = call($router, 'POST', '/progress/merge', ['items' => 'khong-phai-mang'], $guestCookie, [], '10.1.0.8');
check($r->status === 400, 'Gộp với dữ liệu sai định dạng → 400');
$r = call($router, 'POST', '/progress/merge', ['items' => []], null, [], '10.1.0.9');
check($r->status === 401, 'Gộp khi chưa đăng nhập → 401');

echo "[Tích hợp] B2: tổ dân phố và phạm vi tình nguyện viên\n";
$r = call($router, 'POST', '/admin/groups', ['name' => 'Tổ 1 Thọ Quang'], $adminCookie, [], '10.2.0.1');
check($r->status === 201, 'Quản trị viên tạo tổ dân phố');
$groupA = $r->body['group']['id'];
$groupB = call($router, 'POST', '/admin/groups', ['name' => 'Tổ 2 Mân Thái'], $adminCookie, [], '10.2.0.2')->body['group']['id'];
$r = call($router, 'POST', '/admin/groups', ['name' => 'Tổ 1 Thọ Quang'], $adminCookie, [], '10.2.0.3');
check($r->status === 409, 'Trùng tên tổ → 409');

$r = call($router, 'POST', '/admin/volunteers', ['email' => 'tnv-to@t.test', 'fullName' => 'TNV Tổ Một', 'initialPassword' => 'TnvToMot2026!!'], $adminCookie, [], '10.2.0.4');
$volId = $r->body['volunteer']['id'];
$volCookie = cookieFrom(call($router, 'POST', '/auth/login', ['email' => 'tnv-to@t.test', 'password' => 'TnvToMot2026!!'], null, [], '10.2.0.5'));
$volCookie = cookieFrom(call($router, 'POST', '/auth/change-password', ['newPassword' => 'TnvToMoi2026!!'], $volCookie, [], '10.2.0.6')) ?? $volCookie;
$r = call($router, 'PUT', "/admin/groups/{$groupA}/volunteers", ['volunteerIds' => [$volId]], $adminCookie, [], '10.2.0.7');
check($r->status === 200 && $r->body['group']['volunteerIds'] === [$volId], 'Giao tổ A cho tình nguyện viên');
$r = call($router, 'PUT', "/admin/groups/{$groupA}/volunteers", ['volunteerIds' => ['acc-admin-t']], $adminCookie, [], '10.2.0.8');
check($r->status === 400, 'Không giao tổ cho tài khoản không phải TNV');
$r = call($router, 'POST', '/admin/groups', ['name' => 'Tổ trái phép'], $volCookie, [], '10.2.0.9');
check($r->status === 403, 'TNV không tạo được tổ dân phố');
$r = call($router, 'GET', '/groups', [], $volCookie, [], '10.2.0.10');
check($r->status === 200 && array_column($r->body['groups'], 'id') === [$groupA], 'TNV chỉ thấy tổ được giao');
$r = call($router, 'GET', '/groups', [], $guestCookie, [], '10.2.0.11');
check($r->status === 403, 'Học viên không xem được danh sách tổ');

echo "[Tích hợp] B2: cấp thẻ QR + PIN, tra cứu SĐT, cấp lại PIN\n";
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Bà Năm Thọ Quang', 'phone' => '0905 123 456', 'groupId' => $groupA], $volCookie, [], '10.3.0.1');
check($r->status === 400, 'Tạo học viên khi chưa xác nhận đồng ý → 400');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Bà Năm Thọ Quang', 'phone' => '0905 123 456', 'groupId' => $groupB, 'consent' => true], $volCookie, [], '10.3.0.2');
check($r->status === 403, 'TNV không tạo học viên cho tổ không được giao');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Bà Năm Thọ Quang', 'phone' => '0905 123 456', 'groupId' => $groupA, 'consent' => true], $volCookie, [], '10.3.0.3');
check($r->status === 201 && preg_match('/^\d{6}$/', $r->body['pin']) === 1 && preg_match('/^[0-9a-f]{32}$/', $r->body['cardToken']) === 1,
    'Tạo học viên: PIN 6 số và token thẻ 128 bit');
$elder = $r->body['learner'];
$pin = $r->body['pin'];
$cardToken = $r->body['cardToken'];
check($elder['phoneMasked'] === '0905 *** 456' && $elder['activeCards'] === 1, 'Hồ sơ trả về SĐT đã che và 1 thẻ hiệu lực');
$row = $pdo->query("SELECT a.email, p.pin_hash, p.phone_hash FROM accounts a JOIN learner_profiles p ON p.account_id = a.id WHERE a.id = '{$elder['id']}'")->fetch();
check($row['email'] === null && !str_contains($row['pin_hash'], $pin) && strlen($row['phone_hash']) === 64, 'Không cần email; CSDL chỉ lưu băm PIN và băm SĐT');
check((int) $pdo->query("SELECT COUNT(*) FROM login_cards WHERE token_hash = '" . hash('sha256', $cardToken) . "'")->fetchColumn() === 1,
    'CSDL chỉ lưu SHA-256 của token thẻ');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Người Trùng Số', 'phone' => '+84905123456', 'groupId' => $groupA, 'consent' => true], $volCookie, [], '10.3.0.4');
check($r->status === 409, 'Số điện thoại đã có hồ sơ (kể cả dạng +84) → 409');

$r = call($router, 'POST', '/auth/card', ['token' => $cardToken, 'pin' => $pin], null, [], '10.3.1.1');
$elderCookie = cookieFrom($r);
check($r->status === 200 && $elderCookie !== null && $r->body['user']['role'] === 'learner', 'Quét thẻ + PIN đúng → đăng nhập');
$r = call($router, 'POST', '/auth/phone', ['phone' => '0905123456', 'pin' => $pin], null, [], '10.3.1.2');
check($r->status === 200 && cookieFrom($r) !== null, 'SĐT + PIN đúng → đăng nhập');
$r = call($router, 'POST', '/auth/phone', ['phone' => '0905000111', 'pin' => $pin], null, [], '10.3.1.3');
check($r->status === 401, 'SĐT chưa có hồ sơ → 401 thông báo chung');

$r = call($router, 'GET', '/volunteer/learners', [], $volCookie, [], '10.3.2.1', ['phone' => '0905.123.456']);
check($r->status === 200 && $r->body['learner']['id'] === $elder['id'], 'TNV tra cứu học viên trong tổ bằng SĐT');
$other = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Ông Sáu Mân Thái', 'phone' => '0935222333', 'groupId' => $groupB, 'consent' => true], $adminCookie, [], '10.3.2.2');
check($other->status === 201, 'Quản trị viên tạo được học viên ở mọi tổ');
$otherId = $other->body['learner']['id'];
$r = call($router, 'GET', '/volunteer/learners', [], $volCookie, [], '10.3.2.3', ['phone' => '0935222333']);
check($r->status === 404, 'TNV tổ A không tra cứu được học viên tổ B');
$r = call($router, 'POST', "/volunteer/learners/{$otherId}/pin", [], $volCookie, [], '10.3.2.4');
check($r->status === 404, 'TNV tổ A không cấp lại PIN cho học viên tổ B');
$r = call($router, 'POST', "/volunteer/learners/{$elder['id']}/pin", [], $elderCookie, [], '10.3.2.5');
check($r->status === 403, 'Học viên không tự gọi được chức năng của TNV');

for ($i = 1; $i <= 4; $i++) {
    call($router, 'POST', '/auth/card', ['token' => $cardToken, 'pin' => '000000' === $pin ? '111111' : '000000'], null, [], '10.3.3.' . $i);
}
$r = call($router, 'POST', '/auth/phone', ['phone' => '0905123456', 'pin' => '000000' === $pin ? '111111' : '000000'], null, [], '10.3.3.9');
check($r->status === 423, 'Sai PIN 5 lần (thẻ và SĐT dùng chung bộ đếm) → khóa 15 phút');
$r = call($router, 'POST', '/auth/card', ['token' => $cardToken, 'pin' => $pin], null, [], '10.3.3.10');
check($r->status === 423, 'Đang khóa: PIN đúng vẫn bị từ chối');

$r = call($router, 'POST', "/volunteer/learners/{$elder['id']}/pin", [], $volCookie, [], '10.3.4.1');
$newPin = $r->body['pin'] ?? '';
check($r->status === 200 && preg_match('/^\d{6}$/', $newPin) === 1, 'Cấp lại PIN nhanh: PIN mới hiển thị một lần');
$r = call($router, 'POST', '/auth/card', ['token' => $cardToken, 'pin' => $newPin], null, [], '10.3.4.2');
check($r->status === 200, 'Cấp lại PIN mở khóa; thẻ cũ vẫn dùng được với PIN mới');
if ($newPin !== $pin) {
    $r = call($router, 'POST', '/auth/card', ['token' => $cardToken, 'pin' => $pin], null, [], '10.3.4.3');
    check($r->status === 401, 'PIN cũ hết hiệu lực');
}

$r = call($router, 'POST', "/volunteer/learners/{$elder['id']}/cards", ['revokeOld' => false], $volCookie, [], '10.3.5.1');
$card2 = $r->body['cardToken'] ?? '';
check($r->status === 201 && $r->body['learner']['activeCards'] === 2, 'In thêm thẻ: thẻ cũ không bị thu hồi');
$r = call($router, 'POST', "/volunteer/learners/{$elder['id']}/cards", ['revokeOld' => true], $volCookie, [], '10.3.5.2');
$card3 = $r->body['cardToken'] ?? '';
check($r->status === 201 && $r->body['learner']['activeCards'] === 1, 'Chọn "Thu hồi thẻ": chỉ còn thẻ mới');
$r = call($router, 'POST', '/auth/card', ['token' => $card2, 'pin' => $newPin], null, [], '10.3.5.3');
check($r->status === 401, 'Thẻ đã thu hồi không đăng nhập được');
$r = call($router, 'POST', '/auth/card', ['token' => $card3, 'pin' => $newPin], null, [], '10.3.5.4');
$elderCookie = cookieFrom($r);
check($r->status === 200, 'Thẻ mới đăng nhập được');
$r = call($router, 'DELETE', "/volunteer/learners/{$elder['id']}/cards", [], $volCookie, [], '10.3.5.5');
check($r->status === 200 && $r->body['learner']['activeCards'] === 0, 'Thu hồi mọi thẻ (thẻ bị mất)');
$actions = $pdo->query("SELECT action FROM audit_log WHERE target_id = '{$elder['id']}' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
check($actions === ['learner.create', 'learner.pin_reset', 'card.issue', 'card.revoke', 'card.issue', 'card.revoke'],
    'Nhật ký kiểm toán ghi đủ: tạo, cấp lại PIN, cấp và thu hồi thẻ');

echo "[Tích hợp] B10: xem, tải và xóa dữ liệu của chính mình\n";
call($router, 'PUT', '/progress', ['lesson' => 0, 'read' => 1, 'done' => 1], $elderCookie, [], '10.4.0.1');
$pdo->exec("INSERT INTO assessments (id, learner_id, assessor_id, phase, task1, location, notes, client_id, created_at)
  VALUES ('asm-priv-1', '{$elder['id']}', '{$volId}', 'pre', 2, 'Nhà văn hóa tổ 1', 'Bà Năm, nhà số 12', 'client-priv-1', UTC_TIMESTAMP())");
$r = call($router, 'GET', '/me/data', [], $elderCookie, [], '10.4.0.2');
$data = $r->body['data'] ?? [];
check($r->status === 200 && $data['account']['fullName'] === 'Bà Năm Thọ Quang' && $data['profile']['groupName'] === 'Tổ 1 Thọ Quang',
    'Xem dữ liệu: có hồ sơ, tổ dân phố');
check(count($data['progress']) === 1 && count($data['assessments']) === 1 && count($data['loginCards']) === 3 && count($data['history']) === 6,
    'Xem dữ liệu: đủ tiến độ, phiếu quan sát, thẻ và lịch sử');
check(!str_contains(json_encode($data), 'pin_hash') && !str_contains(json_encode($data), $card3), 'Dữ liệu tải về không chứa băm PIN hay token thẻ');
$r = call($router, 'GET', '/me/data', [], null, [], '10.4.0.3');
check($r->status === 401, 'Chưa đăng nhập không xem được dữ liệu');

$r = call($router, 'POST', '/me/delete', ['confirm' => 'đồng ý'], $elderCookie, [], '10.4.1.1');
check($r->status === 400, 'Xóa khi chưa gõ đúng chữ XÓA → 400');
$r = call($router, 'POST', '/me/delete', ['confirm' => 'XÓA'], $adminCookie, [], '10.4.1.2');
check($r->status === 403, 'Tài khoản quản trị không tự xóa qua chức năng này');
$r = call($router, 'POST', '/me/delete', ['confirm' => 'xóa'], $elderCookie, [], '10.4.1.3');
check($r->status === 200 && str_contains($r->headers['Set-Cookie'] ?? '', 'Max-Age=0'), 'Xóa tài khoản: thành công và xóa cookie phiên');
$acc = $pdo->query("SELECT email, full_name, phone, active, password_hash FROM accounts WHERE id = '{$elder['id']}'")->fetch();
check($acc['phone'] === null && $acc['full_name'] === 'Người học đã xóa dữ liệu' && (int) $acc['active'] === 0, 'Dữ liệu định danh đã bị xóa');
check((int) $pdo->query("SELECT COUNT(*) FROM learner_profiles WHERE account_id = '{$elder['id']}'")->fetchColumn() === 0
    && (int) $pdo->query("SELECT COUNT(*) FROM login_cards WHERE account_id = '{$elder['id']}'")->fetchColumn() === 0
    && (int) $pdo->query("SELECT COUNT(*) FROM sessions WHERE account_id = '{$elder['id']}'")->fetchColumn() === 0,
    'Hồ sơ, thẻ, phiên đều bị xóa');
$asm = $pdo->query("SELECT task1, location, notes FROM assessments WHERE id = 'asm-priv-1'")->fetch();
check((int) $asm['task1'] === 2 && $asm['location'] === null && $asm['notes'] === null, 'Giữ điểm quan sát ẩn danh, xóa ghi chú tự do');
check((int) $pdo->query("SELECT COUNT(*) FROM learner_progress WHERE learner_id = '{$elder['id']}'")->fetchColumn() === 1,
    'Giữ tiến độ ẩn danh cho số liệu tổng hợp');
$r = call($router, 'GET', '/me', [], $elderCookie, [], '10.4.1.4');
check(($r->body['authenticated'] ?? true) === false, 'Phiên cũ không còn dùng được');
$r = call($router, 'POST', '/auth/phone', ['phone' => '0905123456', 'pin' => $newPin], null, [], '10.4.1.5');
check($r->status === 401, 'Không đăng nhập lại được bằng SĐT + PIN sau khi xóa');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Bà Năm Đăng Ký Lại', 'phone' => '0905123456', 'groupId' => $groupA, 'consent' => true], $volCookie, [], '10.4.1.6');
check($r->status === 201, 'Sau khi xóa, số điện thoại có thể dùng để tạo hồ sơ mới');
