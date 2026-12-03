<?php

declare(strict_types=1);

namespace SonTra\Domain;

use SonTra\Support\HttpException;

/** Số điện thoại di động Việt Nam: chuẩn hóa về dạng 0xxxxxxxxx (10 chữ số). */
final class Phone
{
    public static function normalize(mixed $value): string
    {
        $digits = preg_replace('/\D+/', '', is_string($value) ? $value : '') ?? '';
        if (str_starts_with($digits, '84') && strlen($digits) === 11) {
            $digits = '0' . substr($digits, 2);
        }
        if (preg_match('/^0[35789]\d{8}$/', $digits) !== 1) {
            throw new HttpException(400, 'Số điện thoại chưa đúng. Vui lòng nhập 10 số, ví dụ 0905 123 456.');
        }
        return $digits;
    }

    /** Dạng hiển thị che bớt: 0905 *** 456. */
    public static function masked(string $phone): string
    {
        return substr($phone, 0, 4) . ' *** ' . substr($phone, -3);
    }
}
