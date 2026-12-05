<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Support\Env;
use SonTra\Support\HttpException;
use SonTra\Support\Ids;

/**
 * Lưu tệp âm thanh, ảnh bài học và minh chứng trên ổ đĩa hosting (không lưu vào CSDL).
 * Video KHÔNG tải lên: dùng liên kết YouTube hoặc URL khác để tiết kiệm dung lượng hosting.
 * Quyết định dựa trên CHỮ KÝ tệp (magic bytes), không dựa trên đuôi hay Content-Type (đặc tả mục 8.3).
 * Giới hạn âm thanh: 10 MB (đặc tả mục 3.2).
 */
final class MediaService
{
    private const AUDIO_MAX = 10 * 1024 * 1024;
    private const IMAGE_MAX = 5 * 1024 * 1024;

    /** @return array{url: string, kind: string, filename: string} */
    public function store(string $kind, string $tmpPath, string $originalName): array
    {
        if ($kind === 'video') {
            throw new HttpException(400, 'Video không tải lên được trên hosting này. Vui lòng dán liên kết YouTube hoặc URL video.');
        }
        if (!in_array($kind, ['audio', 'image', 'evidence'], true)) {
            throw new HttpException(400, 'Loại đa phương tiện không hợp lệ.');
        }
        $size = is_file($tmpPath) ? (int) filesize($tmpPath) : 0;
        if ($size <= 0) {
            throw new HttpException(400, 'Tệp tải lên rỗng hoặc không đọc được.');
        }
        $max = $kind === 'audio' ? self::AUDIO_MAX : self::IMAGE_MAX;
        if ($size > $max) {
            throw new HttpException(413, $kind === 'audio' ? 'Tệp âm thanh vượt quá 10 MB.' : 'Tệp vượt quá 5 MB.');
        }

        $head = (string) file_get_contents($tmpPath, false, null, 0, 16);
        $ext = self::detectExtension($kind, $head);
        if ($ext === null) {
            throw new HttpException(400, match ($kind) {
                'image' => 'Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận JPG, PNG, WebP hoặc GIF.',
                'evidence' => 'Minh chứng phải là ảnh (JPG, PNG, WebP) hoặc tệp PDF.',
                default => 'Định dạng âm thanh không được hỗ trợ. Chỉ chấp nhận MP3, M4A, WAV hoặc OGG.',
            });
        }

        $dir = self::directory();
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new HttpException(500, 'Không tạo được thư mục lưu tệp trên máy chủ.');
        }
        $name = Ids::random($kind . '-', 10) . '.' . $ext;
        if (!move_uploaded_file($tmpPath, $dir . '/' . $name) && !rename($tmpPath, $dir . '/' . $name)) {
            throw new HttpException(500, 'Không lưu được tệp trên máy chủ.');
        }

        return [
            'url' => self::publicPrefix() . '/' . $name,
            'kind' => $kind,
            'filename' => self::safeFilename($originalName),
        ];
    }

    /** Đường dẫn do chính máy chủ sinh ra khi tải lên, đúng loại tệp. */
    public static function isStored(mixed $url, string $kind): bool
    {
        return is_string($url) && preg_match('#^' . preg_quote(self::publicPrefix(), '#') . '/' . $kind . '-[A-Za-z0-9._-]+$#', $url) === 1;
    }

    /** Trả về đuôi tệp âm thanh nếu chữ ký khớp, ngược lại null. */
    public static function detectExtension(string $kind, string $head): ?string
    {
        if ($kind === 'image') {
            // GIF chỉ nhận cho ảnh bài học (ảnh động minh họa thao tác); minh chứng thẩm định giữ ảnh tĩnh hoặc PDF.
            return str_starts_with($head, 'GIF87a') || str_starts_with($head, 'GIF89a') ? 'gif' : self::detectImage($head);
        }
        if ($kind === 'evidence') {
            // Văn bản xác nhận của cơ quan thẩm định: ảnh chụp hoặc PDF.
            return str_starts_with($head, '%PDF-') ? 'pdf' : self::detectImage($head);
        }
        if ($kind !== 'audio') {
            return null;
        }
        if (substr($head, 0, 3) === 'ID3') {
            return 'mp3';
        }
        if (strlen($head) >= 2 && $head[0] === "\xFF" && (ord($head[1]) & 0xE0) === 0xE0) {
            return 'mp3';
        }
        if (substr($head, 0, 4) === 'RIFF' && substr($head, 8, 4) === 'WAVE') {
            return 'wav';
        }
        if (substr($head, 0, 4) === 'OggS') {
            return 'ogg';
        }
        if (substr($head, 4, 4) === 'ftyp' && in_array(substr($head, 8, 4), ['M4A ', 'mp41', 'mp42', 'isom', 'iso2', 'iso5', 'iso6'], true)) {
            return 'm4a';
        }
        return null;
    }

    private static function detectImage(string $head): ?string
    {
        if (substr($head, 0, 3) === "\xFF\xD8\xFF") {
            return 'jpg';
        }
        if (substr($head, 0, 8) === "\x89PNG\r\n\x1a\n") {
            return 'png';
        }
        if (substr($head, 0, 4) === 'RIFF' && substr($head, 8, 4) === 'WEBP') {
            return 'webp';
        }
        return null;
    }

    public static function directory(): string
    {
        $configured = Env::get('MEDIA_DIR');
        // Mặc định: <thư mục web>/uploads/media (api/src/Services → ba cấp lên). Chỉ đọc tệp, PHP bị tắt trong thư mục này.
        return $configured !== '' ? rtrim($configured, '/') : dirname(__DIR__, 3) . '/uploads/media';
    }

    /** Đường dẫn URL công khai tương đối với tên miền (ví dụ /uploads/media). */
    public static function publicPrefix(): string
    {
        $configured = Env::get('MEDIA_PUBLIC_PREFIX');
        return $configured !== '' ? rtrim($configured, '/') : '/uploads/media';
    }

    /**
     * Tệp trên đĩa ứng với một đường dẫn media công khai (ví dụ /uploads/media/a.webp), hoặc null nếu đường dẫn
     * không thuộc thư mục media của máy chủ (ảnh ngoài, ảnh đi kèm ứng dụng). Chỉ lấy tên tệp, không đi ra ngoài thư mục.
     */
    public static function localFile(string $publicUrl): ?string
    {
        $prefix = self::publicPrefix() . '/';
        if (!str_starts_with($publicUrl, $prefix)) {
            return null;
        }
        $name = basename(substr($publicUrl, strlen($prefix)));
        return $name === '' || $name === '.' || $name === '..' ? null : self::directory() . '/' . $name;
    }

    /** Đường dẫn media của máy chủ mà tệp không còn trên đĩa (ví dụ bị mất khi chuyển host hoặc deploy sai cách). */
    public static function isMissing(string $publicUrl): bool
    {
        $file = self::localFile($publicUrl);
        return $file !== null && !is_file($file);
    }

    private static function safeFilename(string $name): string
    {
        $base = basename($name);
        $base = preg_replace('/[^\p{L}\p{N}._ -]/u', '_', $base) ?? 'tep';
        return mb_substr($base, 0, 200);
    }
}
