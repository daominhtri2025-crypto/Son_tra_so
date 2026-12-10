<?php

declare(strict_types=1);

/**
 * Kiểm thử Giai đoạn 1: khung 8 miền M0–M7, gói "An toàn số tối thiểu", 24 bài Đợt 1 (kể cả 3 bài y tế) ở trạng thái nháp, danh sách ảnh Android cần chụp,
 * thẩm định bài y tế, phiếu quan sát trước–sau, in thẻ hàng loạt theo tổ và chỉ số (a), (b), (c) với ẩn nhóm < 5.
 * Được run.php nạp sau editorial_support_test.php (dùng $router, $pdo, $container, $adminCookie, $volCookie, $volId, call(), cookieFrom()).
 */

use SonTra\Domain\PrivacyGuard;
use SonTra\Services\ContentSeeder;

/** @var \SonTra\Http\Router $router */
/** @var PDO $pdo */
/** @var \SonTra\Http\Container $container */

echo "[Đơn vị] PrivacyGuard: ẩn nhóm dưới 5 người và ẩn bổ sung\n";
$g = PrivacyGuard::apply(['a' => ['numerator' => 3, 'denominator' => 4], 'b' => ['numerator' => 5, 'denominator' => 9], 'c' => ['numerator' => 8, 'denominator' => 12]]);
check($g['a']['suppressed'] && $g['a']['numerator'] === null && $g['a']['denominator'] === null, 'Ô có mẫu số 4 (< 5) bị ẩn, không lộ cả tử và mẫu số');
check($g['b']['suppressed'] && $g['b']['reason'] === 'complementary' && !$g['c']['suppressed'], 'Một ô bị ẩn: ẩn thêm ô nhỏ nhất kế tiếp để không suy ngược từ tổng');
$g = PrivacyGuard::apply(['a' => ['numerator' => 5, 'denominator' => 5], 'b' => ['numerator' => 1, 'denominator' => 5]]);
check(!$g['a']['suppressed'] && !$g['b']['suppressed'], 'Mẫu số đúng bằng 5 thì được hiển thị');
$g = PrivacyGuard::apply(['a' => ['numerator' => 1, 'denominator' => 2], 'b' => ['numerator' => 1, 'denominator' => 3]]);
check($g['a']['suppressed'] && $g['b']['suppressed'], 'Mọi ô đều dưới 5 thì đều bị ẩn');
check(PrivacyGuard::percent(1, 3) === 33.3 && PrivacyGuard::percent(1, 0) === null, 'Tỷ lệ phần trăm làm tròn 1 chữ số; mẫu số 0 → null');

echo "[Tích hợp] Khung năng lực và 24 bài Đợt 1 (nháp)\n";
$r = call($router, 'GET', '/competency', [], null, [], '10.8.0.1');
$codes = array_column($r->body['areas'], 'code');
check($r->status === 200 && $codes === ['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'], 'Khung có đủ 8 miền M0–M7, công khai');
check(array_column($r->body['levels'], 'level') === [0, 1, 2, 3] && $r->body['levels'][3]['name'] === 'Hỗ trợ được người khác', '4 mức 0–3');
check($r->body['bundles'][0]['code'] === 'AN_TOAN_TOI_THIEU' && (int) $r->body['bundles'][0]['required'] === 1, 'Có gói bắt buộc "An toàn số tối thiểu"');

// Các kiểm thử trước đã tạo thử vài bài mang số 9, 10…; dọn đi để dùng đúng dải số 9–29 dành cho bài Đợt 1.
$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
foreach (['lesson_published', 'review_requests', 'lesson_steps', 'lesson_variants', 'bundle_lessons', 'learner_progress'] as $t) {
    $pdo->exec("DELETE FROM {$t} WHERE lesson_no >= 9");
}
$pdo->exec('DELETE FROM lesson_versions WHERE lesson_no >= 9');
$pdo->exec('DELETE FROM lessons WHERE lesson_no >= 9');
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
$publicBefore = count(call($router, 'GET', '/lessons', [], null, [], '10.8.0.2')->body['lessons']);
$seeder = $container->get(ContentSeeder::class);
$seedFile = __DIR__ . '/../database/seed/lessons_phase1.json';
$res = $seeder->seed($seedFile);
check($res['inserted'] === 24 && $res['areasAssigned'] === 9 && $res['bundleLessons'] === 8, 'Nạp 24 bài, gán miền cho 9 bài cũ, gói có 8 bài');
$res = $seeder->seed($seedFile);
check($res['inserted'] === 0, 'Nạp lại: không thêm trùng, không ghi đè');
check($res['variantsAdded'] === 0, 'Nạp lại: không thêm lại Bản dễ / Bản đầy đủ cho bài cũ');
check(count(call($router, 'GET', '/lessons', [], null, [], '10.8.0.3')->body['lessons']) === $publicBefore, 'Bài mới là nháp: người học chưa thấy bài nào trong 24 bài (chưa qua thẩm định)');
$statuses = $pdo->query("SELECT status, COUNT(*) FROM lessons WHERE lesson_no >= 9 GROUP BY status")->fetchAll(PDO::FETCH_KEY_PAIR);
check($statuses === ['draft' => 24], 'Cả 24 bài ở trạng thái nháp, không tự coi là đã duyệt');
$r = call($router, 'POST', '/lessons/15/check', ['choice' => 0], null, [], '10.8.0.4');
check($r->status === 404, 'Chưa đăng thì không chấm được (không lộ đáp án bài nháp)');
$noVariant = (int) $pdo->query("SELECT COUNT(*) FROM lessons l WHERE l.lesson_no >= 9 AND ((SELECT COUNT(*) FROM lesson_steps s WHERE s.lesson_no = l.lesson_no AND s.level = 'easy') = 0
    OR (SELECT COUNT(*) FROM lesson_steps s WHERE s.lesson_no = l.lesson_no AND s.level = 'full') = 0)")->fetchColumn();
check($noVariant === 0, 'Mọi bài đều có đủ bản dễ và bản đầy đủ');
$iosNotes = (int) $pdo->query("SELECT COUNT(DISTINCT lesson_no) FROM lesson_steps WHERE lesson_no >= 9 AND ios_note IS NOT NULL")->fetchColumn();
check($iosNotes >= 6, "Nhiều bài có ghi chú khác biệt iPhone ({$iosNotes} bài)");
$areas = $pdo->query("SELECT l.area_code, COUNT(*) FROM bundle_lessons b JOIN lessons l ON l.lesson_no = b.lesson_no WHERE b.bundle_code = 'AN_TOAN_TOI_THIEU' GROUP BY l.area_code ORDER BY l.area_code")->fetchAll(PDO::FETCH_KEY_PAIR);
check(array_map('intval', $areas) === ['M5' => 7, 'M7' => 1], 'Gói "An toàn số tối thiểu" gồm 8 bài: 7 bài M5 và bài nhận diện giọng, hình giả (M7)');
$volunteerLessons = (int) $pdo->query("SELECT COUNT(*) FROM lessons WHERE audience = 'volunteer'")->fetchColumn();
check($volunteerLessons === 4, 'Có 4 bài khóa nòng cốt dành cho tình nguyện viên');
$r = call($router, 'GET', '/admin/lessons', [], $adminCookie, [], '10.8.0.5');
check(count($r->body['lessons']) === $publicBefore + 24 && $r->body['lessons'][count($r->body['lessons']) - 1]['status'] === 'draft', 'Quản trị thấy cả 24 bài nháp');
$exams = $pdo->query('SELECT quiz_json FROM lessons WHERE lesson_no >= 9')->fetchAll(PDO::FETCH_COLUMN);
$badQuiz = array_filter($exams, static function (string $json): bool {
    $q = json_decode($json, true);
    return !isset($q['options'][$q['correctChoice']]) || count($q['options']) < 2;
});
check($badQuiz === [], 'Câu hỏi của 24 bài đều có đáp án đúng nằm trong phương án');

