<?php

declare(strict_types=1);

namespace SonTra\Support;

/** Tải một địa chỉ công khai. Tách giao diện để kiểm thử bằng dữ liệu mẫu, không gọi mạng. */
interface PageFetcher
{
    /** @throws \RuntimeException khi không tải được. */
    public function get(string $url, int $maxBytes): string;
}
