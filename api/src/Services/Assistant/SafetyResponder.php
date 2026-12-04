<?php

declare(strict_types=1);

namespace SonTra\Services\Assistant;

use SonTra\Domain\VietnameseText;

/** Luôn xét đầu tiên: người đã bị hại (khẩn cấp) hoặc đang hỏi về dấu hiệu lừa đảo (cảnh báo). */
final class SafetyResponder implements Responder
{
    /** @param array<string, mixed> $safety */
    public function __construct(private readonly array $safety)
    {
    }

    public function respond(string $folded, SiteKnowledge $site): ?array
    {
        $urgent = $this->hits($folded, $this->safety['urgent']);
        if (!$urgent && !$this->hits($folded, $this->safety['warning'])) {
            return null;
        }
        $wanted = [];
        foreach ($this->safety['lessons'] as $phrase => $numbers) {
            if ($phrase !== 'default' && VietnameseText::contains($folded, (string) $phrase)) {
                $wanted = [...$wanted, ...$numbers];
            }
        }
        $default = $this->safety['lessons']['default'];
        // Người đã bị hại: bài "Lỡ bị lừa rồi thì làm gì" đứng đầu.
        $wanted = $urgent ? [$default[0], ...$wanted, ...$default] : [...$wanted, ...$default];
        $block = $this->safety[$urgent ? 'urgent' : 'warning'];
        return Answer::make($urgent ? 'emergency' : 'warning', $urgent ? 'khan_cap' : 'canh_bao', $block['text'], [
            'steps' => $block['steps'],
            'lessons' => $site->cards($wanted),
            'offerCallback' => true,
        ]);
    }

    /** @param array{phrases:list<string>, patterns:list<string>} $rule */
    private function hits(string $folded, array $rule): bool
    {
        return VietnameseText::containsAny($folded, $rule['phrases'])
            || array_filter($rule['patterns'], static fn(string $p): bool => preg_match($p, $folded) === 1) !== [];
    }
}