echo "[Tích hợp] Miền năng lực khi tạo và sửa bài\n";
$areaLesson = ['title' => 'Bài thử gán miền', 'group_no' => 3, 'area_code' => 'M2', 'body' => 'Nội dung bài học đủ dài để kiểm tra miền.', 'quiz' => ['question' => 'Câu hỏi miền?', 'options' => ['A', 'B'], 'correctChoice' => 0]];
$r = call($router, 'POST', '/admin/lessons', $areaLesson, $adminCookie, [], '10.8.2.1');
$areaNo = $r->body['lesson']['lesson'] ?? 0;
check($r->status === 201 && $r->body['lesson']['area_code'] === 'M2' && $r->body['lesson']['status'] === 'draft', 'Tạo bài kèm miền M2, trạng thái nháp');
$public = call($router, 'GET', '/lessons', [], null, [], '10.8.2.2')->body['lessons'];
check(!in_array($areaNo, array_column($public, 'lesson'), true), 'Bài nháp mới không hiện cho người học');
$r = call($router, 'PUT', "/admin/lessons/{$areaNo}", ['area_code' => 'M6'], $adminCookie, [], '10.8.2.3');
check($r->status === 200 && $r->body['lesson']['area_code'] === 'M6', 'Sửa bài đổi được miền');
$r = call($router, 'PUT', "/admin/lessons/{$areaNo}", ['area_code' => 'M8'], $adminCookie, [], '10.8.2.4');
check($r->status === 400, 'Miền ngoài M0–M7 bị từ chối khi sửa bài');
$r = call($router, 'PUT', "/admin/lessons/{$areaNo}", ['area_code' => null], $adminCookie, [], '10.8.2.5');
check($r->status === 200 && $r->body['lesson']['area_code'] === null, 'Bỏ gán miền được');
$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
foreach (['lesson_steps', 'lesson_variants', 'lesson_versions', 'lessons'] as $t) {
    $pdo->exec("DELETE FROM {$t} WHERE lesson_no = " . (int) $areaNo);
}
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

echo "[Tích hợp] Thẩm định bài y tế: Trạm y tế phường\n";
$health = $pdo->query("SELECT lesson_no, status, area_code FROM lessons WHERE review_tag = 'health' ORDER BY lesson_no")->fetchAll();
check(count($health) === 3 && array_column($health, 'lesson_no') === [30, 31, 32] && array_unique(array_column($health, 'status')) === ['draft'] && array_unique(array_column($health, 'area_code')) === ['M5'],
    '3 bài y tế số (30–32) thuộc miền M5, gắn thẻ y tế, trạng thái nháp');
$healthLevels = $pdo->query("SELECT COUNT(DISTINCT CONCAT(lesson_no, level)) FROM lesson_steps WHERE lesson_no IN (30, 31, 32)")->fetchColumn();
check((int) $healthLevels === 6, 'Bài y tế đều có đủ bản dễ và bản đầy đủ');
call($router, 'POST', '/admin/lessons/30/tested', [], $adminCookie, [], '10.8.1.30');
call($router, 'POST', '/admin/lessons/30/submit-review', [], $adminCookie, [], '10.8.1.31');
check($pdo->query("SELECT GROUP_CONCAT(org) FROM review_requests WHERE lesson_no = 30 AND status = 'pending'")->fetchColumn() === 'health', 'Bài y tế 30 gửi đúng Trạm y tế phường (không gửi Công an)');
$r = call($router, 'PUT', '/admin/lessons/21/meta', ['review_tag' => 'khong-co'], $adminCookie, [], '10.8.1.1');
check($r->status === 400, 'Thẻ thẩm định không hợp lệ bị từ chối');
$r = call($router, 'PUT', '/admin/lessons/21/meta', ['area_code' => 'M9'], $adminCookie, [], '10.8.1.2');
check($r->status === 400, 'Miền năng lực ngoài M0–M7 bị từ chối');
$r = call($router, 'PUT', '/admin/lessons/21/meta', ['review_tag' => 'health'], $volCookie, [], '10.8.1.3');
check($r->status === 403, 'Tình nguyện viên không đổi được thẻ thẩm định');
$r = call($router, 'PUT', '/admin/lessons/21/meta', ['review_tag' => 'health'], $adminCookie, [], '10.8.1.4');
check($r->status === 200 && $r->body['lesson']['review_tag'] === 'health', 'Gán thẻ "y tế" cho bài');
call($router, 'POST', '/admin/lessons/21/tested', [], $adminCookie, [], '10.8.1.5');
$r = call($router, 'POST', '/admin/lessons/21/submit-review', [], $adminCookie, [], '10.8.1.6');
$orgs = $pdo->query("SELECT org FROM review_requests WHERE lesson_no = 21 AND status = 'pending' ORDER BY org")->fetchAll(PDO::FETCH_COLUMN);
check($r->status === 200 && $orgs === ['health'], 'Bài y tế chỉ gửi Trạm y tế phường, không gửi Ban chỉ đạo phường');
$r = call($router, 'POST', '/admin/lessons/21/publish', [], $adminCookie, [], '10.8.1.7');
check($r->status === 409, 'Chưa được Trạm y tế duyệt thì không đăng được');
call($router, 'POST', '/admin/lessons/22/tested', [], $adminCookie, [], '10.8.1.8');
call($router, 'POST', '/admin/lessons/22/submit-review', [], $adminCookie, [], '10.8.1.9');
$orgs = $pdo->query("SELECT org FROM review_requests WHERE lesson_no = 22 AND status = 'pending'")->fetchAll(PDO::FETCH_COLUMN);
check($orgs === ['ward'], 'Bài VNeID (nhóm 2) vẫn do Ban chỉ đạo phường duyệt');
call($router, 'POST', '/admin/lessons/15/tested', [], $adminCookie, [], '10.8.1.10');
call($router, 'POST', '/admin/lessons/15/submit-review', [], $adminCookie, [], '10.8.1.11');
check($pdo->query("SELECT org FROM review_requests WHERE lesson_no = 15 AND status = 'pending'")->fetchColumn() === 'police', 'Bài an toàn số (nhóm 5) do Công an phường duyệt');
call($router, 'POST', '/admin/lessons/24/tested', [], $adminCookie, [], '10.8.1.12');
call($router, 'POST', '/admin/lessons/24/submit-review', [], $adminCookie, [], '10.8.1.13');
check($pdo->query("SELECT org FROM review_requests WHERE lesson_no = 24 AND status = 'pending'")->fetchColumn() === 'bank', 'Bài chuyển khoản (nhóm 4) do ngân hàng duyệt');

echo "[Tích hợp] Tổ thí điểm, hồ sơ nhóm đối tượng và phiếu quan sát trước–sau\n";
$groupIds = [];
foreach (['P1' => 'Tổ thí điểm 1', 'P2' => 'Tổ thí điểm 2', 'P3' => 'Tổ thí điểm 3'] as $key => $name) {
    $groupIds[$key] = call($router, 'POST', '/admin/groups', ['name' => $name], $adminCookie, [], '10.8.2.' . strlen($key . $name))->body['group']['id'];
}
$r = call($router, 'PUT', "/admin/groups/{$groupIds['P1']}/pilot", ['isPilot' => 'có'], $adminCookie, [], '10.8.2.20');
check($r->status === 400, 'Giá trị "thí điểm" phải là true/false');
$r = call($router, 'PUT', "/admin/groups/{$groupIds['P1']}/pilot", ['isPilot' => true], $volCookie, [], '10.8.2.21');
check($r->status === 403, 'Tình nguyện viên không đặt được tổ thí điểm');
foreach ($groupIds as $id) {
    call($router, 'PUT', "/admin/groups/{$id}/pilot", ['isPilot' => true], $adminCookie, [], '10.8.2.22');
}
call($router, 'PUT', "/admin/groups/{$groupIds['P1']}/volunteers", ['volunteerIds' => [$volId]], $adminCookie, [], '10.8.2.23');
check(in_array(true, array_column(call($router, 'GET', '/groups', [], $adminCookie, [], '10.8.2.24')->body['groups'], 'isPilot'), true), 'Danh sách tổ có cờ thí điểm');

