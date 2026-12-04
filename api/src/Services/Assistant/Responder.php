<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

/** Một mắt xích trả lời. Trả về null để chuyển câu hỏi cho mắt xích sau. */
interface Responder
{
    /** @param string $folded câu hỏi đã che thông tin nhạy cảm và bỏ dấu @return array<string, mixed>|null */
    public function respond(string $folded, SiteKnowledge $site): ?array;
}
