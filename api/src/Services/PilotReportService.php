<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\PrivacyGuard;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\PilotRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;

/**
 * Bảng chỉ số quyết định mở rộng Giai đoạn 1 tại tổ thí điểm. Mọi số liệu đi qua PrivacyGuard (ẩn nhóm < 5 người):
 *  (a) tỷ lệ người học đạt mức ≥ 1 ở gói "An toàn số tối thiểu" (miền M5, lần đo mới nhất); chỉ tiêu ≥ 70%.
 *  (b) tỷ lệ người học tăng tự tin ≥ 1 bậc giữa lần đo trước và sau (điểm trung bình thang 1–5); chỉ tiêu ≥ 60%.
 *  (c) tỷ lệ người tham gia thuộc nhóm yếu thế (cao tuổi, kém công nghệ, hoặc tự khai ưu tiên); chỉ tiêu ≥ 60%.
 */
final class PilotReportService
{
    private const SAFETY_AREA = 'M5';
    private const TARGETS = ['a' => 70.0, 'b' => 60.0, 'c' => 60.0];
    private const CONFIDENCE_GAIN = 1.0;

    public function __construct(
        private readonly PilotRepository $pilot,
        private readonly GroupRepository $groups,
        private readonly AuditRepository $audit,
    ) {
    }

    /** @return array<string, mixed> */
    public function metrics(array $admin): array
    {
        $this->assertAdmin($admin);
        $groups = $this->pilot->pilotGroups();
        $groupIds = array_column($groups, 'id');

        // (a) lần đo M5 mới nhất của mỗi học viên
        $latest = [];
        foreach ($this->pilot->areaLevels(self::SAFETY_AREA) as $row) {
            $latest[$row['learner_id']] = $row;
        }
        $a = $this->tally($groupIds, array_map(static fn(array $r): array => ['group_id' => $r['group_id'], 'hit' => $r['level'] >= 1], array_values($latest)));

        // (b) học viên có cả lần đo tự tin trước và sau: lấy lần mới nhất của mỗi pha
        $byLearner = [];
        foreach ($this->pilot->confidenceMeans() as $row) {
            $byLearner[$row['learner_id']]['group_id'] = $row['group_id'];
            $byLearner[$row['learner_id']][$row['phase']] = $row['mean'];
        }
        $paired = array_values(array_filter($byLearner, static fn(array $l): bool => isset($l['pre'], $l['post'])));
        $gains = array_map(static fn(array $l): float => $l['post'] - $l['pre'], $paired);
        $b = $this->tally($groupIds, array_map(
            fn(array $l): array => ['group_id' => $l['group_id'], 'hit' => ($l['post'] - $l['pre']) >= self::CONFIDENCE_GAIN],
            $paired
        ));
        $meanGain = $gains === [] ? null : round(array_sum($gains) / count($gains), 2);

        // (c) độ phủ nhóm yếu thế theo tổ
        $coverage = $this->pilot->coverage();
        $cCells = [];
        $cTotal = ['numerator' => 0, 'denominator' => 0];
        foreach ($groupIds as $id) {
            $row = $coverage[$id] ?? ['total' => 0, 'priority' => 0];
            $cCells[$id] = ['numerator' => $row['priority'], 'denominator' => $row['total']];
            $cTotal['numerator'] += $row['priority'];
            $cTotal['denominator'] += $row['total'];
        }
        $c = ['groups' => $cCells, 'total' => $cTotal];

        $this->audit->record($admin['id'], 'metrics.view', null, ['report' => 'pilot']);

        return [
            'generatedAt' => Clock::toIso(Clock::nowUtc()),
            'threshold' => PrivacyGuard::K,
            'groups' => array_map(static fn(array $g): array => ['id' => $g['id'], 'name' => $g['name']], $groups),
            'metrics' => [
                'a' => $this->present('a', 'Đạt mức ≥ 1 ở gói "An toàn số tối thiểu"', $a, $groups, null),
                'b' => $this->present('b', 'Tăng tự tin ≥ 1 bậc giữa trước và sau', $b, $groups, ['meanGain' => $this->hideSmall($meanGain, count($paired))]),
                'c' => $this->present('c', 'Người tham gia thuộc nhóm yếu thế', $c, $groups, null),
            ],
        ];
    }