// Tạo học viên: P1 có 6 người (4 người cao tuổi), P2 có 2 người, P3 có 7 người (3 người tự khai nhóm ưu tiên).
$plan = ['P1' => 6, 'P2' => 2, 'P3' => 7];
$learners = [];
$phoneSeq = 0;
foreach ($plan as $key => $count) {
    for ($i = 0; $i < $count; $i++) {
        $phoneSeq++;
        $input = ['fullName' => "Học viên {$key}-{$i}", 'phone' => sprintf('0905 11%d %03d', 0, $phoneSeq), 'groupId' => $groupIds[$key], 'consent' => true];
        if ($key === 'P1' && $i < 4) {
            $input += ['persona' => 'elder', 'birthYearBand' => '1950-1959'];
        }
        if ($key === 'P3' && $i < 3) {
            $input += ['priority' => true, 'persona' => 'worker'];
        }
        $r = call($router, 'POST', '/volunteer/learners', $input, $adminCookie, [], '10.8.3.1');
        $learners[$key][] = ['id' => $r->body['learner']['id'], 'pin' => $r->body['pin'], 'phone' => $input['phone'], 'status' => $r->status];
    }
}
check(array_unique(array_merge(...array_values(array_map(static fn(array $l): array => array_column($l, 'status'), $learners)))) === [201], 'Tạo 15 học viên cho 3 tổ thí điểm');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Sai nhóm tuổi', 'phone' => '0905 119 999', 'groupId' => $groupIds['P1'], 'consent' => true, 'birthYearBand' => '1950-1960'], $volCookie, [], '10.8.3.2');
check($r->status === 400, 'Khoảng năm sinh phải theo thập niên (không nhận ngày sinh đầy đủ)');
$r = call($router, 'POST', '/volunteer/learners', ['fullName' => 'Sai persona', 'phone' => '0905 119 998', 'groupId' => $groupIds['P1'], 'consent' => true, 'persona' => 'khac'], $volCookie, [], '10.8.3.3');
check($r->status === 400, 'Nhóm đối tượng không hợp lệ bị từ chối');
$r = call($router, 'PUT', "/volunteer/learners/{$learners['P1'][5]['id']}/profile", ['persona' => 'low_digital', 'priority' => true], $volCookie, [], '10.8.3.4');
check($r->status === 200 && $r->body['learner']['persona'] === 'low_digital' && $r->body['learner']['priority'] === true, 'Tình nguyện viên cập nhật nhóm đối tượng của học viên trong tổ');
$r = call($router, 'PUT', "/volunteer/learners/{$learners['P2'][0]['id']}/profile", ['persona' => 'elder'], $volCookie, [], '10.8.3.5');
check($r->status === 404, 'Không cập nhật được học viên của tổ khác');
call($router, 'PUT', "/volunteer/learners/{$learners['P1'][5]['id']}/profile", ['persona' => null, 'priority' => false], $volCookie, [], '10.8.3.6');

$r = call($router, 'GET', "/volunteer/groups/{$groupIds['P1']}/learners", [], $volCookie, [], '10.8.3.7');
check($r->status === 200 && count($r->body['learners']) === 6 && $r->body['learners'][0]['preCount'] === 0, 'Danh sách học viên của tổ, kèm số phiếu trước/sau');
$r = call($router, 'GET', "/volunteer/groups/{$groupIds['P2']}/learners", [], $volCookie, [], '10.8.3.8');
check($r->status === 404, 'Tình nguyện viên không xem danh sách tổ khác');

$cid = 0;
$record = static function (string $cookie, string $learner, string $phase, array $levels, array $confidence) use ($router, &$cid) {
    $cid++;
    return call($router, 'POST', '/volunteer/observations', [
        'learner' => $learner, 'phase' => $phase, 'levels' => $levels, 'confidence' => $confidence, 'clientId' => sprintf('obs-%06d-test', $cid),
    ], $cookie, [], '10.8.4.' . ($cid % 200));
};
$first = $learners['P1'][0]['id'];
$r = $record($volCookie, $first, 'pre', ['M0' => 1, 'M5' => 0, 'M3' => null], ['phone_basic' => 2, 'scan_qr' => 1]);
check($r->status === 201 && $r->body['session']['levels']['M3'] === null && $r->body['session']['levels']['M5'] === 0, 'Ghi phiếu trước: mức 0 và "chưa đánh giá" (null) được phân biệt (Quy tắc 4.2)');
$dupe = call($router, 'POST', '/volunteer/observations', ['learner' => $first, 'phase' => 'pre', 'levels' => ['M5' => 3], 'clientId' => 'obs-000001-test'], $volCookie, [], '10.8.5.1');
check($dupe->status === 200 && $dupe->body['session']['levels']['M5'] === 0, 'Gửi lại cùng clientId: không tạo trùng, giữ nguyên dữ liệu (Quy tắc 4.3)');
check((int) $pdo->query("SELECT COUNT(*) FROM assessment_sessions WHERE client_id = 'obs-000001-test'")->fetchColumn() === 1, 'CSDL chỉ có một phiếu');
$r = $record($volCookie, $first, 'pre', ['M5' => 4], []);
check($r->status === 400, 'Mức năng lực ngoài 0–3 bị từ chối');
$r = $record($volCookie, $first, 'pre', ['M9' => 1], []);
check($r->status === 400, 'Miền không tồn tại bị từ chối');
$r = $record($volCookie, $first, 'pre', ['M5' => 1], ['phone_basic' => 6]);
check($r->status === 400, 'Mức tự tin ngoài 1–5 bị từ chối');
$r = $record($volCookie, $first, 'pre', ['M5' => null], []);
check($r->status === 400, 'Phiếu hoàn toàn trống bị từ chối');
$r = $record($volCookie, $learners['P2'][0]['id'], 'pre', ['M5' => 1], []);
check($r->status === 404, 'Tình nguyện viên không ghi phiếu cho học viên ngoài tổ');
$r = $record($guestCookie, $first, 'pre', ['M5' => 1], []);
check($r->status === 403, 'Học viên không ghi được phiếu quan sát');
$r = call($router, 'GET', "/volunteer/learners/{$first}/observations", [], $volCookie, [], '10.8.5.2');
check($r->status === 200 && count($r->body['sessions']) === 1 && $r->body['sessions'][0]['confidence']['scan_qr'] === 1, 'Xem lại các lần đo của một học viên trong tổ');

