<?php

declare(strict_types=1);

namespace SonTra\Support;

use PDO;
use RuntimeException;

/**
 * Áp dụng migration theo phiên bản: api/database/migrations/NNNN_ten.sql, chạy theo thứ tự tăng dần.
 *
 * - Mỗi migration chỉ chạy một lần; lần chạy được ghi vào bảng schema_migrations kèm mã băm SHA-256.
 * - Migration đã chạy mà nội dung bị sửa → dừng và báo lỗi (không được sửa migration cũ, hãy thêm migration mới).
 * - DDL của MySQL không nằm trong giao dịch, nên mỗi migration phải an toàn khi chạy lại
 *   (IF NOT EXISTS, kiểm tra cột trước khi ALTER…). Migration chỉ được ghi nhận sau khi chạy xong.
 * - Dùng GET_LOCK để hai tiến trình (ví dụ cron và người quản trị) không chạy cùng lúc.
 *
 * Cơ sở dữ liệu đã cài trước khi có Migrator: 0001_baseline.sql là lược đồ cũ viết dạng IF NOT EXISTS,
 * nên chạy trên CSDL đang có dữ liệu chỉ bổ sung phần thiếu, không xóa hoặc đổi dữ liệu.
 */
final class Migrator
{
    private const LOCK_NAME = 'sontra_migrate';
    private const FILE_PATTERN = '/^(\d{4})_[a-z0-9_]+\.sql$/';

    private readonly string $directory;

    public function __construct(private readonly PDO $pdo, ?string $directory = null)
    {
        $this->directory = $directory ?? dirname(__DIR__, 2) . '/database/migrations';
    }

    /**
     * Chạy mọi migration chưa áp dụng.
     *
     * @return list<string> tên các migration vừa áp dụng (rỗng nếu CSDL đã mới nhất)
     */
    public function migrate(): array
    {
        $this->ensureTable();
        $this->acquireLock();
        try {
            $applied = $this->appliedChecksums();
            $done = [];
            foreach ($this->available() as $version => $file) {
                $checksum = hash_file('sha256', $file);
                if (isset($applied[$version])) {
                    if (!hash_equals($applied[$version]['checksum'], $checksum)) {
                        throw new RuntimeException(sprintf(
                            'Migration %s (%s) đã chạy nhưng nội dung đã bị sửa. Không sửa migration cũ; hãy tạo migration mới.',
                            $version,
                            basename($file),
                        ));
                    }
                    continue;
                }
                foreach (self::statements((string) file_get_contents($file)) as $statement) {
                    $this->pdo->exec($statement);
                }
                $this->pdo->prepare(
                    'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, UTC_TIMESTAMP())'
                )->execute([$version, basename($file), $checksum]);
                $done[] = basename($file);
            }
            return $done;
        } finally {
            $this->releaseLock();
        }
    }

    /**
     * Trạng thái từng migration để hiển thị cho người vận hành.
     *
     * @return list<array{version: string, name: string, applied: bool, applied_at: ?string, modified: bool}>
     */
    public function status(): array
    {
        $this->ensureTable();
        $applied = $this->appliedChecksums();
        $rows = [];
        foreach ($this->available() as $version => $file) {
            $row = $applied[$version] ?? null;
            $rows[] = [
                'version' => $version,
                'name' => basename($file),
                'applied' => $row !== null,
                'applied_at' => $row['applied_at'] ?? null,
                'modified' => $row !== null && !hash_equals($row['checksum'], (string) hash_file('sha256', $file)),
            ];
        }
        return $rows;
    }

    /**
     * Tách tệp SQL thành từng lệnh: bỏ dòng chú thích "--", tách theo dấu ";" ở cuối dòng.
     * (Cùng quy ước với Schema::apply trước đây; migration không dùng DELIMITER hay thủ tục lưu trữ.)
     *
     * @return list<string>
     */
    public static function statements(string $sql): array
    {
        $out = [];
        foreach (preg_split('/;\s*\n/', $sql . "\n") ?: [] as $statement) {
            $statement = trim(preg_replace('/^\s*--.*$/m', '', $statement) ?? '');
            $statement = rtrim($statement, "; \t\n\r");
            if ($statement !== '') {
                $out[] = $statement;
            }
        }
        return $out;
    }

    /** @return array<string, string> phiên bản → đường dẫn tệp, đã sắp xếp tăng dần */
    private function available(): array
    {
        if (!is_dir($this->directory)) {
            throw new RuntimeException("Không tìm thấy thư mục migration: {$this->directory}");
        }
        $files = [];
        foreach (scandir($this->directory) ?: [] as $name) {
            if (!preg_match(self::FILE_PATTERN, $name, $m)) {
                continue;
            }
            if (isset($files[$m[1]])) {
                throw new RuntimeException("Hai migration trùng số phiên bản {$m[1]}: {$name} và " . basename($files[$m[1]]));
            }
            $files[$m[1]] = $this->directory . '/' . $name;
        }
        ksort($files, SORT_STRING);
        return $files;
    }

    /** @return array<string, array{checksum: string, applied_at: string}> */
    private function appliedChecksums(): array
    {
        $rows = $this->pdo->query('SELECT version, checksum, applied_at FROM schema_migrations')->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $row) {
            $out[(string) $row['version']] = ['checksum' => (string) $row['checksum'], 'applied_at' => (string) $row['applied_at']];
        }
        return $out;
    }

    private function ensureTable(): void
    {
        $this->pdo->exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations (
               version    VARCHAR(16)  NOT NULL,
               name       VARCHAR(190) NOT NULL,
               checksum   CHAR(64)     NOT NULL,
               applied_at DATETIME     NOT NULL,
               PRIMARY KEY (version)
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
        );
    }

    private function acquireLock(): void
    {
        $stmt = $this->pdo->prepare('SELECT GET_LOCK(?, 30)');
        $stmt->execute([self::LOCK_NAME]);
        if ((int) $stmt->fetchColumn() !== 1) {
            throw new RuntimeException('Một tiến trình khác đang chạy migration. Hãy thử lại sau ít phút.');
        }
    }

    private function releaseLock(): void
    {
        $this->pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([self::LOCK_NAME]);
    }
}
