<?php

declare(strict_types=1);

/**
 * Trợ lý hỏi đáp: khớp ý theo bài đã đăng, ưu tiên cảnh báo lừa đảo, che thông tin nhạy cảm, số liệu ẩn danh.
 * Được run.php nạp sau cùng (dùng lại $adminCookie).
 */

use SonTra\Domain\SensitiveText;
use SonTra\Domain\VietnameseText;

/** @var \SonTra\Http\Router $router */
/** @var PDO $pdo */

$n = 0;
$ask = static function (string $question, array $extra = [], ?string $ip = null) use ($router, &$n): \SonTra\Http\Response {
    $n++;
    return call($router, 'POST', '/chat/ask', ['question' => $question] + $extra, null, [], $ip ?? "10.9.0.{$n}");
};
$numbers = static fn(\SonTra\Http\Response $r): array => array_column($r->body['answer']['lessons'], 'lesson');
$public = array_column(call($router, 'GET', '/lessons', [], null, [], '10.9.9.1')->body['lessons'], null, 'lesson');

echo "[Đơn vị] Trợ lý: bỏ dấu và che thông tin nhạy cảm\n";
check(VietnameseText::fold('Mật khẩu Wi-Fi, ĐIỆN thoại!') === 'mat khau wi fi dien thoai', 'Bỏ dấu, chữ thường, bỏ ký tự thừa');
check(VietnameseText::fold("Quye\u{0302}\u{0301}t") === 'quyet', 'Chữ gõ dấu rời cũng bỏ dấu được');
$red = SensitiveText::redact('Mã OTP 482913, thẻ 9704 0012 3456 7890, gọi 0905.123.456, mail a.b@x.vn, mật khẩu là abc@123');
check(!preg_match('/482913|9704|3456|0905|a\.b@|abc@123/', $red), 'Che OTP, số thẻ, số điện thoại, email, mật khẩu');
check(SensitiveText::redact('Tôi tên là Nguyễn Văn An, hỏi chút') === 'Tôi tên là [tên đã che], hỏi chút', 'Che tên khi người dân tự xưng');
check(SensitiveText::redact('Gọi 1022 hay (0236) 1022, bài 15') === 'Gọi 1022 hay (0236) 1022, bài 15', 'Giữ số tổng đài công khai và số ngắn');

echo "[Tích hợp] Trợ lý: trả lời theo bài đã đăng\n";
if (isset($public[5])) {
    $r = $ask('Cách quét mã QR an toàn');
    $a = $r->body['answer'];
    check($r->status === 200 && $a['kind'] === 'answer' && $numbers($r)[0] === 5, 'Hỏi QR: trả lời và gắn bài quét mã QR');
    check(count($a['steps']) >= 1 && count($a['steps']) <= 4, 'Các bước ngắn (tối đa 4) lấy từ bài đã đăng');
    check(!isset($a['quiz']) && !str_contains(json_encode($a), 'correctChoice'), 'Câu trả lời không lộ đáp án trắc nghiệm');
}
$r = $ask('cai chu to tren dien thoai');
check($r->body['answer']['intent'] === 'chu_to' && (!isset($public[0]) || $numbers($r)[0] === 0), 'Gõ không dấu vẫn hiểu: cài chữ to');
$allPublished = true;
foreach (['wifi', 'zalo', 'VNeID', 'dat lich kham benh', 'lừa đảo'] as $q) {
    $allPublished = $allPublished && array_diff($numbers($ask($q)), array_keys($public)) === [];
}
check($allPublished, 'Mọi bài được gắn đều là bài người dân xem được (không lộ bài nháp)');
$pdo->exec('UPDATE lessons SET hidden = 1 WHERE lesson_no IN (21, 22, 23)');
$r = $ask('cài VNeID');
check($r->body['answer']['intent'] === 'vneid' && $r->body['answer']['lessons'] === [] && $r->body['answer']['offerCallback'] === true,
    'Chủ đề chưa có bài đăng: nói rõ và mời nhờ gọi lại, không tự bịa hướng dẫn');