// Dữ liệu cho chỉ số. P1: 6 người, 5 đạt M5 ≥ 1 sau khóa, 4 tăng tự tin ≥ 1 bậc. P2: 2 người. P3: 7 người, cả 7 đạt, cả 7 tăng tự tin.
foreach ($learners as $key => $list) {
    foreach ($list as $i => $l) {
        $preMean = 2;
        $record($adminCookie, $l['id'], 'pre', ['M5' => 0, 'M0' => 1], ['phone_basic' => $preMean, 'scan_qr' => $preMean]);
        $reaches = !($key === 'P1' && $i === 0);
        $gains = !($key === 'P1' && $i < 2);
        $level = $reaches ? 1 : 0;
        $conf = $gains ? 4 : 2;
        $record($adminCookie, $l['id'], 'post', ['M5' => $level, 'M0' => 2], ['phone_basic' => $conf, 'scan_qr' => $conf]);
    }
}
$r = call($router, 'GET', '/admin/pilot/metrics', [], $volCookie, [], '10.8.6.1');
check($r->status === 403, 'Tình nguyện viên không xem được bảng chỉ số');
$r = call($router, 'GET', '/admin/pilot/metrics', [], $adminCookie, [], '10.8.6.2');
$m = $r->body['metrics'] ?? [];
check($r->status === 200 && array_keys($m) === ['a', 'b', 'c'] && $r->body['threshold'] === 5, 'Bảng chỉ số có 3 chỉ số a, b, c, ngưỡng ẩn 5 người');
$byName = static fn(array $metric): array => array_column($metric['groups'], null, 'groupName');
$a = $byName($m['a']);
check($m['a']['total']['denominator'] === 15 && $m['a']['total']['numerator'] === 14 && $m['a']['total']['percent'] === 93.3 && $m['a']['total']['meetsTarget'] === true,
    '(a) Chung 3 tổ: 14/15 = 93,3% đạt mức ≥ 1 gói An toàn số tối thiểu (đạt chỉ tiêu ≥ 70%)');
check($a['Tổ thí điểm 2']['suppressed'] === true && $a['Tổ thí điểm 2']['display'] === '< 5' && $a['Tổ thí điểm 2']['percent'] === null && $a['Tổ thí điểm 2']['denominator'] === null,
    '(a) Tổ có 2 người hiển thị "< 5", không lộ tỷ lệ hay số người');
check($a['Tổ thí điểm 1']['suppressed'] === true && !$a['Tổ thí điểm 3']['suppressed'], '(a) Ẩn bổ sung: tổ nhỏ nhất còn lại (6 người) cũng bị ẩn, tổ 7 người hiển thị');
check($a['Tổ thí điểm 3']['percent'] === 100.0, '(a) Tổ 3: 7/7 = 100%');
$b = $byName($m['b']);
check($m['b']['total']['denominator'] === 15 && $m['b']['total']['numerator'] === 13 && $m['b']['total']['percent'] === 86.7 && $m['b']['total']['meetsTarget'] === true,
    '(b) Chung: 13/15 người tăng tự tin ≥ 1 bậc = 86,7% (đạt chỉ tiêu ≥ 60%)');
check($b['Tổ thí điểm 2']['suppressed'] && $b['Tổ thí điểm 1']['suppressed'] && $b['Tổ thí điểm 3']['percent'] === 100.0, '(b) Cùng quy tắc ẩn nhóm nhỏ');
check($m['b']['meanGain'] !== null && $m['b']['meanGain'] > 1.0, '(b) Mức tăng tự tin trung bình được tính khi đủ mẫu');
$c = $byName($m['c']);
check($m['c']['total']['denominator'] === 15 && $m['c']['total']['numerator'] === 7 && $m['c']['total']['percent'] === 46.7 && $m['c']['total']['meetsTarget'] === false,
    '(c) Chung: 7/15 người thuộc nhóm yếu thế = 46,7% (chưa đạt chỉ tiêu ≥ 60%)');
check($c['Tổ thí điểm 2']['suppressed'] && $c['Tổ thí điểm 1']['suppressed'], '(c) Cùng quy tắc ẩn nhóm nhỏ');
check(!str_contains(json_encode($r->body), $learners['P1'][0]['id']) && !str_contains(json_encode($r->body), 'Học viên P1'), 'Bảng chỉ số không chứa dữ liệu định danh');
check((int) $pdo->query("SELECT COUNT(*) FROM audit_log WHERE action = 'metrics.view'")->fetchColumn() >= 1, 'Mỗi lần xem bảng chỉ số được ghi nhật ký');
// (c) tính theo số người duy nhất: người vừa cao tuổi vừa tự khai ưu tiên chỉ đếm một lần.
$pdo->exec("UPDATE residential_groups SET is_pilot = 0 WHERE id IN ({$groupIds['P1']}, {$groupIds['P2']}, {$groupIds['P3']})");
$g4 = call($router, 'POST', '/admin/groups', ['name' => 'Tổ thí điểm 4'], $adminCookie, [], '10.8.6.10')->body['group']['id'];
call($router, 'PUT', "/admin/groups/{$g4}/pilot", ['isPilot' => true], $adminCookie, [], '10.8.6.11');
$mix = [
    ['persona' => 'elder', 'priority' => true],      // cao tuổi + tự khai ưu tiên: đếm 1 lần
    ['persona' => 'elder', 'priority' => true],      // như trên
    ['persona' => 'elder'],                          // chỉ cao tuổi
    ['persona' => 'low_digital', 'priority' => true], // kém kỹ năng số + ưu tiên
    ['persona' => 'worker'],                         // không thuộc nhóm yếu thế
];
foreach ($mix as $i => $extra) {
    call($router, 'POST', '/volunteer/learners', ['fullName' => "Học viên T4-{$i}", 'phone' => sprintf('0905 118 %03d', $i), 'groupId' => $g4, 'consent' => true] + $extra, $adminCookie, [], '10.8.6.12');
}
$r = call($router, 'GET', '/admin/pilot/metrics', [], $adminCookie, [], '10.8.6.13');
$c4 = $r->body['metrics']['c']['total'];
check($c4['denominator'] === 5 && $c4['numerator'] === 4 && $c4['percent'] === 80.0, '(c) Số người duy nhất: 4/5 người thuộc nhóm yếu thế, người thuộc nhiều nhóm chỉ đếm một lần');
$pdo->exec("UPDATE residential_groups SET is_pilot = 0 WHERE id = {$g4}");
$pdo->exec("UPDATE residential_groups SET is_pilot = 1 WHERE id IN ({$groupIds['P2']})");
$pdo->exec("UPDATE residential_groups SET is_pilot = 0 WHERE id IN ({$groupIds['P1']}, {$groupIds['P3']})");
$r = call($router, 'GET', '/admin/pilot/metrics', [], $adminCookie, [], '10.8.6.3');
check($r->body['metrics']['a']['total']['suppressed'] === true && $r->body['metrics']['a']['total']['display'] === '< 5', 'Chỉ còn tổ 2 người là thí điểm: tổng chung cũng hiển thị "< 5"');
$pdo->exec("UPDATE residential_groups SET is_pilot = 1 WHERE id IN ({$groupIds['P1']}, {$groupIds['P3']})");

