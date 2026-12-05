<?php

declare(strict_types=1);

namespace SonTra\Http;

/**
 * Tạo header Set-Cookie cho phiên đăng nhập: HttpOnly, Secure, SameSite=Lax.
 * Cookie PHIÊN (không Expires/Max-Age): đóng trình duyệt là mất cookie. Thời hạn thật do máy chủ quyết định
 * (SessionPolicy), vì trình duyệt có thể khôi phục cookie phiên khi bật "tiếp tục từ chỗ đã dừng".
 */
final class SessionCookie
{
    public const NAME = 'st_session';

    public static function issue(string $token): string
    {
        return self::NAME . '=' . $token . '; Path=/; HttpOnly; Secure; SameSite=Lax';
    }

    public static function clear(): string
    {
        return self::NAME . '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
    }
}
