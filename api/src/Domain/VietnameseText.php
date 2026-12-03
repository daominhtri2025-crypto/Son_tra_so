<?php

declare(strict_types=1);

namespace SonTra\Domain;

/** So khớp tiếng Việt: gõ có dấu hay không dấu đều như nhau. */
final class VietnameseText
{
    private const FOLD = [
        'a' => 'àáạảãâầấậẩẫăằắặẳẵ', 'e' => 'èéẹẻẽêềếệểễ', 'i' => 'ìíịỉĩ', 'o' => 'òóọỏõôồốộổỗơờớợởỡ',
        'u' => 'ùúụủũưừứựửữ', 'y' => 'ỳýỵỷỹ', 'd' => 'đ',
    ];

    /** Chữ thường, bỏ dấu, mọi ký tự không phải chữ hoặc số thành một dấu cách. */
    public static function fold(string $text): string
    {
        static $map = null;
        if ($map === null) {
            $map = [];
            foreach (self::FOLD as $plain => $accented) {
                foreach (mb_str_split($accented, 1, 'UTF-8') as $char) {
                    $map[$char] = $plain;
                }
            }
        }
        // Chữ gõ kiểu tổ hợp (dấu rời) được bỏ dấu rời trước, rồi mới thay chữ dựng sẵn.
        $lower = preg_replace('/\p{Mn}+/u', '', mb_strtolower($text, 'UTF-8')) ?? '';
        return trim(preg_replace('/[^a-z0-9]+/', ' ', strtr($lower, $map)) ?? '');
    }

    /** Cụm từ (đã bỏ dấu) xuất hiện trọn từ trong câu (đã bỏ dấu). */
    public static function contains(string $folded, string $phrase): bool
    {
        return str_contains(" {$folded} ", " {$phrase} ");
    }

    /** @param list<string> $phrases */
    public static function containsAny(string $folded, array $phrases): bool
    {
        foreach ($phrases as $phrase) {
            if (self::contains($folded, $phrase)) {
                return true;
            }
        }
        return false;
    }
}