echo "[Tích hợp] In thẻ QR + PIN hàng loạt theo tổ\n";
$r = call($router, 'POST', "/volunteer/groups/{$groupIds['P2']}/cards", [], $volCookie, [], '10.8.7.1');
check($r->status === 403, 'Tình nguyện viên không in thẻ cho tổ không phụ trách');
$r = call($router, 'POST', "/volunteer/groups/{$groupIds['P1']}/cards", ['learnerIds' => [$learners['P2'][0]['id']]], $volCookie, [], '10.8.7.2');
check($r->status === 404, 'Danh sách có học viên ngoài tổ bị từ chối');
$r = call($router, 'POST', "/volunteer/groups/{$groupIds['P1']}/cards", ['learnerIds' => []], $volCookie, [], '10.8.7.3');
check($r->status === 400, 'Danh sách rỗng bị từ chối');
$oldPin = $learners['P1'][0]['pin'];
$r = call($router, 'POST', "/volunteer/groups/{$groupIds['P1']}/cards", ['revokeOld' => true], $volCookie, [], '10.8.7.4');
$cards = $r->body['cards'] ?? [];
check($r->status === 201 && count($cards) === 6, 'In cả tổ: 6 thẻ mới');
check(count(array_unique(array_column($cards, 'cardToken'))) === 6 && preg_match('/^\d{6}$/', $cards[0]['pin']) === 1 && $cards[0]['learner']['activeCards'] === 1, 'Mỗi thẻ có token và PIN riêng; thẻ cũ bị thu hồi');
$r = call($router, 'POST', '/auth/card', ['token' => $cards[0]['cardToken'], 'pin' => $cards[0]['pin']], null, [], '10.8.7.5');
check($r->status === 200, 'Thẻ in hàng loạt đăng nhập được');
$r = call($router, 'POST', '/auth/phone', ['phone' => $learners['P1'][0]['phone'], 'pin' => $oldPin], null, [], '10.8.7.6');
check($r->status === 401 || $oldPin === $cards[0]['pin'], 'PIN cũ hết hiệu lực sau khi in lại');
$ids = array_column(array_column($cards, 'learner'), 'id');
$some = call($router, 'POST', "/volunteer/groups/{$groupIds['P1']}/cards", ['learnerIds' => array_slice($ids, 0, 2)], $volCookie, [], '10.8.7.7');
check($some->status === 201 && count($some->body['cards']) === 2, 'In theo danh sách chọn');
check((int) $pdo->query("SELECT COUNT(*) FROM audit_log WHERE action = 'card.batch_issue'")->fetchColumn() === 8, 'Mỗi thẻ in hàng loạt được ghi nhật ký kiểm toán');
$r = call($router, 'POST', "/volunteer/groups/{$groupIds['P3']}/cards", [], $adminCookie, [], '10.8.7.8');
check($r->status === 201 && count($r->body['cards']) === 7, 'Quản trị in được thẻ cho mọi tổ');

echo "[Tích hợp] Quyền riêng tư với phiếu quan sát\n";
$latest = $some->body['cards'][1];
$pCookie = cookieFrom(call($router, 'POST', '/auth/card', ['token' => $latest['cardToken'], 'pin' => $latest['pin']], null, [], '10.8.8.1'));
$r = call($router, 'GET', '/me/data', [], $pCookie, [], '10.8.8.2');
check($r->status === 200 && count($r->body['data']['observations']) === 2, 'Dữ liệu của tôi có cả các lần đo trước/sau');
$learnerWithNote = $learners['P1'][1]['id'];
$pdo->exec("UPDATE assessment_sessions SET note = 'Bà ở nhà số 12' WHERE learner_id = '{$learnerWithNote}'");
$delCookie = cookieFrom(call($router, 'POST', '/auth/phone', ['phone' => $learners['P1'][1]['phone'], 'pin' => $latest['pin']], null, [], '10.8.8.3'));
$r = call($router, 'POST', '/me/delete', ['confirm' => 'XÓA'], $delCookie, [], '10.8.8.4');
$kept = $pdo->query("SELECT COUNT(*), SUM(note IS NOT NULL) FROM assessment_sessions WHERE learner_id = '{$learnerWithNote}'")->fetch(PDO::FETCH_NUM);
check($r->status === 200 && (int) $kept[0] === 2 && (int) $kept[1] === 0, 'Xóa tài khoản: giữ mức đo ẩn danh, xóa ghi chú tự do');

echo "[Tích hợp] Danh sách ảnh Android cần chụp\n";
$r = call($router, 'GET', '/photo-tasks', [], $guestCookie, [], '10.9.0.1');
check($r->status === 403, 'Học viên không xem được danh sách ảnh cần chụp');
$r = call($router, 'GET', '/photo-tasks', [], $volCookie, [], '10.9.0.2', ['level' => 'easy']);
$easyTasks = $r->body['tasks'] ?? [];
check($r->status === 200 && $r->body['total'] === count($easyTasks) && $r->body['done'] === 0 && count($easyTasks) >= 60, 'Tình nguyện viên xem được danh sách: ' . count($easyTasks) . ' bước bản dễ cần ảnh');
check(array_unique(array_column($easyTasks, 'level')) === ['easy'] && strlen($easyTasks[0]['brief']) > 20, 'Mỗi việc có mô tả cụ thể cần chụp gì');
check(array_diff(array_unique(array_column($easyTasks, 'lesson')), range(0, 32)) === [], 'Danh sách gồm bài có hướng dẫn chụp ảnh (0–32, kể cả 9 bài cũ đã có Bản dễ)');
$noPhoto = (int) $pdo->query("SELECT COUNT(*) FROM lesson_steps WHERE lesson_no IN (26, 27) AND photo_brief IS NOT NULL")->fetchColumn();
check($noPhoto === 0, 'Bài khóa nòng cốt chỉ có lời nói (26, 27) không bị yêu cầu chụp ảnh');
$r = call($router, 'GET', '/photo-tasks', [], $adminCookie, [], '10.9.0.3', ['level' => 'full']);
check($r->status === 200 && $r->body['total'] > 40 && array_unique(array_column($r->body['tasks'], 'level')) === ['full'], 'Lọc theo bản đầy đủ');

$img1 = \SonTra\Services\MediaService::publicPrefix() . '/image-aaaaaaaaaaaaaaaaaaaa.webp';
$img2 = \SonTra\Services\MediaService::publicPrefix() . '/image-bbbbbbbbbbbbbbbbbbbb.webp';
// Đường dẫn trong CSDL phải có tệp thật trên đĩa thì trang học mới hiện (MediaIntegrity): tạo tệp giả cho kiểm thử.
$placeMedia = static function (string ...$urls): void {
    $dir = \SonTra\Services\MediaService::directory();
    is_dir($dir) || mkdir($dir, 0755, true);
    foreach ($urls as $u) {
        file_put_contents($dir . '/' . basename($u), 'kiem-thu');
    }
};
$placeMedia($img1, $img2);
$r = call($router, 'PUT', '/photo-tasks/9/easy/1', ['imageUrl' => 'https://ngoai.example/a.jpg', 'imageAlt' => 'Màn hình chính Android'], $volCookie, [], '10.9.1.1');
check($r->status === 400, 'Ảnh phải là ảnh đã tải lên hệ thống');
$r = call($router, 'PUT', '/photo-tasks/9/easy/1', ['imageUrl' => $img1, 'imageAlt' => ''], $volCookie, [], '10.9.1.2');
check($r->status === 400, 'Ảnh phải có mô tả');
$r = call($router, 'PUT', '/photo-tasks/9/easy/99', ['imageUrl' => $img1, 'imageAlt' => 'Màn hình chính Android'], $volCookie, [], '10.9.1.3');
check($r->status === 404, 'Bước không tồn tại → 404');
$r = call($router, 'PUT', '/photo-tasks/9/easy/1', ['imageUrl' => $img1, 'imageAlt' => 'Màn hình chính Android, khoanh biểu tượng Điện thoại'], $volCookie, [], '10.9.1.4');
check($r->status === 200 && $pdo->query("SELECT status FROM lessons WHERE lesson_no = 9")->fetchColumn() === 'draft', 'Tình nguyện viên gắn ảnh vào bước còn trống; bài vẫn là nháp');
$r = call($router, 'GET', '/photo-tasks', [], $volCookie, [], '10.9.1.5', ['level' => 'easy']);
check($r->body['done'] === 1 && $r->body['total'] === count($easyTasks), 'Số bước đã có ảnh tăng lên 1');
$r = call($router, 'PUT', '/photo-tasks/9/easy/1', ['imageUrl' => $img2, 'imageAlt' => 'Ảnh thay thế'], $volCookie, [], '10.9.1.6');
check($r->status === 403, 'Tình nguyện viên không ghi đè ảnh đã có');
$r = call($router, 'PUT', '/photo-tasks/9/easy/1', ['imageUrl' => $img2, 'imageAlt' => 'Ảnh thay thế'], $adminCookie, [], '10.9.1.7');
check($r->status === 200 && $pdo->query("SELECT image_url FROM lesson_steps WHERE lesson_no = 9 AND level = 'easy' AND step_no = 1")->fetchColumn() === $img2, 'Quản trị viên thay được ảnh');
$r = call($router, 'PUT', '/photo-tasks/9/easy/2', ['imageUrl' => $img1, 'imageAlt' => 'Danh bạ mẫu'], $guestCookie, [], '10.9.1.8');
check($r->status === 403, 'Học viên không gắn được ảnh');

