<?php

declare(strict_types=1);

namespace SonTra\Services\Portal;

/** Ba nguồn lấy từ cổng phường. */
enum PortalFeed: string
{
    case Schedule = 'schedule';
    case Directory = 'directory';
    case News = 'news';

    public function label(): string
    {
        return match ($this) {
            self::Schedule => 'Lịch công tác',
            self::Directory => 'Danh bạ điện thoại',
            self::News => 'Tin nổi bật',
        };
    }

    public function sourceUrl(): string
    {
        return SontraParser::BASE . match ($this) {
            self::Schedule => 'chitiettheloai.aspx?cid=100000',
            self::Directory => 'chitiettintuc.aspx?id=314651',
            self::News => 'default.aspx',
        };
    }
}
