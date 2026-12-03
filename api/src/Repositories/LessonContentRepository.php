<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use PDO;
use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Hai mức trình bày (easy/full) với các bước có ảnh, và phiên bản đang hiển thị cho người học. */
final class LessonContentRepository
{
    public const LEVELS = ['easy', 'full'];

    /**
     * @return array<string, array{goal:?string, prepare:?string, safety_note:?string, practice:?string, steps:list<array<string, mixed>>}>
     */
    public function variants(int $lessonNo): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM lesson_variants WHERE lesson_no = ?');
        $stmt->execute([$lessonNo]);
        $variants = [];
        foreach ($stmt->fetchAll() as $v) {
            $variants[$v['level']] = [
                'goal' => $v['goal'],
                'prepare' => $v['prepare_text'],
                'safety_note' => $v['safety_note'],
                'practice' => $v['practice'],
                'steps' => [],
            ];
        }
        $stmt = $pdo->prepare('SELECT level, step_no, text, image_url, image_alt, hide_stock_photo, audio_url, photo_brief, ios_note FROM lesson_steps WHERE lesson_no = ? ORDER BY level, step_no');
        $stmt->execute([$lessonNo]);
        foreach ($stmt->fetchAll() as $s) {
            $variants[$s['level']] ??= ['goal' => null, 'prepare' => null, 'safety_note' => null, 'practice' => null, 'steps' => []];
            $variants[$s['level']]['steps'][] = [
                'text' => $s['text'],
                'image_url' => $s['image_url'],
                'image_alt' => $s['image_alt'],
                'hide_stock_photo' => (bool) $s['hide_stock_photo'],
                'audio_url' => $s['audio_url'],
                'photo_brief' => $s['photo_brief'],
                'ios_note' => $s['ios_note'],
            ];
        }
        return $variants;
    }

    /** Thay toàn bộ biến thể và bước của bài (gọi trong giao dịch). @param array<string, array<string, mixed>> $variants */
    public function replaceVariants(int $lessonNo, array $variants): void
    {
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM lesson_steps WHERE lesson_no = ?')->execute([$lessonNo]);
        $pdo->prepare('DELETE FROM lesson_variants WHERE lesson_no = ?')->execute([$lessonNo]);
        $insertVariant = $pdo->prepare(
            'INSERT INTO lesson_variants (lesson_no, level, goal, prepare_text, safety_note, practice) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $insertStep = $pdo->prepare(
            'INSERT INTO lesson_steps (lesson_no, level, step_no, text, image_url, image_alt, audio_url, photo_brief, ios_note, hide_stock_photo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        foreach ($variants as $level => $v) {
            $insertVariant->execute([$lessonNo, $level, $v['goal'], $v['prepare'], $v['safety_note'], $v['practice']]);
            foreach ($v['steps'] as $i => $step) {
                $insertStep->execute([$lessonNo, $level, $i + 1, $step['text'], $step['image_url'], $step['image_alt'], $step['audio_url'] ?? null, $step['photo_brief'] ?? null, $step['ios_note'], (int) ($step['hide_stock_photo'] ?? false)]);
            }
        }
    }

    /**
     * Các bước có hướng dẫn chụp ảnh. $level = null: cả hai mức. $onlyMissing: chỉ bước chưa có ảnh.
     *
     * @return list<array<string, mixed>>
     */
    public function photoSteps(?string $level, bool $onlyMissing): array
    {
        $where = ['s.photo_brief IS NOT NULL', 'l.deleted_at IS NULL'];
        $values = [];
        if ($level !== null) {
            $where[] = 's.level = ?';
            $values[] = $level;
        }
        if ($onlyMissing) {
            $where[] = 's.image_url IS NULL';
        }
        $stmt = Database::connection()->prepare(
            'SELECT s.lesson_no, s.level, s.step_no, s.text, s.image_url, s.photo_brief, l.title, l.status
             FROM lesson_steps s JOIN lessons l ON l.lesson_no = s.lesson_no
             WHERE ' . implode(' AND ', $where) . ' ORDER BY s.lesson_no, s.level, s.step_no'
        );
        $stmt->execute($values);
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function findStep(int $lessonNo, string $level, int $stepNo): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM lesson_steps WHERE lesson_no = ? AND level = ? AND step_no = ?');
        $stmt->execute([$lessonNo, $level, $stepNo]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function setStepImage(int $lessonNo, string $level, int $stepNo, ?string $imageUrl, ?string $imageAlt): void
    {
        Database::connection()->prepare('UPDATE lesson_steps SET image_url = ?, image_alt = ? WHERE lesson_no = ? AND level = ? AND step_no = ?')
            ->execute([$imageUrl, $imageAlt, $lessonNo, $level, $stepNo]);
    }

    public function setStepAudio(int $lessonNo, string $level, int $stepNo, string $audioUrl): void
    {
        Database::connection()->prepare('UPDATE lesson_steps SET audio_url = ? WHERE lesson_no = ? AND level = ? AND step_no = ?')
            ->execute([$audioUrl, $lessonNo, $level, $stepNo]);
    }

    /** @return array{version_id:int, snapshot: array<string, mixed>, published_at:string}|null */
    public function published(int $lessonNo): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT p.version_id, p.published_at, v.snapshot_json FROM lesson_published p
             JOIN lesson_versions v ON v.id = p.version_id WHERE p.lesson_no = ?'
        );
        $stmt->execute([$lessonNo]);
        $row = $stmt->fetch();
        if ($row === false) {
            return null;
        }
        return [
            'version_id' => (int) $row['version_id'],
            'snapshot' => json_decode((string) $row['snapshot_json'], true, 512, JSON_THROW_ON_ERROR),
            'published_at' => $row['published_at'],
        ];
    }

    /** @return array<int, array<string, mixed>> lesson_no => bản chụp đang hiển thị */
    public function publishedSnapshots(): array
    {
        $rows = Database::connection()->query(
            'SELECT p.lesson_no, v.snapshot_json FROM lesson_published p JOIN lesson_versions v ON v.id = p.version_id'
        )->fetchAll(PDO::FETCH_KEY_PAIR);
        return array_map(static fn(string $json): array => json_decode($json, true, 512, JSON_THROW_ON_ERROR), $rows);
    }

    public function setPublished(int $lessonNo, int $versionId, ?string $by): void
    {
        Database::connection()->prepare(
            'INSERT INTO lesson_published (lesson_no, version_id, published_by, published_at) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE version_id = VALUES(version_id), published_by = VALUES(published_by), published_at = VALUES(published_at)'
        )->execute([$lessonNo, $versionId, $by, Clock::nowUtc()]);
    }
}