// Bài đang thẩm định: gắn ảnh là sửa nội dung, bài về nháp và yêu cầu thẩm định cũ hết hiệu lực.
$before = $pdo->query("SELECT status FROM lessons WHERE lesson_no = 15")->fetchColumn();
$r = call($router, 'PUT', '/photo-tasks/15/easy/1', ['imageUrl' => $img1, 'imageAlt' => 'Cài đặt, màn hình khóa'], $adminCookie, [], '10.9.1.9');
$after = $pdo->query("SELECT status FROM lessons WHERE lesson_no = 15")->fetchColumn();
$superseded = (int) $pdo->query("SELECT COUNT(*) FROM review_requests WHERE lesson_no = 15 AND status = 'superseded'")->fetchColumn();
check($before === 'in_review' && $after === 'draft' && $superseded >= 1 && $r->status === 200, 'Gắn ảnh vào bài đang thẩm định: bài về nháp, yêu cầu cũ hết hiệu lực');
$view = call($router, 'GET', '/admin/lessons', [], $adminCookie, [], '10.9.2.1')->body['lessons'];
$l9 = array_values(array_filter($view, static fn(array $l): bool => $l['lesson'] === 9))[0];
check(($l9['variants']['easy']['steps'][1]['photo_brief'] ?? '') !== '' && $l9['variants']['easy']['steps'][0]['image_url'] === $img2, 'Quản trị thấy cả mô tả cần chụp lẫn ảnh đã gắn');

echo "[Tích hợp] Âm thanh ghi âm/tải lên cho từng bài, từng bước (bản vá lần 2)\n";
$aud1 = \SonTra\Services\MediaService::publicPrefix() . '/audio-aaaaaaaaaaaaaaaaaaaa.m4a';
$aud2 = \SonTra\Services\MediaService::publicPrefix() . '/audio-bbbbbbbbbbbbbbbbbbbb.wav';
$placeMedia($aud1, $aud2);
foreach (['M4A ', 'mp41', 'mp42', 'isom', 'iso2', 'iso5', 'iso6'] as $brand) {
    $ok = \SonTra\Services\MediaService::detectExtension('audio', "\0\0\0\x1cftyp" . $brand . "\0\0\0\0") === 'm4a';
    check($ok, "Âm thanh MP4/M4A nhãn '{$brand}' (kể cả bản ghi từ trình duyệt) được nhận");
}
check(\SonTra\Services\MediaService::detectExtension('audio', "\x1aE\xdf\xa3" . str_repeat("\0", 12)) === null, 'WebM bị từ chối (trình duyệt đổi sang WAV trước khi tải)');

$uploadAs = static function (?string $cookie, string $kind, string $ip) use ($router): int {
    $_POST = ['kind' => $kind];
    $status = call($router, 'POST', '/admin/media', [], $cookie, [], $ip)->status;
    $_POST = [];
    return $status;
};
check($uploadAs($volCookie, 'audio', '10.9.3.1') === 400, 'Tình nguyện viên được phép tải âm thanh (qua kiểm tra quyền, chỉ thiếu tệp)');
check($uploadAs($volCookie, 'evidence', '10.9.3.2') === 403, 'Tình nguyện viên không tải được tệp minh chứng');
check($uploadAs($volCookie, 'video', '10.9.3.3') === 403, 'Tình nguyện viên không tải được video');
check($uploadAs($guestCookie, 'audio', '10.9.3.4') === 403, 'Học viên không tải được âm thanh');

$r = call($router, 'GET', '/media-slots', [], $guestCookie, [], '10.9.4.1');
check($r->status === 403, 'Học viên không xem được danh sách chỗ gắn tệp');
$r = call($router, 'GET', '/media-slots', [], $volCookie, [], '10.9.4.2');
$slot9 = array_values(array_filter($r->body['lessons'] ?? [], static fn(array $l): bool => $l['lesson'] === 9))[0] ?? null;
check($r->status === 200 && $slot9 !== null && count($slot9['steps']) >= 8 && $slot9['audioUrl'] === null && !isset($slot9['quiz']), 'Tình nguyện viên thấy mọi bài và từng bước, không kèm đáp án');

$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => 'https://ngoai.example/a.mp3'], $volCookie, [], '10.9.4.3');
check($r->status === 400, 'Âm thanh của bước phải là tệp đã tải lên hệ thống');
$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => $img1], $volCookie, [], '10.9.4.4');
check($r->status === 400, 'Không gắn được tệp ảnh vào chỗ âm thanh');
$r = call($router, 'PUT', '/media-slots/9/easy/99/audio', ['audioUrl' => $aud1], $volCookie, [], '10.9.4.5');
check($r->status === 404, 'Bước không tồn tại → 404 (âm thanh)');
$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => $aud1], $guestCookie, [], '10.9.4.6');
check($r->status === 403, 'Học viên không gắn được âm thanh');
$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => $aud1], $volCookie, [], '10.9.4.7');
check($r->status === 200 && $pdo->query("SELECT audio_url FROM lesson_steps WHERE lesson_no = 9 AND level = 'easy' AND step_no = 1")->fetchColumn() === $aud1, 'Tình nguyện viên gắn âm thanh vào bước còn trống');
$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => $aud2], $volCookie, [], '10.9.4.8');
check($r->status === 403, 'Tình nguyện viên không ghi đè âm thanh đã có');
$r = call($router, 'PUT', '/media-slots/9/easy/1/audio', ['audioUrl' => $aud2], $adminCookie, [], '10.9.4.9');
check($r->status === 200, 'Quản trị viên thay được âm thanh của bước');

$lesson9 = static fn(): array => array_values(array_filter(call($router, 'GET', '/admin/lessons', [], $adminCookie, [], '10.9.5.1')->body['lessons'], static fn(array $l): bool => $l['lesson'] === 9))[0];
$v9 = $lesson9()['variants'];
$r = call($router, 'PUT', '/admin/lessons/9/variants', $v9, $adminCookie, [], '10.9.5.2');
check($r->status === 200 && $lesson9()['variants']['easy']['steps'][0]['audio_url'] === $aud2, 'Lưu lại các bước trong Biên tập giữ nguyên âm thanh đã gắn');
$v9['easy']['steps'][0]['audio_url'] = 'https://ngoai.example/a.mp3';
$r = call($router, 'PUT', '/admin/lessons/9/variants', $v9, $adminCookie, [], '10.9.5.3');
check($r->status === 400, 'Biên tập cũng không nhận âm thanh ngoài hệ thống cho bước');

