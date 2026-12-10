<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\CompetencyRepository;
use SonTra\Repositories\LessonContentRepository;
use SonTra\Support\Clock;
use SonTra\Support\Database;

/**
 * Nạp 24 bài Đợt 1 (database/seed/lessons_phase1.json) với 2 mức trình bày và ghi chú iPhone.
 * Mọi bài mới ở trạng thái NHÁP (draft): người học CHƯA thấy cho tới khi qua quy trình thẩm định và đăng.
 * Chỉ thêm bài chưa có; bài đã có không bị ghi đè. Gán miền năng lực cho 9 bài cũ nếu chưa có.
 */
final class ContentSeeder
{
    public function __construct(
        private readonly LessonContentRepository $content,
        private readonly CompetencyRepository $competency,
    ) {
    }

    /** @return array{inserted: int, areasAssigned: int, bundleLessons: int, briefsFilled: int, variantsAdded: int} */
    public function seed(string $file): array
    {
        $data = json_decode((string) file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        $pdo = Database::connection();
        $now = Clock::nowUtc();

        $areasAssigned = 0;
        $assign = $pdo->prepare('UPDATE lessons SET area_code = ? WHERE lesson_no = ? AND area_code IS NULL');
        foreach ($data['existingAreas'] as $lessonNo => $area) {
            $assign->execute([$area, (int) $lessonNo]);
            $areasAssigned += $assign->rowCount();
        }

        $insert = $pdo->prepare(
            "INSERT IGNORE INTO lessons (lesson_no, title, group_no, area_code, review_tag, audience, body, quiz_json, next_step,
               hidden, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'draft', ?, ?)"
        );
        $inserted = 0;
        $briefsFilled = 0;
        // Bài đã nạp ở lần trước: chỉ bổ sung hướng dẫn chụp ảnh cho bước chưa có (không đụng nội dung, không ghi đè ảnh).
        $fillBrief = $pdo->prepare('UPDATE lesson_steps SET photo_brief = ? WHERE lesson_no = ? AND level = ? AND step_no = ? AND photo_brief IS NULL AND image_url IS NULL');
        foreach ($data['lessons'] as $l) {
            Database::transaction(function () use ($insert, $fillBrief, $l, $now, &$inserted, &$briefsFilled): void {
                $insert->execute([
                    $l['lesson'], $l['title'], $l['group_no'], $l['area_code'], $l['review_tag'], $l['audience'], $l['body'],
                    json_encode($l['quiz'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), $l['next_step'], $now, $now,
                ]);
                if ($insert->rowCount() === 1) {
                    $inserted++;
                    $this->content->replaceVariants((int) $l['lesson'], $l['variants']);
                    return;
                }
                foreach ($l['variants'] as $level => $variant) {
                    foreach ($variant['steps'] as $i => $step) {
                        if (($step['photo_brief'] ?? null) !== null) {
                            $fillBrief->execute([$step['photo_brief'], (int) $l['lesson'], $level, $i + 1]);
                            $briefsFilled += $fillBrief->rowCount();
                        }
                    }
                }
            });
        }

        // 9 bài cũ (lessons.json) chỉ có phần chữ: thêm Bản dễ / Bản đầy đủ khi bài chưa có bước nào (không ghi đè bài đã biên tập).
        $variantsAdded = 0;
        $hasSteps = $pdo->prepare('SELECT COUNT(*) FROM lesson_steps WHERE lesson_no = ?');
        $exists = $pdo->prepare('SELECT COUNT(*) FROM lessons WHERE lesson_no = ?');
        foreach ($data['existingVariants'] ?? [] as $lessonNo => $variants) {
            $exists->execute([(int) $lessonNo]);
            $hasSteps->execute([(int) $lessonNo]);
            if ((int) $exists->fetchColumn() === 1 && (int) $hasSteps->fetchColumn() === 0) {
                Database::transaction(fn() => $this->content->replaceVariants((int) $lessonNo, $variants));
                $variantsAdded++;
            }
        }

        $bundleLessons = 0;
        foreach ($data['bundles'] as $code => $lessonNos) {
            $this->competency->setBundleLessons($code, $lessonNos);
            $bundleLessons += count($lessonNos);
        }
        return ['inserted' => $inserted, 'areasAssigned' => $areasAssigned, 'bundleLessons' => $bundleLessons, 'briefsFilled' => $briefsFilled, 'variantsAdded' => $variantsAdded];
    }
}
