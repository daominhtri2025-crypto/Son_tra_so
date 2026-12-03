<?php

declare(strict_types=1);

namespace SonTra\Domain;

/**
 * Lớp bảo vệ quyền riêng tư duy nhất cho mọi số liệu tổng hợp (ADR-7):
 *  1. Ô có mẫu số dưới K = 5 bị ẩn (hiển thị "< 5").
 *  2. Ẩn bổ sung: khi tổng chung được công bố và đúng một ô bị ẩn, tổng trừ các ô còn lại sẽ lộ ô đó,
 *     nên ẩn thêm ô có mẫu số nhỏ nhất kế tiếp.
 */
final class PrivacyGuard
{
    public const K = 5;

    /**
     * @param array<string, array{numerator: int|float, denominator: int}> $cells khóa → ô (cùng một chiều so sánh với một tổng)
     * @return array<string, array{numerator: ?float, denominator: ?int, suppressed: bool, reason: ?string}>
     */
    public static function apply(array $cells): array
    {
        $out = [];
        $primary = [];
        foreach ($cells as $key => $cell) {
            $hidden = $cell['denominator'] < self::K;
            if ($hidden) {
                $primary[] = $key;
            }
            $out[$key] = [
                'numerator' => $hidden ? null : (float) $cell['numerator'],
                'denominator' => $hidden ? null : $cell['denominator'],
                'suppressed' => $hidden,
                'reason' => $hidden ? 'primary' : null,
            ];
        }
        // Ẩn bổ sung: chỉ cần khi có đúng một ô bị ẩn và vẫn còn ô khác hiển thị (tổng chung đã công bố).
        if (count($primary) === 1) {
            $candidates = array_filter($cells, static fn(array $c, string|int $k): bool => !$out[$k]['suppressed'], ARRAY_FILTER_USE_BOTH);
            if ($candidates !== []) {
                uasort($candidates, static fn(array $a, array $b): int => $a['denominator'] <=> $b['denominator']);
                $next = array_key_first($candidates);
                $out[$next] = ['numerator' => null, 'denominator' => null, 'suppressed' => true, 'reason' => 'complementary'];
            }
        }
        return $out;
    }

    /** Tỷ lệ phần trăm làm tròn 1 chữ số, hoặc null khi mẫu số bằng 0. */
    public static function percent(float|int $numerator, int $denominator): ?float
    {
        return $denominator === 0 ? null : round($numerator * 100 / $denominator, 1);
    }
}
