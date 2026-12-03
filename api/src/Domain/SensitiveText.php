<?php

declare(strict_types=1);

namespace SonTra\Domain;

/** Che thông tin nhạy cảm người dân lỡ gõ vào ô hỏi: mã OTP, số thẻ, số tài khoản, căn cước, điện thoại, email, mật khẩu, tên. */
final class SensitiveText
{
    /** Số tổng đài công khai, không cần che. */
    private const PUBLIC_NUMBERS = ['1022', '0236', '02361022'];

    public static function redact(string $text): string
    {
        $text = preg_replace('/[^\s@]+@[^\s@]+\.[^\s@]+/u', '[email đã che]', $text) ?? '';
        $text = preg_replace('/(mật khẩu|mat khau|password|mã pin|ma pin)(\s*(?:là|la|:|=)\s*)\S+/iu', '$1$2[đã che]', $text) ?? '';
        $text = preg_replace(
            '/((?i:tên (?:tôi|em|cháu|mình) là|(?:tôi|em|cháu|mình) tên là|(?:tôi|em|cháu|mình) tên))\s+(\p{Lu}\p{L}*(?:\s+\p{Lu}\p{L}*)*)/u',
            '$1 [tên đã che]',
            $text
        ) ?? '';
        // Mọi dãy từ 4 chữ số trở lên, kể cả khi cách nhau bằng dấu cách, chấm, gạch.
        return preg_replace_callback(
            '/\d(?:[ .\-]?\d){3,}/',
            static fn(array $m): string => in_array(preg_replace('/\D/', '', $m[0]), self::PUBLIC_NUMBERS, true) ? $m[0] : '[số đã che]',
            $text
        ) ?? '';
    }
}
