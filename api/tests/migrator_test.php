<?php

declare(strict_types=1);

/**
 * Kiểm thử Migrator (B11). Được run.php nạp ở đầu phần tích hợp, trên CSDL *_test (bị xóa sạch).
 * Kết thúc ở trạng thái: CSDL đủ bảng theo migration mới nhất, chưa có dữ liệu nghiệp vụ.
 */

use SonTra\Support\Env;
use SonTra\Support\Migrator;

/** Xóa mọi bảng để có CSDL trống như lúc mới tạo. */
function dropAllTables(PDO $pdo): void
{
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    foreach ($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $table) {
        $pdo->exec("DROP TABLE `{$table}`");
    }
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
}

/** Ảnh chụp cấu trúc mọi bảng nghiệp vụ (SHOW CREATE TABLE), bỏ bộ đếm AUTO_INCREMENT. */
function schemaSnapshot(PDO $pdo): array
{
    $snapshot = [];
    foreach ($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $table) {
        if ($table === 'schema_migrations') {
            continue;
        }
        $create = (string) $pdo->query("SHOW CREATE TABLE `{$table}`")->fetch(PDO::FETCH_NUM)[1];
        $snapshot[$table] = preg_replace('/ AUTO_INCREMENT=\d+/', '', $create);
    }
    ksort($snapshot);
    return $snapshot;
}

/** Chạy $work, trả về true nếu ném RuntimeException có thông điệp chứa $needle. */
function throwsWith(callable $work, string $needle): bool
{
    try {
        $work();
    } catch (RuntimeException $e) {
        return str_contains($e->getMessage(), $needle);
    }
    return false;
}

echo "[Đơn vị] Tách lệnh SQL của migration\n";
$parts = Migrator::statements("-- chú thích\r\nCREATE TABLE a (x INT);\r\n\r\n-- thêm\nALTER TABLE a ADD y INT;\nSELECT 1");
check($parts === ['CREATE TABLE a (x INT)', 'ALTER TABLE a ADD y INT', 'SELECT 1'], 'Bỏ chú thích, tách tại dấu ";" cuối dòng, chấp nhận CRLF');

echo "[Tích hợp] Migration đánh số\n";
$pdo = \SonTra\Support\Database::connection();
$migrator = Migrator::forApp($pdo);

// 1. CSDL mới hoàn toàn.
dropAllTables($pdo);
$done = $migrator->migrate();
$appMigrations = array_column($migrator->available(), 'name');
check($done === $appMigrations && $done[0] === '0001_baseline', 'CSDL mới: áp dụng mọi migration theo thứ tự, bắt đầu từ 0001_baseline');
$expectedTables = ['accounts', 'assessment_sessions', 'assessments', 'audit_log', 'bundle_lessons', 'bundles', 'chat_questions', 'class_registrations',
    'class_sessions', 'competency_areas', 'competency_levels', 'competency_results', 'confidence_ratings', 'hero_slides', 'learner_profiles',
    'learner_progress', 'lesson_published', 'lesson_steps', 'lesson_variants', 'lesson_versions', 'lessons', 'login_cards', 'news',
    'password_resets', 'portal_snapshots', 'rate_limits', 'residential_groups', 'review_requests', 'review_rules', 'review_tag_rules', 'sessions',
    'site_settings', 'support_requests', 'support_shifts', 'volunteer_groups'];
$fresh = schemaSnapshot($pdo);
check(array_keys($fresh) === $expectedTables, 'CSDL mới: đủ 35 bảng nghiệp vụ');
check($migrator->migrate() === [] && $migrator->pending() === [], 'Chạy lại: không còn migration nào, không lỗi');

// 2. CSDL có sẵn, cài bằng schema.sql/phpMyAdmin trước khi có migration (chưa có schema_migrations).
dropAllTables($pdo);
foreach (Migrator::statements((string) file_get_contents(__DIR__ . '/../database/migrations/0001_baseline.sql')) as $statement) {
    $pdo->exec($statement);
}
$pdo->exec("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('hero_mode', 'random', UTC_TIMESTAMP())");
$done = $migrator->migrate();
check($done === $appMigrations, 'CSDL có sẵn: ghi nhận baseline và chạy tiếp các migration mới');
check(schemaSnapshot($pdo) === $fresh, 'CSDL có sẵn và CSDL mới cho cùng cấu trúc');
check($pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'hero_mode'")->fetchColumn() === 'random',
    'CSDL có sẵn: dữ liệu cũ được giữ nguyên');

