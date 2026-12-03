<?php

declare(strict_types=1);

/**
 * Kiểm thử Giai đoạn 0, bước 3: quy trình biên tập và thẩm định (khóa phiên bản đã duyệt), hỗ trợ (gọi hỗ trợ,
 * nhờ gọi lại), lớp học tại tổ dân phố, tác vụ nền. Được run.php nạp sau community_privacy_test.php
 * (dùng lại $adminCookie, $volCookie, $volId, $groupA, $groupB, $guestCookie).
 */

use SonTra\Services\MediaService;

/** @var \SonTra\Http\Router $router */
/** @var PDO $pdo */

/** Bài học công khai theo số bài (null nếu khách không thấy). */
$publicLesson = static function (int $no) use ($router): ?array {
    foreach (call($router, 'GET', '/lessons', [], null, [], '10.5.9.9')->body['lessons'] as $l) {
        if ($l['lesson'] === $no) {
            return $l;
        }
    }
    return null;
};
$newReviewer = static function (string $email, string $org, string $ip) use ($router, $adminCookie): ?string {
    call($router, 'POST', '/admin/reviewers', ['email' => $email, 'fullName' => 'Người Thẩm Định ' . $org, 'initialPassword' => 'ThamDinh2026!!', 'org' => $org], $adminCookie, [], $ip . '1');
    return cookieFrom(call($router, 'POST', '/auth/login', ['email' => $email, 'password' => 'ThamDinh2026!!'], null, [], $ip . '2'));
};

echo "[Tích hợp] Biên tập: 2 mức trình bày, bản đang đăng không đổi khi sửa\n";
$pdo->exec('UPDATE lessons SET hidden = 0, deleted_at = NULL WHERE lesson_no IN (1, 2)');
$before = $publicLesson(1);
$image = MediaService::publicPrefix() . '/image-0123456789abcdef.webp';
$variants = [
    'easy' => ['goal' => 'Bật được Wifi', 'steps' => [
        ['text' => 'Mở Cài đặt', 'image_url' => $image, 'image_alt' => 'Biểu tượng bánh răng Cài đặt', 'ios_note' => 'iPhone: biểu tượng Cài đặt màu xám'],
        ['text' => 'Chọn Wi-Fi rồi chọn mạng nhà mình'],
    ]],
    'full' => ['goal' => 'Kết nối Wifi và 4G an toàn', 'safety_note' => 'Không dùng Wifi công cộng để chuyển tiền', 'steps' => [['text' => 'Mở Cài đặt, chọn Kết nối']]],
];
$r = call($router, 'PUT', '/admin/lessons/1/variants', ['easy' => ['steps' => [['text' => 'Có ảnh', 'image_url' => 'https://ngoai.example/a.jpg', 'image_alt' => 'x']]]], $adminCookie, [], '10.5.0.1');
check($r->status === 400, 'Ảnh bước phải là ảnh đã tải lên hệ thống');
$r = call($router, 'PUT', '/admin/lessons/1/variants', ['easy' => ['steps' => [['text' => 'Có ảnh', 'image_url' => $image]]]], $adminCookie, [], '10.5.0.2');
check($r->status === 400, 'Ảnh thiếu mô tả (alt) bị từ chối');
$r = call($router, 'PUT', '/admin/lessons/1/variants', $variants, $adminCookie, [], '10.5.0.3');
check($r->status === 200 && $r->body['lesson']['status'] === 'draft' && count($r->body['lesson']['variants']['easy']['steps']) === 2,
    'Lưu bản dễ và bản đầy đủ: bài trở về nháp');
check($r->body['lesson']['variants']['easy']['steps'][0]['ios_note'] === 'iPhone: biểu tượng Cài đặt màu xám', 'Bước có ảnh Android và ghi chú khác biệt iPhone');
call($router, 'PUT', '/admin/lessons/1', ['title' => 'Tiêu đề nháp chưa duyệt của bài 1'], $adminCookie, [], '10.5.0.4');
$now = $publicLesson(1);
check($now !== null && $now['title'] === $before['title'] && $now['variants'] === [], 'Người học vẫn thấy bản đang đăng, không thấy bản nháp');
$r = call($router, 'POST', '/admin/lessons', ['title' => 'Bài mới chưa thẩm định', 'group_no' => 5, 'body' => 'Nội dung bài mới đủ dài để kiểm tra quy trình.', 'quiz' => ['question' => 'Câu hỏi?', 'options' => ['Đúng', 'Sai'], 'correctChoice' => 0]], $adminCookie, [], '10.5.0.5');
$draftNo = $r->body['lesson']['lesson'];
check($r->body['lesson']['status'] === 'draft' && $publicLesson($draftNo) === null, 'Bài mới là nháp, người học chưa thấy');
$r = call($router, 'POST', "/lessons/{$draftNo}/check", ['choice' => 0], null, [], '10.5.0.6');
check($r->status === 404, 'Không chấm được bài chưa đăng');

