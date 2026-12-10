<?php

declare(strict_types=1);

namespace SonTra\Support;

use PDO;
use RuntimeException;

/**
 * Migration đánh số (ADR-4): áp dụng lần lượt database/migrations/NNNN_mo_ta.sql, mỗi tệp đúng một lần,
 * và ghi lại vào bảng schema_migrations (phiên bản, tên, mã băm nội dung, thời điểm).
 *
 * Quy ước:
 *  - Tệp đã áp dụng thì KHÔNG sửa; thay đổi mới viết thành tệp kế tiếp. Sửa tệp cũ bị phát hiện qua mã băm.
 *  - MySQL tự commit lệnh DDL nên không bọc giao dịch; một tệp lỗi giữa chừng sẽ không được ghi nhận,
 *    vì vậy mỗi lệnh trong tệp nên chạy lại được (IF NOT EXISTS…) để có thể sửa rồi chạy lại.
 *  - Khóa GET_LOCK bảo đảm hai tiến trình không cùng chạy migration.
 *  - Tệp NNNN_mo_ta.php dùng cho việc dữ liệu cần mã PHP (ví dụ đăng lại bản chụp bài học): tệp trả về
 *    `static function (PDO $pdo): void`, phải chạy lại được an toàn như tệp SQL.
 */
final class Migrator
{
    private const TABLE = 'schema_migrations';
    private const LOCK_NAME = 'sontra_migrate';
    private const FILE_PATTERN = '/^(\d{4})_[a-z0-9_]+\.(sql|php)$/';

    public function __construct(
        private readonly PDO $pdo,
        private readonly string $directory,
        private readonly int $lockTimeoutSeconds = 30,
    ) {
    }

    /** Migrator cho thư mục migration chuẩn của ứng dụng. */
    public static function forApp(PDO $pdo): self
    {
        return new self($pdo, dirname(__DIR__, 2) . '/database/migrations');
    }

    /**
     * Áp dụng mọi migration chưa chạy, theo thứ tự số phiên bản.
     *
     * @return list<string> tên các migration vừa áp dụng (rỗng nếu CSDL đã mới nhất)
     */
    public function migrate(): array
    {
        $this->acquireLock();
        try {
            $this->ensureTable();
            $done = [];
            foreach ($this->pending() as $migration) {
                if ($migration['kind'] === 'php') {
                    $run = require $this->directory . '/' . $migration['name'] . '.php';
                    if (!is_callable($run)) {
                        throw new RuntimeException("Migration {$migration['name']}.php phải trả về một hàm nhận PDO.");
                    }
                    $run($this->pdo);
                } else {
                    foreach (self::statements($migration['sql']) as $statement) {
                        $this->pdo->exec($statement);
                    }
                }
                $this->pdo->prepare('INSERT INTO ' . self::TABLE . ' (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)')
                    ->execute([$migration['version'], $migration['name'], $migration['checksum'], Clock::nowUtc()]);
                $done[] = $migration['name'];
            }
            return $done;
        } finally {
            $this->releaseLock();
        }
    }

    /**
     * Các migration chưa áp dụng. Báo lỗi nếu một tệp đã áp dụng bị sửa nội dung.
     *
     * @return list<array{version: string, name: string, checksum: string, sql: string}>
     */
    public function pending(): array
    {
        $this->ensureTable();
        $applied = $this->applied();
        $pending = [];
        foreach ($this->available() as $migration) {
            $recorded = $applied[$migration['version']] ?? null;
            if ($recorded === null) {
                $pending[] = $migration;
            } elseif (!hash_equals($recorded, $migration['checksum'])) {
                throw new RuntimeException(
                    "Migration {$migration['name']} đã áp dụng nhưng nội dung tệp bị sửa. "
                    . 'Hoàn nguyên tệp và viết thay đổi thành migration mới.'
                );
            }
        }
        return $pending;
    }

    /** @return array<string, string> phiên bản => mã băm, theo các bản ghi trong schema_migrations */
    public function applied(): array
    {
        $this->ensureTable();
        $rows = $this->pdo->query('SELECT version, checksum FROM ' . self::TABLE . ' ORDER BY version')
            ->fetchAll(PDO::FETCH_KEY_PAIR);
        return array_map('strval', $rows);
    }

    /**
     * Các tệp migration trong thư mục, sắp theo phiên bản. Bỏ qua tệp không đúng mẫu NNNN_mo_ta.sql|php.
     *
     * @return list<array{version: string, name: string, checksum: string, sql: string, kind: string}>
     */
    public function available(): array
    {
        $found = [];
        foreach (scandir($this->directory) ?: [] as $file) {
            if (preg_match(self::FILE_PATTERN, $file, $m) !== 1) {
                continue;
            }
            $version = $m[1];
            if (isset($found[$version])) {
                throw new RuntimeException("Trùng số phiên bản migration {$version}: {$found[$version]['name']} và {$file}.");
            }
            // Chuẩn hóa xuống dòng để mã băm không đổi giữa Windows (CRLF) và hosting Linux (LF).
            $sql = str_replace("\r\n", "\n", (string) file_get_contents($this->directory . '/' . $file));
            $found[$version] = [
                'version' => $version,
                'name' => substr($file, 0, -4),
                'checksum' => hash('sha256', $sql),
                'sql' => $sql,
                'kind' => $m[2],
            ];
        }
        ksort($found, SORT_STRING);
        return array_values($found);
    }

    /**
     * Tách tệp SQL thành từng lệnh: bỏ dòng chú thích "--", tách tại dấu ";" cuối dòng.
     *
     * @return list<string>
     */
    public static function statements(string $sql): array
    {
        $statements = [];
        foreach (preg_split('/;\s*\n/', str_replace("\r\n", "\n", $sql . "\n")) ?: [] as $chunk) {
            $statement = trim(preg_replace('/^\s*--.*$/m', '', $chunk) ?? '');
            $statement = rtrim($statement, "; \t\n");
            if ($statement !== '') {
                $statements[] = $statement;
            }
        }
        return $statements;
    }

    private function ensureTable(): void
    {
        $this->pdo->exec('CREATE TABLE IF NOT EXISTS ' . self::TABLE . ' (
            version    CHAR(4)      NOT NULL,
            name       VARCHAR(190) NOT NULL,
            checksum   CHAR(64)     NOT NULL,
            applied_at DATETIME     NOT NULL,
            PRIMARY KEY (version)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    }

    private function acquireLock(): void
    {
        $stmt = $this->pdo->prepare('SELECT GET_LOCK(?, ?)');
        $stmt->execute([self::LOCK_NAME, $this->lockTimeoutSeconds]);
        if ((int) $stmt->fetchColumn() !== 1) {
            throw new RuntimeException('Một tiến trình khác đang chạy migration. Đợi xong rồi chạy lại.');
        }
    }

    private function releaseLock(): void
    {
        $this->pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([self::LOCK_NAME]);
    }
}
