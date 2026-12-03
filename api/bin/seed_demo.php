<?php

declare(strict_types=1);

/**
 * DỮ LIỆU THỬ cho máy local (kiểm tra thủ công): nạp bài Đợt 1 ở trạng thái nháp, tình nguyện viên, 4 người thẩm định (Ban chỉ đạo phường, Công an, Ngân hàng,
 * Trạm y tế), 3 tổ thí điểm, 15 học viên có phiếu trước–sau để bảng chỉ số có số liệu.
 *
 * AN TOÀN: chỉ chạy khi APP_URL là localhost hoặc 127.0.0.1 và có cờ --yes. Mật khẩu và PIN được sinh ngẫu nhiên, in ra MỘT lần,
 * không ghi trong mã. Cần có sẵn Quản trị viên (php api/bin/create_admin.php). Dùng: php api/bin/seed_demo.php --yes
 */

require __DIR__ . '/../bootstrap.php';

use SonTra\Http\Container;
use SonTra\Repositories\UserRepository;
use SonTra\Services\AccountService;
use SonTra\Services\CardLoginService;
use SonTra\Services\CommunityService;
use SonTra\Services\ContentSeeder;
use SonTra\Services\ObservationService;
use SonTra\Services\PilotReportService;
use SonTra\Support\Database;
use SonTra\Support\Env;

if (PHP_SAPI !== 'cli') {
    exit("Chỉ chạy từ dòng lệnh.\n");
}

$host = parse_url(Env::get('APP_URL'), PHP_URL_HOST);
if (!in_array($host, ['localhost', '127.0.0.1'], true)) {
    fwrite(STDERR, "Từ chối: APP_URL phải là localhost hoặc 127.0.0.1 (hiện: '" . Env::get('APP_URL') . "'). Dữ liệu thử không được nạp lên máy chủ thật.\n");
    exit(1);
}
if (!in_array('--yes', $argv, true)) {
    fwrite(STDERR, "Lệnh này tạo tài khoản thử trong CSDL '" . Env::get('DB_NAME') . "'. Chạy lại với --yes để xác nhận.\n");
    exit(1);
}

$c = new Container();
$pdo = Database::connection();

// Bài Đợt 1: nạp nếu chưa có, luôn ở trạng thái NHÁP; không đổi trạng thái của bài đã có.
if ((int) $pdo->query('SELECT COUNT(*) FROM lessons')->fetchColumn() === 0) {
    fwrite(STDERR, "Chưa có 9 bài gốc. Chạy trước: php api/bin/seed.php\n");
    exit(1);
}
$c->get(ContentSeeder::class)->seed(__DIR__ . '/../database/seed/lessons_phase1.json');
$live = (int) $pdo->query("SELECT COUNT(*) FROM lessons WHERE deleted_at IS NULL AND hidden = 0 AND status IN ('published', 'needs_update')")->fetchColumn();
$draft = (int) $pdo->query("SELECT COUNT(*) FROM lessons WHERE deleted_at IS NULL AND status IN ('draft', 'tested', 'in_review', 'approved')")->fetchColumn();
echo "BÀI HỌC: {$live} bài đang hiện cho người học, {$draft} bài nháp / chờ thẩm định.\n\n";
$users = $c->get(UserRepository::class);
$admin = $pdo->query("SELECT * FROM accounts WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1")->fetch();
if ($admin === false) {
    fwrite(STDERR, "Chưa có Quản trị viên. Chạy trước: php api/bin/create_admin.php email@vi-du.vn \"Họ và tên\"\n");
    exit(1);
}
if ($users->findByEmail('tnv.thu@sontra.local') !== null) {
    echo "Đã có dữ liệu thử (tnv.thu@sontra.local). Không tạo lại. Muốn làm lại: tạo CSDL mới.\n";
    exit(0);
}

$password = static fn(): string => 'Thu-' . bin2hex(random_bytes(6)) . '-Aa1';
$accounts = $c->get(AccountService::class);
$accountsOut = [];

