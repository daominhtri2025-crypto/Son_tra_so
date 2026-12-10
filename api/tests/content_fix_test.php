<?php

declare(strict_types=1);

/**
 * Kiểm thử migration 0013 (sửa nội dung theo phản hồi 09/12/2026) trên dữ liệu giống host:
 * bài còn nguyên bản gốc được sửa, bài Quản trị đã sửa tay được giữ, ảnh đã tải lên không mất, chạy lại không nhân đôi.
 * Được run.php nạp cuối cùng; dữ liệu gốc lấy từ fixtures/noi_dung_truoc_0013.json.
 */

use SonTra\Support\Migrator;

echo "[Tích hợp] Migration 0013: sửa nội dung bài theo phản hồi, giữ ảnh và bài đã sửa tay\n";

$pdo = SonTra\Support\Database::connection();
$fixture = json_decode((string) file_get_contents(__DIR__ . '/fixtures/noi_dung_truoc_0013.json'), true, 512, JSON_THROW_ON_ERROR);
$sql = (string) file_get_contents(__DIR__ . '/../database/migrations/0013_sua_noi_dung_theo_phan_hoi.sql');
$run0013 = static function () use ($pdo, $sql): void {
    foreach (Migrator::statements($sql) as $statement) {
        $pdo->exec($statement);
    }
};
$enc = static fn(array $quiz): string => json_encode($quiz, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

// Dựng lại trạng thái host trước khi sửa.
$nos = [0, 1, 3, 7, 16, 20];
$in = implode(',', $nos);
$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
$pdo->exec("DELETE FROM lesson_steps WHERE lesson_no IN ({$in})");
$pdo->exec("DELETE FROM lesson_variants WHERE lesson_no IN ({$in})");
$pdo->exec("DELETE FROM lessons WHERE lesson_no IN ({$in})");
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
$insLesson = $pdo->prepare(
    "INSERT INTO lessons (lesson_no, title, group_no, area_code, body, quiz_json, next_step, hidden, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'published', UTC_TIMESTAMP(), UTC_TIMESTAMP())"
);
$insStep = $pdo->prepare(
    'INSERT INTO lesson_steps (lesson_no, level, step_no, text, image_url, image_alt, photo_brief, hide_stock_photo) VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
);
$areas = [0 => 'M0', 1 => 'M0', 3 => 'M3', 7 => 'M5'];
foreach ($fixture['lessons'] as $l) {
    $body = $l['lesson'] === 3 ? $l['body'] . "\n\n4. Bước Quản trị tự thêm." : $l['body']; // bài #3: Quản trị đã sửa tay
    $insLesson->execute([$l['lesson'], $l['title'], $l['group_no'], $areas[$l['lesson']], $body, $enc($l['quiz']), $l['next_step']]);
}
// Bài #0 trên host: Quản trị đã tách phần chữ thành bước (bản đầy đủ) và tải ảnh cho bước 1, 2.
$pdo->exec("INSERT INTO lesson_variants (lesson_no, level, goal) VALUES (0, 'full', 'Giúp người lớn tuổi cầm và sử dụng điện thoại thông minh thoải mái, chữ to rõ ràng.')");
preg_match_all('/^\d\. (.+)$/m', $fixture['lessons'][0]['body'], $m);
foreach ($m[1] as $i => $text) {
    $img = $i < 2 ? "/uploads/media/buoc-" . ($i + 1) . '.gif' : null;
    $insStep->execute([0, 'full', $i + 1, $text, $img, $img ? 'Ảnh thao tác' : null, null]);
}
foreach ($fixture['phase1'] as $l) {
    $insLesson->execute([$l['lesson'], $l['title'], $l['group_no'], $l['area_code'], $l['body'], $enc($l['quiz']), $l['next_step']]);
    foreach ($l['variants'] as $level => $v) {
        $pdo->prepare('INSERT INTO lesson_variants (lesson_no, level, goal, prepare_text, safety_note, practice) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$l['lesson'], $level, $v['goal'], $v['prepare'], $v['safety_note'], $v['practice']]);
        foreach ($v['steps'] as $i => $s) {
            $insStep->execute([$l['lesson'], $level, $i + 1, $s['text'], null, null, $s['photo_brief']]);
        }
    }
}

// Bài #7 đã có bản chụp đang đăng (nội dung cũ), trạng thái Đã đăng; bài #1 có bản chụp cũ nhưng đang sửa chờ thẩm định.
$snapshots = $container->get(SonTra\Services\LessonSnapshots::class);
$contentRepo = $container->get(SonTra\Repositories\LessonContentRepository::class);
$lessonRepo = $container->get(SonTra\Repositories\LessonRepository::class);
foreach ([7, 1] as $no) {
    $contentRepo->setPublished($no, $snapshots->save($lessonRepo->find($no), 'review', 'test'), null);
}
$pdo->exec("UPDATE lessons SET status = 'draft' WHERE lesson_no = 1");

$run0013();

$lesson = static function (int $no) use ($pdo): array {
    $row = $pdo->query("SELECT body, quiz_json, next_step FROM lessons WHERE lesson_no = {$no}")->fetch();
    $row['quiz'] = json_decode($row['quiz_json'], true);
    return $row;
};
$steps = static fn(int $no, string $level): array => $pdo
    ->query("SELECT step_no, text, image_url FROM lesson_steps WHERE lesson_no = {$no} AND level = '{$level}' ORDER BY step_no")->fetchAll();

$full0 = $steps(0, 'full');
$easy0 = $steps(0, 'easy');
check(count($full0) === 4 && !str_contains(implode(' ', array_column($full0, 'text')), '->')
    && str_contains($full0[0]['text'], 'Cỡ chữ và độ phóng to'), 'Bài #0: bước bản đầy đủ đã viết lại, bỏ ký hiệu "->"');
check($full0[0]['image_url'] === '/uploads/media/buoc-1.gif' && $full0[1]['image_url'] === '/uploads/media/buoc-2.gif', 'Bài #0: ảnh đã tải lên được giữ nguyên');
check(count($easy0) === 4 && $easy0[0]['image_url'] === '/uploads/media/buoc-1.gif' && $easy0[2]['image_url'] === null,
    'Bài #0: thêm Bản dễ 4 bước, mượn ảnh của bước tương ứng ở bản đầy đủ');
$q0 = $lesson(0)['quiz'];
check(str_contains($q0['options'][$q0['correctChoice']], 'Cỡ chữ và độ phóng to') && $q0['correctChoice'] !== 0,
    'Lỗi 3: đáp án bài #0 dùng đúng tên mục "Cỡ chữ và độ phóng to", không còn nằm ở câu đầu');

$l1 = $lesson(1);
check(count($steps(1, 'easy')) === 2 && count($steps(1, 'full')) === 2, 'Bài #1: có Bản dễ và Bản đầy đủ');
check(!str_contains($l1['quiz_json'], 'An Hải Bắc') && str_contains($l1['quiz_json'], 'Mân Thái')
    && !str_contains($l1['quiz_json'], 'Đèn pin'), 'Lỗi 4: câu hỏi bài #1 đổi sang chợ Mân Thái, bỏ đáp án "Đèn pin"');

$l3 = $lesson(3);
check(str_contains($l3['body'], 'Bước Quản trị tự thêm') && str_contains($l3['body'], '2-3 ngày'),
    'Bài Quản trị đã sửa tay (#3) không bị ghi đè phần chữ');

$l7 = $lesson(7);
check(!str_contains($l7['body'], 'KHÔNG BAO GIỜ') && !str_contains($l7['body'], 'NGUYÊN TẮC VÀNG')
    && str_contains($l7['body'], 'không điều tra và không yêu cầu chuyển tiền qua điện thoại'), 'Lỗi 9: bài #7 bỏ chữ HOA tuyệt đối, ghi đúng ý');

$full16 = $steps(16, 'full');
check(!str_contains($full16[0]['text'], 'Giải thích') && !str_contains($lesson(16)['body'], 'Giải thích:'), 'Lỗi 12: bài #16 bỏ "Giải thích:"');
$goal20 = $pdo->query("SELECT goal FROM lesson_variants WHERE lesson_no = 20 AND level = 'easy'")->fetchColumn();
check(str_contains((string) $goal20, 'trí tuệ nhân tạo') && str_contains($steps(20, 'full')[0]['text'], 'trí tuệ nhân tạo'), 'Lỗi 13: bài #20 nói rõ trí tuệ nhân tạo (AI)');

$before = (int) $pdo->query('SELECT COUNT(*) FROM lesson_steps')->fetchColumn();
$snapshot = $pdo->query("SELECT GROUP_CONCAT(CONCAT(lesson_no, level, step_no, text) ORDER BY id) FROM lesson_steps WHERE lesson_no IN ({$in})")->fetchColumn();
$run0013();
check((int) $pdo->query('SELECT COUNT(*) FROM lesson_steps')->fetchColumn() === $before
    && $pdo->query("SELECT GROUP_CONCAT(CONCAT(lesson_no, level, step_no, text) ORDER BY id) FROM lesson_steps WHERE lesson_no IN ({$in})")->fetchColumn() === $snapshot,
    'Chạy lại migration 0013: không nhân đôi bước, không đổi gì thêm');

echo "[Tích hợp] Migration 0014–0015: tên mục bài #0, đưa bản đã sửa tới người học\n";
$run0014 = static function () use ($pdo): void {
    foreach (Migrator::statements((string) file_get_contents(__DIR__ . '/../database/migrations/0014_bai_0_ten_muc_co_chu.sql')) as $statement) {
        $pdo->exec($statement);
    }
};
$run0015 = static function () use ($pdo): void {
    (require __DIR__ . '/../database/migrations/0015_dang_lai_ban_da_sua.php')($pdo);
};
$run0014();
$q0 = $lesson(0)['quiz'];
check($q0['options'][$q0['correctChoice']] === 'Mục Màn hình, Chọn Cỡ chữ và độ phóng to'
    && str_contains($steps(0, 'full')[0]['text'], 'chọn Màn hình, chọn Cỡ chữ và độ phóng to')
    && $steps(0, 'full')[0]['image_url'] === '/uploads/media/buoc-1.gif', 'Bài #0: đáp án và bước 1 ghi "Màn hình, Chọn/chọn Cỡ chữ và độ phóng to", ảnh giữ nguyên');

$public7 = static fn() => json_decode((string) $snapshots->publicLesson(7)['quiz_json'], true);
check(str_contains(json_encode($public7(), JSON_UNESCAPED_UNICODE), 'Đọc mã OTP để họ kiểm tra') === false, 'Trước 0015: người học bài #7 còn thấy câu hỏi cũ (bản chụp)');
$versions = static fn(): int => (int) $pdo->query('SELECT COUNT(*) FROM lesson_versions')->fetchColumn();
$run0015();
$v7 = $public7();
check($v7 === $lesson(7)['quiz'] && $v7['correctChoice'] !== 0, 'Sau 0015: bài #7 Đã đăng được đăng lại, người học thấy câu hỏi mới');
$checked = call($router, 'POST', '/lessons/7/check', ['choice' => $v7['correctChoice']], null, [], '10.13.0.1');
check($checked->status === 200 && $checked->body['correct'] === true, 'Chấm theo đúng vị trí đáp án mới');
check(str_contains((string) $snapshots->publicLesson(1)['quiz_json'], 'An Hải Bắc'), 'Bài #1 đang sửa chờ thẩm định: giữ bản đang đăng, không tự đăng');
$before15 = $versions();
$run0015();
check($versions() === $before15, 'Chạy lại 0015: không tạo phiên bản mới');

echo "[Tích hợp] Cán bộ xem trang Bài học: nộp câu trả lời\n";
$staffCheck = call($router, 'POST', '/lessons/7/check', ['choice' => 0], null, [], '10.13.0.2');
check($staffCheck->status === 200 && is_bool($staffCheck->body['correct']) && isset($staffCheck->body['correctChoice']),
    'POST /lessons/{no}/check (giao diện dùng cho cán bộ và khách) luôn chấm được, không cần tiến độ học viên');

// Seed mới: không còn nội dung bị phản hồi, vị trí đáp án đúng cân bằng.
$old = json_decode((string) file_get_contents(__DIR__ . '/../database/seed/lessons.json'), true)['lessons'];
$new = json_decode((string) file_get_contents(__DIR__ . '/../database/seed/lessons_phase1.json'), true);
$text = json_encode([$old, $new], JSON_UNESCAPED_UNICODE);
$bad = array_filter(['->', 'KHÔNG BAO GIỜ', 'An Hải Bắc', 'Phước Mỹ', 'PD...', '2-3 ngày', 'ngày 15', 'bookmark', 'Giải thích:', 'update', 'rồi Cỡ chữ', 'rồi chọn Cỡ chữ'], static fn(string $s): bool => str_contains($text, $s));
check($bad === [], 'Seed không còn: ' . ($bad === [] ? 'các cụm bị phản hồi' : implode(', ', $bad)));
$positions = array_count_values(array_map(static fn(array $l): int => $l['quiz']['correctChoice'], array_merge($old, $new['lessons'])));
check(count($positions) === 4 && max($positions) <= 10, 'Đáp án đúng rải đều 4 vị trí (' . json_encode($positions) . ')');
check(count($new['existingVariants']) === 9, 'Seed có Bản dễ / Bản đầy đủ cho 9 bài cũ');
