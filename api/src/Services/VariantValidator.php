<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\LessonContentRepository;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/** Kiểm tra 2 mức trình bày (easy, full) và các bước; dùng chung cho màn Biên tập và form Thêm / Sửa bài. */
final class VariantValidator
{
    private const MAX_STEPS = 30;

    /**
     * @param array<string, mixed> $input {easy?: variant, full?: variant}
     * @return array<string, array<string, mixed>>
     */
    public static function all(mixed $input): array
    {
        if (!is_array($input)) {
            throw new HttpException(400, 'Danh sách mức trình bày không hợp lệ.');
        }
        $variants = [];
        foreach (LessonContentRepository::LEVELS as $level) {
            if (isset($input[$level]) && is_array($input[$level])) {
                $variants[$level] = self::validateVariant($input[$level], $level);
            }
        }
        return $variants;
    }

    /** @return array<string, mixed> */
    private static function validateVariant(array $v, string $level): array
    {
        $steps = $v['steps'] ?? [];
        if (!is_array($steps) || !array_is_list($steps) || count($steps) > self::MAX_STEPS) {
            throw new HttpException(400, sprintf('Danh sách bước (%s) không hợp lệ, tối đa %d bước.', $level, self::MAX_STEPS));
        }
        return [
            'goal' => Validator::optionalText($v['goal'] ?? null, 500),
            'prepare' => Validator::optionalText($v['prepare'] ?? null, 1000),
            'safety_note' => Validator::optionalText($v['safety_note'] ?? null, 1000),
            'practice' => Validator::optionalText($v['practice'] ?? null, 1000),
            'steps' => array_map(static fn(mixed $s): array => self::validateStep($s), $steps),
        ];
    }

    /** @return array<string, mixed> */
    private static function validateStep(mixed $step): array
    {
        if (!is_array($step)) {
            throw new HttpException(400, 'Bước học không hợp lệ.');
        }
        $image = self::stepFile($step['image_url'] ?? null, 'image', 'Ảnh của bước phải được tải lên hệ thống.');
        $alt = Validator::optionalText($step['image_alt'] ?? null, 300);
        if ($image !== null && $alt === null) {
            throw new HttpException(400, 'Mỗi ảnh cần có mô tả ngắn cho người dùng trình đọc màn hình.');
        }
        return [
            'text' => Validator::text($step['text'] ?? null, 'Nội dung bước', 2, 2000),
            'image_url' => $image,
            'image_alt' => $alt,
            'hide_stock_photo' => ($step['hide_stock_photo'] ?? false) === true,
            'audio_url' => self::stepFile($step['audio_url'] ?? null, 'audio', 'Âm thanh của bước phải được tải lên hệ thống.'),
            'photo_brief' => Validator::optionalText($step['photo_brief'] ?? null, 500),
            'ios_note' => Validator::optionalText($step['ios_note'] ?? null, 1000),
        ];
    }

    private static function stepFile(mixed $url, string $kind, string $message): ?string
    {
        if ($url === null || $url === '') {
            return null;
        }
        if (!MediaService::isStored($url, $kind)) {
            throw new HttpException(400, $message);
        }
        return $url;
    }
}
