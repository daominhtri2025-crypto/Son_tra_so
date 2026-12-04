<?php

declare(strict_types=1);

namespace SonTra\Services\Portal;

use SonTra\Services\MediaService;
use SonTra\Support\PageFetcher;
use Throwable;

/**
 * Lưu ảnh của tin lấy từ cổng vào thư mục media của máy chủ. Có GD thì thu về tối đa 1200 px và nén WebP,
 * không có thì giữ tệp gốc. Ảnh lỗi chỉ bị bỏ qua, không làm hỏng việc lấy tin.
 */
final class PortalImageStore
{
    private const MAX_BYTES = 5 * 1024 * 1024;
    private const MAX_WIDTH = 1200;
    private const QUALITY = 80;
    private const MAX_PIXELS = 30_000_000;

    public function __construct(private readonly PageFetcher $fetcher)
    {
    }

    public function import(string $url): ?string
    {
        try {
            $bytes = $this->fetcher->get($url, self::MAX_BYTES);
            $ext = MediaService::detectExtension('image', substr($bytes, 0, 16));
            if ($ext === null) {
                return null;
            }
            [$bytes, $ext] = $this->compress($bytes, $ext);
            $dir = MediaService::directory();
            if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
                return null;
            }
            $name = 'image-portal-' . substr(hash('sha256', $url), 0, 20) . '.' . $ext;
            if (file_put_contents($dir . '/' . $name, $bytes) === false) {
                return null;
            }
            return MediaService::publicPrefix() . '/' . $name;
        } catch (Throwable $e) {
            error_log('[portal-image] ' . $e->getMessage());
            return null;
        }
    }

    /** @return array{0:string, 1:string} nội dung và đuôi tệp */
    private function compress(string $bytes, string $ext): array
    {
        if (!function_exists('imagewebp')) {
            return [$bytes, $ext];
        }
        $size = @getimagesizefromstring($bytes);
        if ($size === false || $size[0] * $size[1] > self::MAX_PIXELS) {
            return [$bytes, $ext];
        }
        $image = @imagecreatefromstring($bytes);
        if ($image === false) {
            return [$bytes, $ext];
        }
        imagepalettetotruecolor($image);
        if (imagesx($image) > self::MAX_WIDTH) {
            $image = imagescale($image, self::MAX_WIDTH) ?: $image;
        }
        ob_start();
        $ok = imagewebp($image, null, self::QUALITY);
        $webp = (string) ob_get_clean();
        return $ok && $webp !== '' && strlen($webp) < strlen($bytes) ? [$webp, 'webp'] : [$bytes, $ext];
    }
}
