<?php

declare(strict_types=1);

namespace SonTra\Support;

use RuntimeException;

/**
 * Chỉ tải qua https từ đúng một tên miền, kể cả sau chuyển hướng (không để dữ liệu nguồn dẫn máy chủ đi nơi khác).
 * Mỗi lần tải cách nhau một khoảng ngắn để không dồn tải lên cổng nguồn.
 */
final class HostBoundFetcher implements PageFetcher
{
    private const TIMEOUT_SECONDS = 15;
    private const PAUSE_MICROSECONDS = 400_000;

    private bool $hasRequested = false;

    public function __construct(private readonly string $host)
    {
    }

    public function get(string $url, int $maxBytes): string
    {
        $this->assertAllowed($url);
        if ($this->hasRequested) {
            usleep(self::PAUSE_MICROSECONDS);
        }
        $this->hasRequested = true;

        $body = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
            CURLOPT_USERAGENT => 'SonTraSoBot/1.0',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$body, $maxBytes): int {
                $body .= $chunk;
                return strlen($body) > $maxBytes ? 0 : strlen($chunk);
            },
        ]);
        // PHP trên Windows thường không kèm tệp chứng thư gốc: dùng kho chứng thư của hệ điều hành.
        if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
            curl_setopt($ch, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
        }
        $ok = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $final = (string) curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
        $error = curl_error($ch);

        if (strlen($body) > $maxBytes) {
            throw new RuntimeException('Tệp nguồn lớn hơn giới hạn cho phép.');
        }
        if ($ok === false) {
            throw new RuntimeException('Không kết nối được nguồn: ' . $error);
        }
        if ($status !== 200) {
            throw new RuntimeException("Nguồn trả về mã HTTP {$status}.");
        }
        $this->assertAllowed($final);
        return $body;
    }

    private function assertAllowed(string $url): void
    {
        $parts = parse_url($url);
        if (($parts['scheme'] ?? '') !== 'https' || strcasecmp($parts['host'] ?? '', $this->host) !== 0) {
            throw new RuntimeException("Chỉ được tải từ https://{$this->host}.");
        }
    }
}