echo "[Tích hợp] Thẩm định: tự duyệt trên web và khóa phiên bản\n";
$r = call($router, 'POST', '/admin/lessons/1/submit-review', [], $adminCookie, [], '10.5.1.1');
check($r->status === 409, 'Chưa "đã kiểm tra" thì chưa gửi thẩm định được');
$r = call($router, 'POST', '/admin/lessons/1/tested', [], $adminCookie, [], '10.5.1.2');
check($r->status === 200 && $r->body['lesson']['status'] === 'tested', 'Nháp → đã kiểm tra');
$r = call($router, 'POST', '/admin/lessons/1/submit-review', [], $adminCookie, [], '10.5.1.3');
$versionId = $r->body['lesson']['review_version_id'] ?? 0;
check($r->status === 200 && $r->body['lesson']['status'] === 'in_review' && $versionId > 0, 'Gửi thẩm định: chụp phiên bản cố định');
$r = call($router, 'POST', '/admin/lessons/1/publish', [], $adminCookie, [], '10.5.1.4');
check($r->status === 409, 'Chưa duyệt thì không đăng được');

$wardCookie = $newReviewer('ward@t.test', 'ward', '10.5.2.');
$policeCookie = $newReviewer('police@t.test', 'police', '10.5.3.');
$r = call($router, 'GET', '/reviews', [], $wardCookie, [], '10.5.2.3', ['pending' => '1']);
$wardRequests = array_values(array_filter($r->body['requests'], static fn(array $q): bool => $q['lesson'] === 1));
check($r->status === 200 && count($wardRequests) === 1 && $wardRequests[0]['versionId'] === $versionId, 'Ban chỉ đạo phường thấy yêu cầu thẩm định bài nhóm 1');
$requestId = $wardRequests[0]['id'];
$r = call($router, 'GET', '/reviews', [], $policeCookie, [], '10.5.3.3', ['pending' => '1']);
check(array_filter($r->body['requests'], static fn(array $q): bool => $q['lesson'] === 1) === [], 'Công an không thấy yêu cầu của cơ quan khác');
$r = call($router, 'GET', "/reviews/{$requestId}", [], $policeCookie, [], '10.5.3.4');
check($r->status === 404, 'Công an không mở được yêu cầu của cơ quan khác');
$r = call($router, 'GET', "/reviews/{$requestId}", [], $wardCookie, [], '10.5.2.4');
check($r->status === 200 && $r->body['request']['snapshot']['title'] === 'Tiêu đề nháp chưa duyệt của bài 1'
    && isset($r->body['request']['snapshot']['quiz_json']), 'Người thẩm định xem đúng bản chụp (có cả đáp án)');
$r = call($router, 'POST', "/reviews/{$requestId}/decision", ['decision' => 'approved'], $volCookie, [], '10.5.2.5');
check($r->status === 403 || $r->status === 404, 'Tình nguyện viên không duyệt được');
$r = call($router, 'POST', "/reviews/{$requestId}/decision", ['decision' => 'changes_requested'], $wardCookie, [], '10.5.2.6');
check($r->status === 400, 'Yêu cầu sửa phải ghi rõ nội dung cần sửa');
$r = call($router, 'POST', "/reviews/{$requestId}/decision", ['decision' => 'approved', 'note' => 'Nội dung phù hợp'], $wardCookie, [], '10.5.2.7');
check($r->status === 200 && $r->body['request']['status'] === 'approved' && $r->body['request']['method'] === 'self', 'Người thẩm định tự duyệt trên web');
$r = call($router, 'POST', "/reviews/{$requestId}/decision", ['decision' => 'approved'], $wardCookie, [], '10.5.2.8');
check($r->status === 409, 'Không duyệt lại yêu cầu đã xử lý');
$r = call($router, 'POST', '/admin/lessons/1/publish', [], $adminCookie, [], '10.5.1.5');
check($r->status === 200 && $r->body['lesson']['status'] === 'published' && $r->body['lesson']['published_version_id'] === $versionId,
    'Đăng đúng phiên bản đã duyệt');
