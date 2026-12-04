<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

/** Không trúng chủ đề nào: tìm trong nội dung các bài đang đăng. */
final class SearchResponder implements Responder
{
    public function __construct(private readonly LessonSearch $search)
    {
    }

    public function respond(string $folded, SiteKnowledge $site): ?array
    {
        $cards = $site->cards($this->search->rank($folded, $site->lessons()));
        return $cards === [] ? null : Answer::lesson('tim_bai', $site->lessons()[$cards[0]['lesson']], $cards);
    }
}