// 3. Thư mục migration tạm: thứ tự, phát hiện sửa tệp, trùng số, tệp lỗi.
$dir = sys_get_temp_dir() . '/sontra-migrations-' . bin2hex(random_bytes(4));
mkdir($dir);
foreach (glob(__DIR__ . '/../database/migrations/*.{sql,php}', GLOB_BRACE) ?: [] as $file) {
    copy($file, $dir . '/' . basename($file));
}
file_put_contents("{$dir}/9002_probe.sql", "-- bảng thử\nCREATE TABLE IF NOT EXISTS zz_migrator_probe (id INT NOT NULL);\n");
file_put_contents("{$dir}/README.md", 'không phải migration');
file_put_contents("{$dir}/2_sai_ten.sql", 'SELECT 1;');
$temp = new Migrator($pdo, $dir, 0);
check(array_column($temp->pending(), 'name') === ['9002_probe'], 'Chỉ 9002 còn chờ; bỏ qua tệp sai mẫu tên');
check($temp->migrate() === ['9002_probe'] && (int) $pdo->query("SELECT COUNT(*) FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'zz_migrator_probe'")->fetchColumn() === 1, 'Áp dụng 9002 và ghi nhận');

file_put_contents("{$dir}/9002_probe.sql", "-- bảng thử\r\nCREATE TABLE IF NOT EXISTS zz_migrator_probe (id INT NOT NULL);\r\n");
check($temp->pending() === [], 'Đổi xuống dòng LF sang CRLF không bị coi là sửa tệp');
file_put_contents("{$dir}/9002_probe.sql", "CREATE TABLE IF NOT EXISTS zz_migrator_probe (id BIGINT NOT NULL);\n");
check(throwsWith(fn() => $temp->migrate(), 'bị sửa'), 'Sửa nội dung migration đã áp dụng: bị chặn');
file_put_contents("{$dir}/9002_probe.sql", "-- bảng thử\nCREATE TABLE IF NOT EXISTS zz_migrator_probe (id INT NOT NULL);\n");

file_put_contents("{$dir}/9003_loi.sql", "CREATE TABLE zz_migrator_probe (id INT);\n");
check(throwsWith(fn() => $temp->migrate(), 'zz_migrator_probe') && !isset($temp->applied()['9003']),
    'Migration lỗi: báo lỗi, không ghi nhận để sửa rồi chạy lại');
unlink("{$dir}/9003_loi.sql");

file_put_contents("{$dir}/9002_trung_so.sql", 'SELECT 1;');
check(throwsWith(fn() => $temp->pending(), 'Trùng số phiên bản'), 'Hai tệp trùng số phiên bản: bị chặn');
unlink("{$dir}/9002_trung_so.sql");

// 4. Hai tiến trình cùng chạy: tiến trình sau bị từ chối.
$other = new PDO(sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', Env::get('DB_HOST', 'localhost'),
    Env::get('DB_PORT', '3306'), Env::get('DB_NAME')), Env::get('DB_USER'), Env::get('DB_PASS'));
$other->query("SELECT GET_LOCK('sontra_migrate', 0)")->fetchColumn();
check(throwsWith(fn() => $temp->migrate(), 'tiến trình khác'), 'Đang có tiến trình chạy migration: tiến trình thứ hai bị từ chối');
$other->query("SELECT RELEASE_LOCK('sontra_migrate')")->fetchColumn();
$other = null;

// Dọn dẹp: trả CSDL về đúng các migration của ứng dụng.
$pdo->exec('DROP TABLE IF EXISTS zz_migrator_probe');
$pdo->exec("DELETE FROM schema_migrations WHERE version >= '9000'");
array_map('unlink', glob("{$dir}/*") ?: []);
rmdir($dir);
check($migrator->pending() === [] && schemaSnapshot($pdo) === $fresh, 'Sau kiểm thử: CSDL khớp migration của ứng dụng');