    public function setPilot(array $admin, int $groupId, mixed $pilot): array
    {
        $this->assertAdmin($admin);
        if ($this->groups->find($groupId) === null) {
            throw new HttpException(404, 'Tổ dân phố không tồn tại.');
        }
        if (!is_bool($pilot)) {
            throw new HttpException(400, 'Giá trị "thí điểm" phải là true hoặc false.');
        }
        $this->pilot->setPilot($groupId, $pilot);
        $this->audit->record($admin['id'], 'group.pilot', (string) $groupId, ['pilot' => $pilot]);
        return ['id' => $groupId, 'isPilot' => $pilot];
    }

    /**
     * @param list<int> $groupIds
     * @param list<array{group_id:int, hit:bool}> $rows
     * @return array{groups: array<int, array{numerator:int, denominator:int}>, total: array{numerator:int, denominator:int}}
     */
    private function tally(array $groupIds, array $rows): array
    {
        $cells = array_fill_keys($groupIds, ['numerator' => 0, 'denominator' => 0]);
        $total = ['numerator' => 0, 'denominator' => 0];
        foreach ($rows as $r) {
            if (!isset($cells[$r['group_id']])) {
                continue;
            }
            $cells[$r['group_id']]['denominator']++;
            $total['denominator']++;
            if ($r['hit']) {
                $cells[$r['group_id']]['numerator']++;
                $total['numerator']++;
            }
        }
        return ['groups' => $cells, 'total' => $total];
    }

    /**
     * @param array{groups: array<int, array{numerator:int, denominator:int}>, total: array{numerator:int, denominator:int}} $data
     * @param list<array{id:int, name:string}> $groups
     * @param array<string, mixed>|null $extra
     * @return array<string, mixed>
     */
    private function present(string $code, string $label, array $data, array $groups, ?array $extra): array
    {
        $guarded = PrivacyGuard::apply($data['groups']);
        $totalGuard = PrivacyGuard::apply(['total' => $data['total']])['total'];
        $rows = [];
        foreach ($groups as $g) {
            $cell = $guarded[$g['id']];
            $rows[] = [
                'groupId' => $g['id'],
                'groupName' => $g['name'],
                'suppressed' => $cell['suppressed'],
                'display' => $cell['suppressed'] ? '< ' . PrivacyGuard::K : null,
                'numerator' => $cell['numerator'] === null ? null : (int) $cell['numerator'],
                'denominator' => $cell['denominator'],
                'percent' => $cell['suppressed'] ? null : PrivacyGuard::percent($cell['numerator'], $cell['denominator']),
            ];
        }
        $totalPercent = $totalGuard['suppressed'] ? null : PrivacyGuard::percent($totalGuard['numerator'], $totalGuard['denominator']);
        return [
            'code' => $code,
            'label' => $label,
            'target' => self::TARGETS[$code],
            'total' => [
                'suppressed' => $totalGuard['suppressed'],
                'display' => $totalGuard['suppressed'] ? '< ' . PrivacyGuard::K : null,
                'numerator' => $totalGuard['numerator'] === null ? null : (int) $totalGuard['numerator'],
                'denominator' => $totalGuard['denominator'],
                'percent' => $totalPercent,
                'meetsTarget' => $totalPercent === null ? null : $totalPercent >= self::TARGETS[$code],
            ],
            'groups' => $rows,
        ] + ($extra ?? []);
    }

    private function hideSmall(?float $value, int $n): ?float
    {
        return $n < PrivacyGuard::K ? null : $value;
    }

    private function assertAdmin(array $account): void
    {
        if ($account['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên (điều phối) được xem bảng chỉ số.');
        }
    }
}
