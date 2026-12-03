<?php

declare(strict_types=1);

namespace SonTra\Repositories;

use PDO;
use SonTra\Support\Database;

/** Dữ liệu thô cho bảng chỉ số Giai đoạn 1 (chỉ các tổ thí điểm). Việc tính tỷ lệ và ẩn nhóm nhỏ nằm ở PilotReportService. */
final class PilotRepository
{
    /** @return list<array{id:int, name:string}> */
    public function pilotGroups(): array
    {
        return array_map(
            static fn(array $g): array => ['id' => (int) $g['id'], 'name' => $g['name']],
            Database::connection()->query('SELECT id, name FROM residential_groups WHERE is_pilot = 1 ORDER BY name')->fetchAll()
        );
    }

    /**
     * Mức miền $areaCode của mọi lần đo (có đánh giá) của học viên trong tổ thí điểm, cũ → mới.
     *
     * @return list<array{learner_id:string, group_id:int, level:int}>
     */
    public function areaLevels(string $areaCode): array
    {
        $stmt = Database::connection()->prepare(
            'SELECT s.learner_id, s.group_id, r.level
             FROM assessment_sessions s
             JOIN competency_results r ON r.session_id = s.id AND r.area_code = ? AND r.level IS NOT NULL
             JOIN residential_groups g ON g.id = s.group_id AND g.is_pilot = 1
             JOIN accounts a ON a.id = s.learner_id AND a.active = 1
             ORDER BY s.created_at, s.id'
        );
        $stmt->execute([$areaCode]);
        return array_map(
            static fn(array $r): array => ['learner_id' => $r['learner_id'], 'group_id' => (int) $r['group_id'], 'level' => (int) $r['level']],
            $stmt->fetchAll()
        );
    }

    /**
     * Điểm tự tin trung bình của từng lần đo, cũ → mới.
     *
     * @return list<array{learner_id:string, group_id:int, phase:string, mean:float}>
     */
    public function confidenceMeans(): array
    {
        $rows = Database::connection()->query(
            'SELECT s.learner_id, s.group_id, s.phase, AVG(c.score) AS mean
             FROM assessment_sessions s
             JOIN confidence_ratings c ON c.session_id = s.id
             JOIN residential_groups g ON g.id = s.group_id AND g.is_pilot = 1
             JOIN accounts a ON a.id = s.learner_id AND a.active = 1
             GROUP BY s.id, s.learner_id, s.group_id, s.phase, s.created_at
             ORDER BY s.created_at, s.id'
        )->fetchAll();
        return array_map(
            static fn(array $r): array => ['learner_id' => $r['learner_id'], 'group_id' => (int) $r['group_id'], 'phase' => $r['phase'], 'mean' => (float) $r['mean']],
            $rows
        );
    }

    /**
     * Số học viên đang hoạt động theo tổ thí điểm và số thuộc nhóm yếu thế, tính theo SỐ NGƯỜI DUY NHẤT (mỗi hồ sơ một dòng):
     * người cao tuổi, người kém kỹ năng số (gồm thu nhập thấp, khuyết tật nhẹ), hoặc người thuộc nhóm ưu tiên 1 do
     * tự chọn khi vào hệ thống hay do tình nguyện viên, tổ dân phố ghi nhận trên phiếu giấy (priority_flag).
     * Một người thuộc nhiều nhóm cùng lúc vẫn chỉ được đếm một lần (chủ dự án chốt 03/12/2026).
     *
     * @return array<int, array{total:int, priority:int}> group_id → số liệu
     */
    public function coverage(): array
    {
        $rows = Database::connection()->query(
            "SELECT p.group_id, COUNT(*) AS total,
                    SUM(CASE WHEN p.priority_flag = 1 OR p.persona IN ('elder','low_digital') THEN 1 ELSE 0 END) AS priority
             FROM learner_profiles p
             JOIN residential_groups g ON g.id = p.group_id AND g.is_pilot = 1
             JOIN accounts a ON a.id = p.account_id AND a.active = 1
             GROUP BY p.group_id"
        )->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $out[(int) $r['group_id']] = ['total' => (int) $r['total'], 'priority' => (int) $r['priority']];
        }
        return $out;
    }

    public function setPilot(int $groupId, bool $pilot): void
    {
        Database::connection()->prepare('UPDATE residential_groups SET is_pilot = ? WHERE id = ?')->execute([$pilot ? 1 : 0, $groupId]);
    }

    /** @return list<array<string, mixed>> học viên của tổ, kèm số phiếu trước/sau, cho danh sách làm việc của TNV */
    public function groupLearners(int $groupId): array
    {
        $stmt = Database::connection()->prepare(
            "SELECT a.id, a.learner_code, a.full_name, a.phone, p.persona, p.birth_year_band, p.priority_flag,
                    SUM(CASE WHEN s.phase = 'pre' THEN 1 ELSE 0 END) AS pre_count,
                    SUM(CASE WHEN s.phase = 'post' THEN 1 ELSE 0 END) AS post_count
             FROM learner_profiles p
             JOIN accounts a ON a.id = p.account_id AND a.active = 1
             LEFT JOIN assessment_sessions s ON s.learner_id = a.id
             WHERE p.group_id = ?
             GROUP BY a.id, a.learner_code, a.full_name, a.phone, p.persona, p.birth_year_band, p.priority_flag
             ORDER BY a.learner_code"
        );
        $stmt->execute([$groupId]);
        return $stmt->fetchAll();
    }
}
