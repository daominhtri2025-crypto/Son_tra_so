<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

/** Khung năng lực: 8 miền, 4 mức, các gói học và bài trong gói. */
final class CompetencyRepository
{
    /** @return list<array<string, mixed>> */
    public function areas(): array
    {
        return Database::connection()->query('SELECT code, name, description FROM competency_areas ORDER BY sort_order')->fetchAll();
    }

    /** @return list<array<string, mixed>> */
    public function levels(): array
    {
        return Database::connection()->query('SELECT level, name, description FROM competency_levels ORDER BY level')->fetchAll();
    }

    /** @return list<array<string, mixed>> mỗi gói kèm lesson_nos theo thứ tự */
    public function bundles(): array
    {
        $pdo = Database::connection();
        $bundles = $pdo->query('SELECT code, name, description, area_code, required FROM bundles ORDER BY required DESC, code')->fetchAll();
        $stmt = $pdo->prepare('SELECT lesson_no FROM bundle_lessons WHERE bundle_code = ? ORDER BY sort_order');
        foreach ($bundles as &$bundle) {
            $stmt->execute([$bundle['code']]);
            $bundle['lesson_nos'] = array_map('intval', $stmt->fetchAll(\PDO::FETCH_COLUMN));
        }
        return $bundles;
    }

    /** Đặt danh sách bài của một gói (dùng khi nạp nội dung Đợt 1). @param list<int> $lessonNos */
    public function setBundleLessons(string $bundleCode, array $lessonNos): void
    {
        Database::transaction(function (\PDO $pdo) use ($bundleCode, $lessonNos): void {
            $pdo->prepare('DELETE FROM bundle_lessons WHERE bundle_code = ?')->execute([$bundleCode]);
            $insert = $pdo->prepare('INSERT INTO bundle_lessons (bundle_code, lesson_no, sort_order) VALUES (?, ?, ?)');
            foreach (array_values($lessonNos) as $i => $no) {
                $insert->execute([$bundleCode, $no, $i]);
            }
        });
    }

    public function areaExists(string $code): bool
    {
        $stmt = Database::connection()->prepare('SELECT 1 FROM competency_areas WHERE code = ?');
        $stmt->execute([$code]);
        return $stmt->fetchColumn() !== false;
    }
}