$due = strtotime($r->body['lesson']['review_due_at']);
check($due > strtotime('+5 months') && $due < strtotime('+7 months'), 'Hạn rà soát lại sau 6 tháng');
$now = $publicLesson(1);
check($now['title'] === 'Tiêu đề nháp chưa duyệt của bài 1' && count($now['variants']['easy']['steps']) === 2, 'Người học thấy phiên bản vừa đăng, có 2 mức trình bày');
check(!isset($now['quiz']['correctChoice']), 'Bản công khai vẫn không lộ đáp án');

call($router, 'PUT', '/admin/lessons/1', ['title' => 'Sửa sau khi đã đăng', 'quiz' => ['question' => 'Câu mới?', 'options' => ['A', 'B', 'C'], 'correctChoice' => 2]], $adminCookie, [], '10.5.1.6');
check($publicLesson(1)['title'] === 'Tiêu đề nháp chưa duyệt của bài 1', 'Sửa sau khi đăng: bản đã duyệt vẫn bị khóa cho người học');
$publishedQuiz = json_decode((string) $pdo->query("SELECT quiz_json FROM lesson_versions WHERE id = {$versionId}")->fetchColumn(), true);
$r = call($router, 'POST', '/lessons/1/check', ['choice' => (int) $publishedQuiz['correctChoice']], null, [], '10.5.1.7');
check($r->status === 200 && $r->body['correct'] === true, 'Chấm theo câu hỏi của bản đã đăng, không theo bản nháp');

echo "[Tích hợp] Thẩm định: điều phối viên xác nhận thay, có minh chứng\n";
call($router, 'POST', "/admin/lessons/{$draftNo}/tested", [], $adminCookie, [], '10.5.4.1');
$r = call($router, 'POST', "/admin/lessons/{$draftNo}/submit-review", [], $adminCookie, [], '10.5.4.2');
$draftVersion = $r->body['lesson']['review_version_id'];
$policeRequest = $pdo->query("SELECT id FROM review_requests WHERE lesson_no = {$draftNo} AND status = 'pending' AND org = 'police'")->fetchColumn();
check($policeRequest !== false, 'Bài nhóm 5 (an toàn số) phải được Công an phường thẩm định');
$evidence = ['orgName' => 'Công an phường Sơn Trà', 'reviewerName' => 'Đại úy Nguyễn Văn A', 'date' => date('Y-m-d'), 'fileUrl' => MediaService::publicPrefix() . '/evidence-0123456789abcdef.pdf'];
$r = call($router, 'POST', "/admin/reviews/{$policeRequest}/proxy", ['decision' => 'approved', 'evidence' => ['fileUrl' => $evidence['fileUrl']] + $evidence], $wardCookie, [], '10.5.4.3');
check($r->status === 403, 'Người thẩm định không dùng chức năng xác nhận thay');
$r = call($router, 'POST', "/admin/reviews/{$policeRequest}/proxy", ['decision' => 'approved', 'evidence' => ['fileUrl' => ''] + $evidence], $adminCookie, [], '10.5.4.4');
check($r->status === 400, 'Xác nhận thay thiếu tệp minh chứng → 400');
$r = call($router, 'POST', "/admin/reviews/{$policeRequest}/proxy", ['decision' => 'approved', 'evidence' => ['date' => date('Y-m-d', strtotime('+3 days'))] + $evidence], $adminCookie, [], '10.5.4.5');
check($r->status === 400, 'Ngày duyệt ở tương lai → 400');
$r = call($router, 'POST', "/admin/reviews/{$policeRequest}/proxy", ['decision' => 'approved', 'evidence' => ['reviewerName' => ''] + $evidence], $adminCookie, [], '10.5.4.6');
check($r->status === 400, 'Thiếu tên người duyệt → 400');
$r = call($router, 'POST', "/admin/reviews/{$policeRequest}/proxy", ['decision' => 'approved', 'evidence' => $evidence, 'note' => 'Văn bản số 12/CAP'], $adminCookie, [], '10.5.4.7');
check($r->status === 200 && $r->body['request']['method'] === 'proxy' && $r->body['request']['evidence']['reviewerName'] === 'Đại úy Nguyễn Văn A',
    'Xác nhận thay đủ minh chứng: được ghi nhận');
