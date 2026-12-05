<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Support\Database;

/**
 * Đối chiếu đường dẫn media trong CSDL với tệp thật trong thư mục media của máy chủ.
 *
 * CSDL chỉ giữ ĐƯỜNG DẪN (/uploads/media/<tên>), tệp nằm trên đĩa. Hai thứ tách rời nên có thể lệch nhau:
 * tải ảnh trên máy cá nhân (XAMPP) trong khi CSDL là CSDL của host, chuyển CSDL giữa hai máy mà không chép
 * uploads/media, hoặc xóa public_html khi deploy. Khi lệch, trình duyệt nhận 404 và hiện khung ảnh hỏng.
 *
 *  - Trang học (người học, khách): bỏ đường dẫn tới tệp không còn, để không hiện khung ảnh hỏng.
 *  - Trang quản trị: giữ đường dẫn, gắn cờ image_missing/audio_missing để biên tập viên biết mà tải lại.
 *  - GET /api/health: liệt kê tệp thiếu để kiểm tra sau deploy hoặc sau khi khôi phục.
 */
final class MediaIntegrity
{
    /** Số tệp thiếu tối đa liệt kê trong /api/health. */
    private const LIST_LIMIT = 100;

    /**
     * @param array<string, array<string, mixed>> $variants
     * @return array<string, array<string, mixed>>
     */
    public static function variants(array $variants, bool $forAdmin): array
    {
        foreach ($variants as $level => $variant) {
            foreach ($variant['steps'] ?? [] as $i => $step) {
                foreach (['image' => 'image_url', 'audio' => 'audio_url'] as $kind => $key) {
                    $url = $step[$key] ?? null;
                    if (!is_string($url) || $url === '' || !MediaService::isMissing($url)) {
                        continue;
                    }
                    if ($forAdmin) {
                        $variants[$level]['steps'][$i][$kind . '_missing'] = true;
                    } else {
                        $variants[$level]['steps'][$i][$key] = null;
                    }
                }
            }
        }
        return $variants;
    }

    /** Đường dẫn âm thanh cả bài: null nếu tệp không còn (chỉ dùng cho trang học). */
    public static function publicUrl(mixed $url): mixed
    {
        return is_string($url) && $url !== '' && MediaService::isMissing($url) ? null : $url;
    }

    /**
     * Tệp media mà CSDL đang trỏ tới nhưng không có trên đĩa.
     *
     * @return array{directory_writable: bool, missing_count: int, missing: list<array{file: string, where: string}>}
     */
    public static function report(): array
    {
        $missing = [];
        $add = static function (mixed $url, string $where) use (&$missing): void {
            if (is_string($url) && $url !== '' && MediaService::isMissing($url)) {
                $missing[basename($url) . '|' . $where] = ['file' => basename($url), 'where' => $where];
            }
        };
        $pdo = Database::connection();
        $query = static function (string $sql) use ($pdo): array {
            try {
                return $pdo->query($sql)->fetchAll();
            } catch (\PDOException) {
                return []; // bảng/cột chưa có (host chưa chạy migration): bỏ qua, /health đã báo migration thiếu
            }
        };

        foreach ($query('SELECT lesson_no, level, step_no, image_url, audio_url FROM lesson_steps') as $s) {
            $where = sprintf('Bài #%d, bản đang soạn (%s), bước %d', $s['lesson_no'], $s['level'], $s['step_no']);
            $add($s['image_url'], $where);
            $add($s['audio_url'], $where);
        }
        foreach ($query('SELECT lesson_no, audio_url FROM lessons') as $l) {
            $add($l['audio_url'], sprintf('Bài #%d, âm thanh cả bài', $l['lesson_no']));
        }
        $prefix = preg_quote(MediaService::publicPrefix() . '/', '#');
        foreach ($query('SELECT p.lesson_no, v.snapshot_json FROM lesson_published p JOIN lesson_versions v ON v.id = p.version_id') as $p) {
            // JSON có thể thoát dấu "/" thành "\/": giải mã rồi duyệt mọi chuỗi.
            $snapshot = json_decode((string) $p['snapshot_json'], true);
            array_walk_recursive($snapshot, static function ($value) use ($add, $prefix, $p): void {
                if (is_string($value) && preg_match('#^' . $prefix . '#', $value) === 1) {
                    $add($value, sprintf('Bài #%d, bản đang đăng (người học đang thấy)', $p['lesson_no']));
                }
            });
        }
        foreach ($query('SELECT id, image_url FROM hero_slides') as $h) {
            $add($h['image_url'], sprintf('Ảnh trang chủ #%d', $h['id']));
        }

        $list = array_values($missing);
        $dir = MediaService::directory();
        return [
            'directory_writable' => is_dir($dir) && is_writable($dir),
            'missing_count' => count($list),
            'missing' => array_slice($list, 0, self::LIST_LIMIT),
        ];
    }
}