$public = static fn(string $ip): array => call($router, 'GET', '/lessons', [], null, [], $ip)->body['lessons'];
$live = array_values(array_filter($public('10.9.6.1'), static fn(array $l): bool => ($l['audio_url'] ?? null) === null))[0];
$r = call($router, 'PUT', "/media-slots/{$live['lesson']}/audio", ['audioUrl' => $aud1, 'filename' => 'doc-bai.m4a'], $volCookie, [], '10.9.6.2');
$row = $pdo->query("SELECT status, audio_url, audio_type, audio_filename FROM lessons WHERE lesson_no = {$live['lesson']}")->fetch();
check($r->status === 200 && $row['status'] === 'draft' && $row['audio_url'] === $aud1 && $row['audio_type'] === 'file' && $row['audio_filename'] === 'doc-bai.m4a', 'Gắn âm thanh cả bài vào bài đang đăng: bản soạn về nháp');
$after = array_values(array_filter($public('10.9.6.3'), static fn(array $l): bool => $l['lesson'] === $live['lesson']))[0] ?? null;
check($after !== null && ($after['audio_url'] ?? null) === null, 'Người học vẫn thấy bản đã đăng, chưa nghe tệp chưa duyệt');
$r = call($router, 'PUT', "/media-slots/{$live['lesson']}/audio", ['audioUrl' => $aud2], $volCookie, [], '10.9.6.4');
check($r->status === 403, 'Tình nguyện viên không thay âm thanh cả bài đã có');
$audit = (int) $pdo->query("SELECT COUNT(*) FROM audit_log WHERE action IN ('lesson.audio', 'lesson.step_audio')")->fetchColumn();
check($audit === 3, 'Mỗi lần gắn âm thanh đều ghi audit_log');
$pdo->exec("UPDATE accounts SET must_change = 1 WHERE id = " . $pdo->quote($volId));
$r = call($router, 'PUT', '/media-slots/9/easy/2/audio', ['audioUrl' => $aud1], $volCookie, [], '10.9.7.1');
check(in_array($r->status, [401, 403], true) && $uploadAs($volCookie, 'audio', '10.9.7.2') !== 400, 'Chưa đổi mật khẩu tạm thì không tải, không gắn được âm thanh');
$pdo->exec("UPDATE accounts SET must_change = 0 WHERE id = " . $pdo->quote($volId));

echo "[Tích hợp] Phê duyệt & Đăng bài trực tiếp, trình soạn từng bước\n";
$admin1 = static fn(int $no): array => array_values(array_filter(call($router, 'GET', '/admin/lessons', [], $adminCookie, [], '10.9.8.1')->body['lessons'], static fn(array $l): bool => $l['lesson'] === $no))[0];
$isPublic = static fn(int $no, string $ip): bool => in_array($no, array_column(call($router, 'GET', '/lessons', [], null, [], $ip)->body['lessons'], 'lesson'), true);
$reviewRows = static fn(int $no): array => $pdo->query("SELECT org, status, method, note, recorded_by, decided_at FROM review_requests WHERE lesson_no = {$no} AND status <> 'superseded' ORDER BY org")->fetchAll();

$r = call($router, 'POST', '/admin/lessons/31/approve-publish', [], $volCookie, [], '10.9.8.2');
check($r->status === 403 && !$isPublic(31, '10.9.8.3'), 'Tình nguyện viên không phê duyệt, đăng được bài');
$r = call($router, 'POST', '/admin/lessons/31/approve-publish', [], $adminCookie, [], '10.9.8.4');
$rows = $reviewRows(31);
check($r->status === 200 && $r->body['lesson']['status'] === 'published' && $isPublic(31, '10.9.8.5'), 'Quản trị viên phê duyệt và đăng thẳng bài nháp y tế');
check(count($rows) === 1 && $rows[0]['org'] === 'health' && $rows[0]['method'] === 'admin' && str_contains((string) $rows[0]['note'], 'chưa có xác nhận') && $rows[0]['recorded_by'] !== null && $rows[0]['decided_at'] !== null, 'Biên bản ghi Admin duyệt, chưa có xác nhận của cơ quan, kèm người và thời gian');
check($r->body['lesson']['unconfirmed_orgs'] === ['health'] && $r->body['lesson']['published_version_id'] !== null, 'Dạng quản trị đánh dấu cơ quan chưa xác nhận và có phiên bản đã khóa');
$kind = $pdo->query('SELECT kind FROM lesson_versions WHERE id = ' . (int) $r->body['lesson']['published_version_id'])->fetchColumn();
check($kind === 'review', 'Phiên bản đã duyệt được khóa trong lesson_versions');
$r = call($router, 'POST', '/admin/lessons/31/approve-publish', [], $adminCookie, [], '10.9.8.6');
check($r->status === 409, 'Bài đã đăng, không có thay đổi: không duyệt lại');

call($router, 'POST', '/admin/lessons/17/tested', [], $adminCookie, [], '10.9.8.7');
call($router, 'POST', '/admin/lessons/17/submit-review', [], $adminCookie, [], '10.9.8.8');
$req17 = (int) $pdo->query("SELECT id FROM review_requests WHERE lesson_no = 17 AND status = 'pending' AND org = 'police'")->fetchColumn();
$r = call($router, 'POST', "/reviews/{$req17}/decision", ['decision' => 'approved', 'publish' => true], $policeCookie, [], '10.9.8.9');
check($r->status === 200 && $r->body['request']['published'] === true && $isPublic(17, '10.9.8.10'), 'Người thẩm định đúng nhóm "Phê duyệt & Đăng bài": bài đăng ngay');
check($admin1(17)['unconfirmed_orgs'] === [], 'Cơ quan tự duyệt thì không bị ghi là chưa xác nhận');

call($router, 'POST', '/admin/lessons/19/tested', [], $adminCookie, [], '10.9.8.11');
$r = call($router, 'POST', '/admin/lessons/19/submit-review', [], $adminCookie, [], '10.9.8.12');
$version19 = $r->body['lesson']['review_version_id'];
$r = call($router, 'POST', '/admin/lessons/19/approve-publish', [], $adminCookie, [], '10.9.8.13');
check($r->status === 200 && $r->body['lesson']['published_version_id'] === $version19, 'Đang chờ thẩm định: Admin duyệt đúng phiên bản đã gửi');

$step = static fn(string $text): array => ['text' => $text, 'image_url' => null, 'image_alt' => '', 'ios_note' => 'Trên iPhone tương tự'];
$new = ['title' => 'Bài soạn theo bước', 'group_no' => 1, 'body' => "1. Mở máy\n\n2. Chạm Cài đặt", 'quiz' => ['question' => 'Câu hỏi?', 'options' => ['A', 'B'], 'correctChoice' => 0, 'explanation' => 'Vì A.'],
    'variants' => ['full' => ['goal' => 'Làm quen', 'steps' => [$step('Mở máy'), ['image_url' => $img1, 'image_alt' => 'Ảnh bước 2'] + $step('Chạm Cài đặt')]]]];
$r = call($router, 'POST', '/admin/lessons', $new, $adminCookie, [], '10.9.8.14');
$no = $r->body['lesson']['lesson'] ?? 0;
check($r->status === 201 && count($r->body['lesson']['variants']['full']['steps']) === 2 && $r->body['lesson']['variants']['full']['steps'][1]['image_url'] === $img1, 'Thêm bài mới kèm các bước có ảnh trong một lần lưu');
$bad = $new;
$bad['variants']['full']['steps'][1]['image_url'] = 'https://ngoai.example/a.png';
$r = call($router, 'PUT', "/admin/lessons/{$no}", $bad, $adminCookie, [], '10.9.8.15');
check($r->status === 400 && $admin1($no)['variants']['full']['steps'][1]['image_url'] === $img1, 'Ảnh ngoài hệ thống bị từ chối, các bước cũ còn nguyên');
$r = call($router, 'PUT', "/admin/lessons/{$no}", ['title' => 'Đổi tên'], $adminCookie, [], '10.9.8.16');
check($r->status === 200 && count($r->body['lesson']['variants']['full']['steps']) === 2, 'Sửa tên bài (không gửi các bước) giữ nguyên các bước');
call($router, 'POST', "/admin/lessons/{$no}/approve-publish", [], $adminCookie, [], '10.9.8.17');
$pub = array_values(array_filter(call($router, 'GET', '/lessons', [], null, [], '10.9.8.18')->body['lessons'], static fn(array $l): bool => $l['lesson'] === $no))[0] ?? null;
check($pub !== null && $pub['variants']['full']['steps'][1]['image_url'] === $img1, 'Trang học nhận đúng từng bước và ảnh sau khi đăng');
check((int) $pdo->query("SELECT COUNT(*) FROM audit_log WHERE action = 'lesson.admin_approve'")->fetchColumn() === 3, 'Mỗi lần Admin duyệt trực tiếp đều ghi audit_log');