$audit = $pdo->query("SELECT detail_json FROM audit_log WHERE action = 'review.proxy' ORDER BY id DESC LIMIT 1")->fetchColumn();
check($audit !== false && json_decode($audit, true)['versionId'] === $draftVersion, 'Xác nhận thay được ghi nhật ký kiểm toán, gắn phiên bản');
$r = call($router, 'POST', "/admin/lessons/{$draftNo}/publish", [], $adminCookie, [], '10.5.4.8');
check($r->status === 200 && $publicLesson($draftNo) !== null, 'Bài mới được đăng sau khi Công an phường duyệt');

echo "[Tích hợp] Thẩm định: yêu cầu sửa và phiên bản hết hiệu lực\n";
call($router, 'PUT', '/admin/lessons/2', ['title' => 'Bài 2 bản sửa lần một'], $adminCookie, [], '10.5.5.1');
call($router, 'POST', '/admin/lessons/2/tested', [], $adminCookie, [], '10.5.5.2');
call($router, 'POST', '/admin/lessons/2/submit-review', [], $adminCookie, [], '10.5.5.3');
$stale = (int) $pdo->query("SELECT id FROM review_requests WHERE lesson_no = 2 AND status = 'pending' LIMIT 1")->fetchColumn();
call($router, 'PUT', '/admin/lessons/2', ['title' => 'Bài 2 sửa khi đang thẩm định'], $adminCookie, [], '10.5.5.4');
$status = $pdo->query("SELECT status FROM review_requests WHERE id = {$stale}")->fetchColumn();
$r = call($router, 'POST', "/reviews/{$stale}/decision", ['decision' => 'approved'], $wardCookie, [], '10.5.5.5');
check($status === 'superseded' && $r->status === 409, 'Sửa bài khi đang thẩm định: phiên bản cũ hết hiệu lực, không duyệt được');
call($router, 'POST', '/admin/lessons/2/tested', [], $adminCookie, [], '10.5.5.6');
call($router, 'POST', '/admin/lessons/2/submit-review', [], $adminCookie, [], '10.5.5.7');
$req2 = (int) $pdo->query("SELECT id FROM review_requests WHERE lesson_no = 2 AND status = 'pending' LIMIT 1")->fetchColumn();
$r = call($router, 'POST', "/reviews/{$req2}/decision", ['decision' => 'changes_requested', 'note' => 'Thêm bước kiểm tra tên mạng'], $wardCookie, [], '10.5.5.8');
$st = $pdo->query('SELECT status FROM lessons WHERE lesson_no = 2')->fetchColumn();
check($r->status === 200 && $st === 'draft', 'Yêu cầu sửa: bài trở về nháp kèm ghi chú');

