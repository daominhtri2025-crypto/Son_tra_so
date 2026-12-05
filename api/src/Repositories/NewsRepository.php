<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use SonTra\Support\Database;

final class NewsRepository
{
    /** @return list<array<string, mixed>> */
    public function list(bool $includeHidden): array
    {
        $sql = 'SELECT * FROM news' . ($includeHidden ? '' : ' WHERE hidden = 0') . ' ORDER BY published_at DESC, id DESC';
        return Database::connection()->query($sql)->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM news WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @param array<string, mixed> $row */
    public function insert(array $row): int
    {
        $columns = array_keys($row);
        $sql = sprintf(
            'INSERT INTO news (%s) VALUES (%s)',
            implode(', ', $columns),
            implode(', ', array_fill(0, count($columns), '?'))
        );
        $pdo = Database::connection();
        $pdo->prepare($sql)->execute(array_values($row));
        return (int) $pdo->lastInsertId();
    }

    public function setHidden(int $id, bool $hidden): void
    {
        Database::connection()->prepare('UPDATE news SET hidden = ?, updated_at = ? WHERE id = ?')
            ->execute([$hidden ? 1 : 0, \SonTra\Support\Clock::nowUtc(), $id]);
    }

    public function existsBySourceHash(string $hash): bool
    {
        $stmt = Database::connection()->prepare('SELECT 1 FROM news WHERE source_hash = ?');
        $stmt->execute([$hash]);
        return $stmt->fetchColumn() !== false;
    }

    /** @return array<string, mixed>|null */
    public function findBySourceHash(string $hash): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM news WHERE source_hash = ?');
        $stmt->execute([$hash]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return list<array<string, mixed>> */
    public function listBySource(string $source): array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM news WHERE source = ? ORDER BY published_at DESC, id DESC');
        $stmt->execute([$source]);
        return $stmt->fetchAll();
    }

    /** @param array<string, mixed> $fields cột => giá trị (tên cột do mã gọi đặt, không lấy từ người dùng) */
    public function update(int $id, array $fields): void
    {
        $fields['updated_at'] = \SonTra\Support\Clock::nowUtc();
        if (\SonTra\Support\SchemaFallback::knownMissing('news', 'images_edited_at')) {
            unset($fields['images_edited_at']);
        }
        $set = implode(', ', array_map(static fn(string $c): string => "{$c} = ?", array_keys($fields)));
        try {
            Database::connection()->prepare("UPDATE news SET {$set} WHERE id = ?")
                ->execute([...array_values($fields), $id]);
        } catch (\PDOException $e) {
            // CSDL chưa chạy migration 0012: vẫn lưu tin, chỉ thiếu dấu "ảnh do Quản trị chọn".
            if (!array_key_exists('images_edited_at', $fields) || !\SonTra\Support\SchemaFallback::isUnknownColumn($e, 'images_edited_at')) {
                throw $e;
            }
            \SonTra\Support\SchemaFallback::markMissing('news', 'images_edited_at', '0012_phien_ranh_va_anh_tin',
                'Sửa tin vẫn lưu, nhưng lần lấy tin tự động có thể ghi đè ảnh Quản trị đã chọn.');
            $this->update($id, $fields);
        }
    }

    public function updateImages(int $id, ?string $imageUrl, ?string $galleryJson): void
    {
        Database::connection()->prepare('UPDATE news SET image_url = ?, gallery_json = ?, updated_at = ? WHERE id = ?')
            ->execute([$imageUrl, $galleryJson, \SonTra\Support\Clock::nowUtc(), $id]);
    }
}