// Xóa ảnh gắn nhầm; bỏ ảnh có sẵn trong kho
$volunteerRemove = call($router, 'DELETE', "/media-slots/{$no}/full/2/image", [], $volCookie, [], '10.9.9.1');
check($volunteerRemove->status === 403 && $admin1($no)['variants']['full']['steps'][1]['image_url'] === $img1, 'Tình nguyện viên không xóa được ảnh');
$r = call($router, 'DELETE', "/media-slots/{$no}/full/2/image", [], $adminCookie, [], '10.9.9.2');
$after = $admin1($no);
check($r->status === 200 && $after['variants']['full']['steps'][1]['image_url'] === null && $after['status'] === 'draft', 'Quản trị viên xóa ảnh gắn nhầm; bài về nháp');
$pub = array_values(array_filter(call($router, 'GET', '/lessons', [], null, [], '10.9.9.3')->body['lessons'], static fn(array $l): bool => $l['lesson'] === $no))[0] ?? null;
check($pub !== null && $pub['variants']['full']['steps'][1]['image_url'] === $img1, 'Người học vẫn thấy bản đã đăng cho tới khi duyệt lại');
$r = call($router, 'DELETE', "/media-slots/{$no}/full/2/image", [], $adminCookie, [], '10.9.9.4');
check($r->status === 409, 'Bước không còn ảnh: không xóa lần nữa');
$hidden = $new;
$hidden['variants']['full']['steps'][0]['hide_stock_photo'] = true;
$hidden['variants']['full']['steps'][1]['image_url'] = null;
call($router, 'PUT', "/admin/lessons/{$no}", $hidden, $adminCookie, [], '10.9.9.5');
call($router, 'POST', "/admin/lessons/{$no}/approve-publish", [], $adminCookie, [], '10.9.9.6');
$pub = array_values(array_filter(call($router, 'GET', '/lessons', [], null, [], '10.9.9.7')->body['lessons'], static fn(array $l): bool => $l['lesson'] === $no))[0] ?? null;
check($pub !== null && $pub['variants']['full']['steps'][0]['hide_stock_photo'] === true && $pub['variants']['full']['steps'][1]['hide_stock_photo'] === false, 'Lựa chọn bỏ ảnh kho được lưu và tới trang học sau khi đăng');
check((int) $pdo->query("SELECT COUNT(*) FROM audit_log WHERE action = 'lesson.step_image_remove'")->fetchColumn() === 1, 'Xóa ảnh có ghi audit_log');

echo "[Tích hợp] Ảnh bài học: CSDL trỏ tới tệp không có trên máy chủ (sự cố 05/12/2026)\n";
// Tái hiện: ảnh được tải lên ở MÁY KHÁC (XAMPP) nhưng ghi đường dẫn vào CSDL của host, nên host không có tệp.
$lost = \SonTra\Services\MediaService::publicPrefix() . '/image-57defdc911568ed1825e.gif';
$fresh = \SonTra\Services\MediaService::publicPrefix() . '/image-cccccccccccccccccccc.gif';
$placeMedia($lost, $fresh);
$lostStep = ['image_url' => $lost, 'image_alt' => 'Hình 1: Minh họa thao tác tăng cỡ chữ'] + $step('Tăng cỡ chữ');
$r = call($router, 'POST', '/admin/lessons', ['title' => 'Bài có ảnh bị mất', 'group_no' => 1, 'body' => 'Bài kiểm thử ảnh',
    'quiz' => ['question' => 'Câu hỏi?', 'options' => ['A', 'B'], 'correctChoice' => 0, 'explanation' => 'Vì A.'],
    'variants' => ['full' => ['goal' => 'Chữ to', 'steps' => [$lostStep]]]], $adminCookie, [], '10.9.9.30');
$lostNo = $r->body['lesson']['lesson'];
call($router, 'POST', "/admin/lessons/{$lostNo}/approve-publish", [], $adminCookie, [], '10.9.9.31');
@unlink(\SonTra\Services\MediaService::directory() . '/' . basename($lost));
$publicOf = static function (int $no, string $ip) use ($router): ?array {
    return array_values(array_filter(call($router, 'GET', '/lessons', [], null, [], $ip)->body['lessons'], static fn(array $l): bool => $l['lesson'] === $no))[0] ?? null;
};
$pub = $publicOf($lostNo, '10.9.9.32');
check($pub !== null && $pub['variants']['full']['steps'][0]['image_url'] === null && $pub['variants']['full']['steps'][0]['text'] === 'Tăng cỡ chữ',
    'Tệp ảnh không còn trên máy chủ: trang học không nhận đường dẫn hỏng, bước vẫn hiện chữ');
$adm = $admin1($lostNo)['variants']['full']['steps'][0];
check($adm['image_url'] === $lost && ($adm['image_missing'] ?? false) === true, 'Quản trị vẫn thấy đường dẫn cũ kèm cờ thiếu tệp để tải lại');
$h = call($router, 'GET', '/health', [], null, [], '10.9.9.33')->body['media'];
check($h['ok'] === false && in_array(basename($lost), array_column($h['missing'], 'file'), true)
    && str_contains(implode(' ', array_column($h['missing'], 'where')), "Bài #{$lostNo}, bản đang đăng"),
    '/health liệt kê tệp thiếu và chỉ rõ bài, bản đang đăng');
// Tải lại ảnh khác vào bước: bản nháp có ảnh, người học CHƯA thấy cho tới khi Phê duyệt & Đăng bài.
$r = call($router, 'PUT', "/photo-tasks/{$lostNo}/full/1", ['imageUrl' => $fresh, 'imageAlt' => 'Ảnh minh họa thao tác'], $adminCookie, [], '10.9.9.34');
check($r->status === 200 && $publicOf($lostNo, '10.9.9.35')['variants']['full']['steps'][0]['image_url'] === null, 'Ảnh mới gắn vào bản nháp: người học chưa thấy khi chưa đăng lại');
call($router, 'POST', "/admin/lessons/{$lostNo}/approve-publish", [], $adminCookie, [], '10.9.9.36');
check($publicOf($lostNo, '10.9.9.37')['variants']['full']['steps'][0]['image_url'] === $fresh, 'Sau Phê duyệt & Đăng bài: người học thấy ảnh mới, tệp có thật');
// Khôi phục bằng cách chép tệp cũ vào thư mục media: không cần sửa CSDL.
$placeMedia($lost);
check(!in_array(basename($lost), array_column(call($router, 'GET', '/health', [], null, [], '10.9.9.38')->body['media']['missing'], 'file'), true),
    'Chép lại tệp đúng tên vào uploads/media là khôi phục xong');
$dir = \SonTra\Services\MediaService::directory();
@unlink($dir . '/' . basename($lost));
@unlink($dir . '/' . basename($fresh));

echo "[Tích hợp] Bài khóa nòng cốt chỉ dành cho tình nguyện viên
";
$r = call($router, 'POST', '/admin/lessons/26/approve-publish', [], $adminCookie, [], '10.9.9.20');
check($r->status === 200, 'Đăng được bài khóa nòng cốt #26');
$guestNos = array_column(call($router, 'GET', '/lessons', [], null, [], '10.9.9.21')->body['lessons'], 'lesson');
$volNos = array_column(call($router, 'GET', '/lessons', [], $volCookie, [], '10.9.9.22')->body['lessons'], 'lesson');
check(!in_array(26, $guestNos, true), 'Người dân không nhận bài dành riêng cho tình nguyện viên');
check(in_array(26, $volNos, true), 'Tình nguyện viên nhận được bài khóa nòng cốt');