echo "[Tích hợp] Tác vụ nền (jobs)\n";
$pdo->exec("UPDATE lessons SET review_due_at = UTC_TIMESTAMP() - INTERVAL 1 DAY WHERE lesson_no = {$draftNo}");
$pdo->exec("DELETE FROM site_settings WHERE setting_key = 'jobs_last_run_at'");
$r = call($router, 'POST', '/admin/jobs/run-if-due', [], $adminCookie, [], '10.5.6.1');
check($r->status === 200 && $r->body['ran'] === true && $r->body['results']['lessonsDueForReview'] >= 1, 'Trang quản trị kích hoạt tác vụ nền khi đến hạn');
check($pdo->query("SELECT status FROM lessons WHERE lesson_no = {$draftNo}")->fetchColumn() === 'needs_update', 'Bài quá 6 tháng chuyển sang "cần rà soát"');
check($publicLesson($draftNo)['title'] === 'Bài mới chưa thẩm định', 'Bài cần rà soát vẫn hiển thị bản đã duyệt cho người học');
$r = call($router, 'POST', "/admin/lessons/{$draftNo}/submit-review", [], $adminCookie, [], '10.5.6.0');
check($r->status === 200 && $r->body['lesson']['status'] === 'in_review', 'Bài cần rà soát gửi thẩm định lại được ngay');
$r = call($router, 'POST', '/admin/jobs/run-if-due', [], $adminCookie, [], '10.5.6.2');
check($r->status === 200 && $r->body['ran'] === false, 'Chạy lại trong 15 phút: bỏ qua');
$r = call($router, 'POST', '/admin/jobs/run-if-due', [], $volCookie, [], '10.5.6.3');
check($r->status === 403, 'TNV không kích hoạt được tác vụ nền');
putenv('JOBS_TOKEN');
$r = call($router, 'POST', '/jobs/run', [], null, ['x-jobs-token' => 'bat-ky'], '10.5.6.4');
check($r->status === 404, 'Chưa cấu hình JOBS_TOKEN: endpoint coi như không có');
putenv('JOBS_TOKEN=' . str_repeat('k', 40));
$r = call($router, 'POST', '/jobs/run', [], null, ['x-jobs-token' => str_repeat('x', 40)], '10.5.6.5');
check($r->status === 403, 'Sai token → 403');
$r = call($router, 'POST', '/jobs/run', [], null, ['x-jobs-token' => str_repeat('k', 40)], '10.5.6.6');
check($r->status === 200 && $r->body['ran'] === true, 'Đúng token → chạy tác vụ nền');
putenv('JOBS_TOKEN');

echo "[Tích hợp] Hỗ trợ: gọi hỗ trợ, nhờ gọi lại\n";
$r = call($router, 'GET', '/support/info', [], null, [], '10.6.0.1');
check($r->status === 200 && $r->body['phone'] === null && count($r->body['groups']) >= 2, 'Chưa cấu hình: chưa có số hỗ trợ; có danh sách tổ công khai');
call($router, 'PUT', '/admin/support/phone', ['phone' => '1022'], $adminCookie, [], '10.6.0.2');
check(call($router, 'GET', '/support/info', [], null, [], '10.6.0.3')->body['phone'] === '1022', 'Quản trị đặt số hỗ trợ chung');
$r = call($router, 'POST', '/admin/support/shifts', ['volunteerId' => $volId, 'phone' => '0905 111 222', 'startsAt' => gmdate('Y-m-d\TH:i:s\Z', time() - 60), 'endsAt' => gmdate('Y-m-d\TH:i:s\Z', time() + 7200)], $adminCookie, [], '10.6.0.4');
$info = call($router, 'GET', '/support/info', [], null, [], '10.6.0.5')->body;
check($r->status === 201 && $info['phone'] === '0905111222' && $info['onShift'] === true, 'Đang có ca trực: nút "Gọi hỗ trợ" gọi số của ca');
$req = ['fullName' => 'Bà Bảy Thọ Quang', 'phone' => '0905 333 444', 'groupId' => $groupA, 'lessonNo' => 1, 'topic' => 'Không vào được Wifi', 'clientId' => 'cb-0001-abcdef'];
$r = call($router, 'POST', '/support/requests', $req, null, [], '10.6.1.1');
check($r->status === 400, 'Nhờ gọi lại phải đồng ý cho dùng số điện thoại');
$r = call($router, 'POST', '/support/requests', $req + ['consent' => true], null, [], '10.6.1.2');
$cbId = $r->body['request']['id'] ?? 0;
check($r->status === 201 && !isset($r->body['request']['phone']), 'Khách nhờ gọi lại: tạo yêu cầu, không trả lại số điện thoại');
$r = call($router, 'POST', '/support/requests', $req + ['consent' => true], null, [], '10.6.1.3');
check($r->status === 200 && $r->body['request']['id'] === $cbId, 'Gửi lại cùng clientId không tạo trùng');
$other = call($router, 'POST', '/support/requests', ['groupId' => $groupB, 'clientId' => 'cb-0002-abcdef', 'consent' => true] + $req, null, [], '10.6.1.4')->body['request']['id'];
$noGroup = call($router, 'POST', '/support/requests', ['groupId' => null, 'clientId' => 'cb-0003-abcdef', 'consent' => true] + $req, $guestCookie, [], '10.6.1.5')->body['request']['id'];
$r = call($router, 'GET', '/volunteer/support-requests', [], $volCookie, [], '10.6.2.1');
$ids = array_column($r->body['requests'], 'id');
check(in_array($cbId, $ids, true) && in_array($noGroup, $ids, true) && !in_array($other, $ids, true), 'Hàng đợi TNV: tổ mình và yêu cầu chưa rõ tổ, không thấy tổ khác');
check($r->body['requests'][0]['phone'] === '0905333444', 'TNV thấy số điện thoại để gọi lại');
$r = call($router, 'PUT', "/volunteer/support-requests/{$cbId}", ['status' => 'contacted', 'note' => 'Đã hướng dẫn qua điện thoại'], $volCookie, [], '10.6.2.2');
check($r->status === 200 && $r->body['request']['firstContactAt'] !== null && $r->body['request']['assignedTo'] === $volId, 'Ghi nhận đã liên hệ: lưu thời điểm liên hệ đầu tiên');
$r = call($router, 'PUT', "/volunteer/support-requests/{$cbId}", ['status' => 'resolved'], $volCookie, [], '10.6.2.3');
check($r->body['request']['resolvedAt'] !== null, 'Đã giải quyết: lưu thời điểm giải quyết');
$r = call($router, 'PUT', "/volunteer/support-requests/{$other}", ['status' => 'contacted'], $volCookie, [], '10.6.2.4');
check($r->status === 404, 'TNV không xử lý yêu cầu của tổ khác');
$r = call($router, 'GET', '/volunteer/support-requests', [], $guestCookie, [], '10.6.2.5');
check($r->status === 403, 'Học viên không xem được hàng đợi');
$r = call($router, 'GET', '/me/data', [], $guestCookie, [], '10.6.2.6');
check(count($r->body['data']['supportRequests']) === 1, 'Dữ liệu của tôi có cả yêu cầu hỗ trợ đã gửi');

