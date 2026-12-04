<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Domain\VietnameseText;

/** Mắt xích cuối, luôn trả lời: chào hỏi, cảm ơn, hoặc chỉ đường tiếp (câu hỏi gợi ý và nhờ gọi lại). */
final class SmallTalkResponder implements Responder
{
    /** @param array{greeting:list<string>, thanks:list<string>} $phrases */
    public function __construct(private readonly array $phrases, private readonly Suggestions $suggestions)
    {
    }

    public function respond(string $folded, SiteKnowledge $site): array
    {
        if (VietnameseText::containsAny($folded, $this->phrases['thanks'])) {
            return Answer::make('greeting', 'chao', 'Dạ không có gì ạ. Bác cần hỏi thêm việc gì cứ chạm câu bên dưới.', ['suggestions' => $this->suggestions->for($site)]);
        }
        if (VietnameseText::containsAny($folded, $this->phrases['greeting'])) {
            return Answer::make('greeting', 'chao', 'Chào bác. Bác muốn hỏi việc gì? Bác có thể chạm một câu bên dưới.', ['suggestions' => $this->suggestions->for($site)]);
        }
        return Answer::make('fallback', 'chua_ro', 'Trang chưa có bài nói đúng việc này. Bác chọn một câu gần ý bên dưới, hoặc bấm "Nhờ người gọi lại" để tình nguyện viên hướng dẫn tận nơi.', [
            'suggestions' => $this->suggestions->for($site, 6),
            'links' => [['label' => 'Xem tất cả bài học', 'path' => '/bai-hoc']],
            'offerCallback' => true,
            'matched' => false,
        ]);
    }
}
