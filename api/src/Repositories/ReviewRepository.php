<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use PDO;
use SonTra\Support\Clock;
use SonTra\Support\Database;

/** Quy tắc cơ quan thẩm định theo nhóm bài và các yêu cầu thẩm định (gắn với một phiên bản cố định). */
final class ReviewRepository
{
    private const DECISION_COLUMNS = [
        'status', 'method', 'reviewer_account_id', 'recorded_by', 'evidence_org_name',
        'evidence_reviewer_name', 'evidence_date', 'evidence_url', 'note', 'decided_at',
    ];

    /**
     * Cơ quan bắt buộc thẩm định. Thẻ chủ đề (ví dụ health) có quy tắc riêng thì dùng quy tắc đó,
     * ngược lại dùng quy tắc theo nhóm bài.
     *
     * @return list<string>
     */
    public function requiredOrgs(int $groupNo, ?string $tag = null): array
    {
        if ($tag !== null && $tag !== '') {
            $stmt = Database::connection()->prepare('SELECT org FROM review_tag_rules WHERE tag = ? ORDER BY org');
            $stmt->execute([$tag]);
            $orgs = $stmt->fetchAll(PDO::FETCH_COLUMN);
            if ($orgs !== []) {
                return $orgs;
            }
        }
        $stmt = Database::connection()->prepare('SELECT org FROM review_rules WHERE group_no = ? ORDER BY org');
        $stmt->execute([$groupNo]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    public function create(int $lessonNo, int $versionId, string $org): void
    {
        Database::connection()->prepare(
            'INSERT INTO review_requests (lesson_no, version_id, org, status, created_at) VALUES (?, ?, ?, \'pending\', ?)'
        )->execute([$lessonNo, $versionId, $org, Clock::nowUtc()]);
    }

    /** Yêu cầu đang chờ của các phiên bản cũ không còn hiệu lực khi bài bị sửa hoặc gửi lại. */
    public function supersedePending(int $lessonNo): void
    {
        Database::connection()->prepare(
            "UPDATE review_requests SET status = 'superseded' WHERE lesson_no = ? AND status = 'pending'"
        )->execute([$lessonNo]);
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM review_requests WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @param array<string, mixed> $fields */
    public function decide(int $id, array $fields): void
    {
        $sets = [];
        $values = [];
        foreach ($fields as $column => $value) {
            if (!in_array($column, self::DECISION_COLUMNS, true)) {
                throw new \InvalidArgumentException('Cột không được phép cập nhật: ' . $column);
            }
            $sets[] = $column . ' = ?';
            $values[] = $value;
        }
        $values[] = $id;
        Database::connection()->prepare('UPDATE review_requests SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($values);
    }

    /** @return list<array<string, mixed>> */
    public function forVersion(int $versionId): array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM review_requests WHERE version_id = ? ORDER BY org');
        $stmt->execute([$versionId]);
        return $stmt->fetchAll();
    }

    /**
     * Danh sách yêu cầu kèm tiêu đề bài. $org = null: mọi cơ quan (quản trị); $onlyPending: chỉ đang chờ.
     *
     * @return list<array<string, mixed>>
     */
    public function list(?string $org, bool $onlyPending): array
    {
        $where = ["r.status <> 'superseded'"];
        $values = [];
        if ($org !== null) {
            $where[] = 'r.org = ?';
            $values[] = $org;
        }
        if ($onlyPending) {
            $where[] = "r.status = 'pending'";
        }
        $stmt = Database::connection()->prepare(
            'SELECT r.*, l.title AS lesson_title FROM review_requests r JOIN lessons l ON l.lesson_no = r.lesson_no
             WHERE ' . implode(' AND ', $where) . ' ORDER BY r.created_at DESC, r.id DESC LIMIT 200'
        );
        $stmt->execute($values);
        return $stmt->fetchAll();
    }
}