echo "[Tích hợp] Lớp học tại tổ dân phố và phiếu giấy\n";
$start = gmdate('Y-m-d\TH:i:s\Z', time() + 86400 * 3);
$r = call($router, 'POST', '/classes', ['groupId' => $groupB, 'title' => 'Buổi học tổ khác', 'place' => 'Nhà văn hóa', 'startsAt' => $start], $volCookie, [], '10.7.0.1');
check($r->status === 403, 'TNV không lên lịch lớp cho tổ khác');
$r = call($router, 'POST', '/classes', ['groupId' => $groupA, 'title' => 'An toàn khi dùng Wifi', 'place' => 'Nhà văn hóa tổ 1', 'startsAt' => $start, 'capacity' => 1, 'lessonNos' => [1]], $volCookie, [], '10.7.0.2');
$classId = $r->body['class']['id'] ?? 0;
check($r->status === 201 && $r->body['class']['lessonNos'] === [1] && $r->body['class']['groupName'] === 'Tổ 1 Thọ Quang', 'TNV lên lịch lớp cho tổ mình');
$r = call($router, 'POST', "/classes/{$classId}/registrations", ['fullName' => 'Ông Tám', 'phone' => '0905 777 888'], $volCookie, [], '10.7.0.3');
$regId = $r->body['registration']['id'] ?? 0;
check($r->status === 201 && $r->body['registration']['source'] === 'paper', 'Nhập lại phiếu đăng ký giấy');
$r = call($router, 'POST', "/classes/{$classId}/registrations", ['fullName' => 'Người thứ hai'], $volCookie, [], '10.7.0.4');
check($r->status === 409, 'Đủ chỗ thì không nhận thêm');
$r = call($router, 'PUT', "/class-registrations/{$regId}", ['attended' => true], $volCookie, [], '10.7.0.5');
check($r->status === 200 && $r->body['registration']['attended'] === true, 'Điểm danh có mặt');
$r = call($router, 'GET', '/classes', [], $volCookie, [], '10.7.0.6');
check($r->body['classes'][0]['registered'] === 1 && $r->body['classes'][0]['attended'] === 1, 'Danh sách lớp có số đăng ký và số có mặt');
$adminClass = call($router, 'POST', '/classes', ['groupId' => $groupB, 'title' => 'Buổi học tổ 2', 'place' => 'Hội trường tổ 2', 'startsAt' => $start], $adminCookie, [], '10.7.0.7')->body['class']['id'];
$r = call($router, 'GET', "/classes/{$adminClass}/registrations", [], $volCookie, [], '10.7.0.8');
check($r->status === 404, 'TNV không xem đăng ký của tổ khác');