echo "[Tích hợp] Trợ lý: ưu tiên an toàn\n";
foreach (['Tôi bị lừa chuyển tiền', 'tôi lỡ đọc mã OTP cho người lạ', 'vừa chuyển hết tiền cho họ rồi', 'tài khoản zalo của tôi bị hack'] as $q) {
    $a = $ask($q)->body['answer'];
    check($a['kind'] === 'emergency' && str_starts_with($a['text'], 'CẢNH BÁO') && count($a['steps']) >= 3 && $a['offerCallback'], "Khẩn cấp: \"{$q}\"");
}
foreach (['Gặp cuộc gọi lừa đảo thì làm sao?', 'có người xưng công an gọi đe dọa', 'tin nhắn trúng thưởng gửi link lạ', 'quét mã QR có bị lừa đảo không'] as $q) {
    $a = $ask($q)->body['answer'];
    check($a['kind'] === 'warning' && str_starts_with($a['text'], 'CẨN THẬN'), "Cảnh báo đứng trước chủ đề: \"{$q}\"");
}

echo "[Tích hợp] Trợ lý: liên hệ, chào, chưa rõ\n";
$a = $ask('Liên hệ hỗ trợ 1022')->body['answer'];
check($a['kind'] === 'contact' && $a['offerCallback'] === true && array_key_exists('supportPhone', $a), 'Liên hệ 1022: đưa số và nút nhờ gọi lại');
check($ask('Xin chào')->body['answer']['kind'] === 'greeting', 'Lời chào');
$a = $ask('Trồng lan rừng ra hoa, số của tôi 0905 123 456')->body['answer'];
check($a['kind'] === 'fallback' && $a['offerCallback'] && $a['redacted'] && !str_contains($a['summary'], '0905'), 'Ngoài kho: chuyển người thật, tóm tắt đã che số');

echo "[Tích hợp] Trợ lý: số liệu ẩn danh\n";
$row = $pdo->query("SELECT * FROM chat_questions WHERE intent = 'chua_ro' ORDER BY id DESC LIMIT 1")->fetch();
check($row !== false && str_contains($row['question'], '[số đã che]') && !str_contains($row['question'], '123'), 'Chỉ lưu câu chưa trả lời được, đã che số');
check((int) $pdo->query('SELECT COUNT(*) FROM chat_questions WHERE matched = 1 AND question IS NOT NULL')->fetchColumn() === 0, 'Câu đã trả lời được (kể cả khẩn cấp) không lưu chữ');
$columns = array_column($pdo->query('SHOW COLUMNS FROM chat_questions')->fetchAll(), 'Field');
check(array_intersect($columns, ['account_id', 'ip', 'ip_address', 'session_id']) === [], 'Bảng không có cột tài khoản, IP, phiên');
check(call($router, 'GET', '/admin/chat/stats', [], null, [], '10.9.9.2')->status === 401, 'Khách không xem được thống kê');
$r = call($router, 'GET', '/admin/chat/stats', [], $adminCookie, [], '10.9.9.3');
check($r->status === 200 && $r->body['unanswered'] !== [] && array_sum(array_column($r->body['intents'], 'total')) >= 10, 'Quản trị xem số lượt theo chủ đề và câu chưa trả lời được');
$pdo->exec("INSERT INTO chat_questions (asked_at, intent, matched, question) VALUES ('2020-01-01 00:00:00', 'chua_ro', 0, 'câu rất cũ')");
(new \SonTra\Http\Container())->get(\SonTra\Services\JobsService::class)->run('test');
check((int) $pdo->query("SELECT COUNT(*) FROM chat_questions WHERE asked_at < '2021-01-01'")->fetchColumn() === 0, 'Tác vụ nền xóa số liệu quá 90 ngày');

echo "[Tích hợp] Trợ lý: giới hạn và lỗi\n";
check($ask('')->status === 400 && $ask(str_repeat('a', 301))->status === 400, 'Câu hỏi trống hoặc quá 300 ký tự bị từ chối');
$last = null;
for ($i = 0; $i < 61; $i++) {
    $last = $ask('wifi', [], '10.9.8.7');
}
check($last->status === 429, 'Quá 60 câu trong 10 phút từ một địa chỉ → 429');
$pdo->exec('RENAME TABLE chat_questions TO chat_questions_tam');
$r = $ask('wifi', [], '10.9.8.8');
$pdo->exec('RENAME TABLE chat_questions_tam TO chat_questions');
check($r->status === 200 && $r->body['answer']['kind'] === 'answer', 'Chưa chạy migration thì vẫn trả lời được (chỉ không ghi số liệu)');