$volPassword = $password();
$vol = $accounts->createVolunteer($admin, ['email' => 'tnv.thu@sontra.local', 'fullName' => 'Tình nguyện viên Thử', 'initialPassword' => $volPassword]);
$users->update($vol['id'], ['must_change' => 0]);
$accountsOut[] = ['Tình nguyện viên (tổ thí điểm 1)', 'tnv.thu@sontra.local', $volPassword];

foreach (['ward' => 'Ban chỉ đạo phường', 'police' => 'Công an phường', 'bank' => 'Ngân hàng', 'health' => 'Trạm y tế phường'] as $org => $label) {
    $pw = $password();
    $email = "tham-dinh-{$org}@sontra.local";
    $r = $accounts->createReviewer($admin, ['email' => $email, 'fullName' => "Người thẩm định {$label}", 'initialPassword' => $pw, 'org' => $org]);
    $users->update($r['id'], ['must_change' => 0]);
    $accountsOut[] = ["Người thẩm định: {$label}", $email, $pw];
}

$community = $c->get(CommunityService::class);
$pilot = $c->get(PilotReportService::class);
$groups = [];
foreach (['Tổ thí điểm 1' => 6, 'Tổ thí điểm 2' => 2, 'Tổ thí điểm 3' => 7] as $name => $count) {
    $g = $community->createGroup($admin, $name);
    $pilot->setPilot($admin, $g['id'], true);
    $groups[$name] = ['id' => $g['id'], 'count' => $count];
}
$community->assignVolunteers($admin, $groups['Tổ thí điểm 1']['id'], [$vol['id']]);

$cards = $c->get(CardLoginService::class);
$observations = $c->get(ObservationService::class);
$learnersOut = [];
$phone = 0;
$seq = 0;
foreach ($groups as $name => $g) {
    for ($i = 0; $i < $g['count']; $i++) {
        $phone++;
        $input = ['fullName' => "Học viên thử {$name[-1]}-" . ($i + 1), 'phone' => sprintf('0905 000 %03d', $phone), 'groupId' => $g['id'], 'consent' => true];
        if ($name === 'Tổ thí điểm 1' && $i < 4) {
            $input += ['persona' => 'elder', 'birthYearBand' => '1950-1959'];
        }
        if ($name === 'Tổ thí điểm 3' && $i < 3) {
            $input += ['persona' => 'worker', 'priority' => true];
        }
        $made = $cards->createLearner($admin, $input);
        foreach ([['pre', 0, 2], ['post', ($name === 'Tổ thí điểm 1' && $i === 0) ? 0 : 1, ($name === 'Tổ thí điểm 1' && $i < 2) ? 2 : 4]] as [$phase, $m5, $conf]) {
            $seq++;
            $observations->record($admin, [
                'learner' => $made['learner']['id'], 'phase' => $phase, 'clientId' => sprintf('demo-%04d-seed', $seq),
                'levels' => ['M0' => $phase === 'pre' ? 1 : 2, 'M5' => $m5], 'confidence' => ['phone_basic' => $conf, 'scan_qr' => $conf],
            ]);
        }
        if (count($learnersOut) < 3) {
            $learnersOut[] = [$input['fullName'], $input['phone'], $made['pin'], Env::get('APP_URL') . '/dang-nhap#t=' . $made['cardToken']];
        }
    }
}

echo "ĐÃ NẠP DỮ LIỆU THỬ. Ghi lại ngay (mật khẩu và PIN chỉ hiện một lần):\n\n";
echo "TÀI KHOẢN (đăng nhập ở nút Đăng nhập, chọn đúng vai trò):\n";
foreach ($accountsOut as [$role, $email, $pw]) {
    printf("  %-40s %-32s %s\n", $role, $email, $pw);
}
echo "\nHỌC VIÊN THỬ (đăng nhập ở " . Env::get('APP_URL') . "/dang-nhap bằng số điện thoại + PIN, hoặc mở liên kết thẻ):\n";
foreach ($learnersOut as [$name, $phoneNo, $pin, $link]) {
    printf("  %-24s %-14s PIN %s\n    %s\n", $name, $phoneNo, $pin, $link);
}
echo "\n3 tổ thí điểm (6, 2 và 7 người) đã có phiếu trước–sau: vào Quản trị → Chỉ số Giai đoạn 1 để xem 3 chỉ số.\n";
