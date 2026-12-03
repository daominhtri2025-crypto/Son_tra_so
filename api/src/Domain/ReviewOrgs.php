<?php

declare(strict_types=1);

namespace SonTra\Domain;

use SonTra\Support\HttpException;

/** Các cơ quan thẩm định chuyên môn. Mã dùng trong review_rules, review_requests, accounts.reviewer_org. */
final class ReviewOrgs
{
    public const LABELS = [
        'ward' => 'Ban chỉ đạo chuyển đổi số phường',
        'police' => 'Công an phường',
        'bank' => 'Ngân hàng',
        'health' => 'Cơ sở y tế',
    ];

    public static function assertValid(mixed $org): string
    {
        if (!is_string($org) || !isset(self::LABELS[$org])) {
            throw new HttpException(400, 'Cơ quan thẩm định không hợp lệ.');
        }
        return $org;
    }
}
