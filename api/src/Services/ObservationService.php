<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\CompetencyRepository;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\LearnerProfileRepository;
use SonTra\Repositories\ObservationRepository;
use SonTra\Repositories\PilotRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Phiếu quan sát trước–sau của tình nguyện viên (Giai đoạn 1): mức năng lực 0–3 theo 8 miền
 * (null = chưa đánh giá, Quy tắc 4.2) và thang tự tin 1–5. Idempotent theo clientId (Quy tắc 4.3).
 * Tình nguyện viên chỉ ghi cho học viên thuộc tổ được giao.
 */
final class ObservationService
{
    /** Các việc cơ bản hỏi mức tự tin (1 = rất không tự tin … 5 = rất tự tin). */
    public const CONFIDENCE_ITEMS = [
        'phone_basic' => 'Tự dùng điện thoại: gọi, nhắn tin, chỉnh cỡ chữ',
        'video_call' => 'Gọi video cho người thân',
        'scan_qr' => 'Quét mã QR để trả tiền',
        'spot_scam' => 'Nhận ra cuộc gọi, tin nhắn lừa đảo',
    ];

    public function __construct(
        private readonly ObservationRepository $observations,
        private readonly CompetencyRepository $competency,
        private readonly LearnerProfileRepository $profiles,
        private readonly GroupRepository $groups,
        private readonly AuditRepository $audit,
        private readonly PilotRepository $pilot,
    ) {
    }

    /** @return array{areas: list<array<string, mixed>>, levels: list<array<string, mixed>>, bundles: list<array<string, mixed>>, confidenceItems: array<string, string>} */
    public function framework(): array
    {
        return [
            'areas' => $this->competency->areas(),
            'levels' => array_map(static fn(array $l): array => ['level' => (int) $l['level']] + $l, $this->competency->levels()),
            'bundles' => $this->competency->bundles(),
            'confidenceItems' => self::CONFIDENCE_ITEMS,
        ];
    }

    /**
     * @param array<string, mixed> $input {learner, phase, levels: {M0..M7: 0..3|null}, confidence: {item: 1..5}, note?, clientId}
     * @return array{session: array<string, mixed>, created: bool}
     */
    public function record(array $staff, array $input): array
    {
        $profile = $this->managedProfile($staff, (string) ($input['learner'] ?? ''));
        $learnerId = $profile['account_id'];
        $clientId = is_string($input['clientId'] ?? null) && preg_match('/^[A-Za-z0-9-]{8,64}$/', $input['clientId']) === 1
            ? $input['clientId']
            : throw new HttpException(400, 'Thiếu mã phiếu (clientId).');
        $existing = $this->observations->findByClientId($learnerId, $clientId);
        if ($existing !== null) {
            return ['session' => $this->viewById($learnerId, (int) $existing['id']), 'created' => false];
        }
        $phase = $input['phase'] ?? null;
        if (!in_array($phase, ['pre', 'post'], true)) {
            throw new HttpException(400, 'Lần đo phải là "pre" (trước) hoặc "post" (sau).');
        }
        $levels = $this->validateLevels($input['levels'] ?? null);
        $confidence = $this->validateConfidence($input['confidence'] ?? null);
        if (array_filter($levels, static fn(?int $l): bool => $l !== null) === [] && $confidence === []) {
            throw new HttpException(400, 'Phiếu trống: cần ghi ít nhất một mức năng lực hoặc một câu tự tin.');
        }
        $id = $this->observations->insert([
            'learner_id' => $learnerId,
            'assessor_id' => $staff['id'],
            'group_id' => $profile['group_id'],
            'phase' => $phase,
            'client_id' => $clientId,
            'note' => Validator::optionalText($input['note'] ?? null, 1000),
            'created_at' => Clock::nowUtc(),
        ], $levels, $confidence);
        $this->audit->record($staff['id'], 'observation.create', $learnerId, ['phase' => $phase, 'sessionId' => $id]);
        return ['session' => $this->viewById($learnerId, $id), 'created' => true];
    }

    /** @return array<string, mixed> */
    private function viewById(string $learnerId, int $sessionId): array
    {
        foreach ($this->observations->forLearner($learnerId) as $s) {
            if ((int) $s['id'] === $sessionId) {
                return $this->view($s);
            }
        }
        throw new HttpException(404, 'Không tìm thấy phiếu.');
    }

    /**
     * Danh sách học viên của một tổ kèm số phiếu trước/sau (để TNV biết ai còn thiếu phiếu).
     *
     * @return list<array<string, mixed>>
     */
    public function groupLearners(array $staff, int $groupId): array
    {
        if (!in_array($staff['role'], ['admin', 'volunteer'], true)) {
            throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được xem danh sách học viên của tổ.');
        }
        if ($this->groups->find($groupId) === null || ($staff['role'] === 'volunteer' && !$this->groups->volunteerHasGroup($staff['id'], $groupId))) {
            throw new HttpException(404, 'Không tìm thấy tổ trong phạm vi bạn phụ trách.');
        }
        return array_map(static fn(array $l): array => [
            'id' => $l['id'],
            'code' => $l['learner_code'],
            'fullName' => $l['full_name'],
            'phone' => $l['phone'],
            'persona' => $l['persona'],
            'birthYearBand' => $l['birth_year_band'],
            'priority' => (int) $l['priority_flag'] === 1,
            'preCount' => (int) $l['pre_count'],
            'postCount' => (int) $l['post_count'],
        ], $this->pilot->groupLearners($groupId));
    }

    /** @return list<array<string, mixed>> các lần đo của một học viên trong phạm vi tổ của người xem */
    public function forLearner(array $staff, string $learnerId): array
    {
        $profile = $this->managedProfile($staff, $learnerId);
        return array_map([$this, 'view'], $this->observations->forLearner($profile['account_id']));
    }

    /** @return array<string, ?int> */
    private function validateLevels(mixed $raw): array
    {
        if (!is_array($raw)) {
            throw new HttpException(400, 'Thiếu mức năng lực theo miền.');
        }
        $levels = [];
        foreach ($raw as $area => $level) {
            if (!is_string($area) || !$this->competency->areaExists($area)) {
                throw new HttpException(400, 'Mã miền năng lực không hợp lệ: ' . (is_string($area) ? $area : '?'));
            }
            if ($level !== null && (!is_int($level) || $level < 0 || $level > 3)) {
                throw new HttpException(400, 'Mức năng lực phải là 0, 1, 2, 3 hoặc để trống (chưa đánh giá).');
            }
            $levels[$area] = $level;
        }
        return $levels;
    }

    /** @return array<string, int> */
    private function validateConfidence(mixed $raw): array
    {
        if ($raw === null || $raw === []) {
            return [];
        }
        if (!is_array($raw)) {
            throw new HttpException(400, 'Dữ liệu tự tin không hợp lệ.');
        }
        $out = [];
        foreach ($raw as $item => $score) {
            if (!is_string($item) || !isset(self::CONFIDENCE_ITEMS[$item])) {
                throw new HttpException(400, 'Câu hỏi tự tin không hợp lệ.');
            }
            if (!is_int($score) || $score < 1 || $score > 5) {
                throw new HttpException(400, 'Mức tự tin phải từ 1 đến 5.');
            }
            $out[$item] = $score;
        }
        return $out;
    }

    /** @return array<string, mixed> */
    private function managedProfile(array $staff, string $learnerId): array
    {
        if (!in_array($staff['role'], ['admin', 'volunteer'], true)) {
            throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được ghi phiếu quan sát.');
        }
        if ($staff['role'] === 'volunteer' && (int) $staff['must_change'] === 1) {
            throw new HttpException(403, 'Vui lòng đổi mật khẩu tạm trước khi ghi phiếu (Quy tắc 4.12).');
        }
        $profile = $this->profiles->find($learnerId);
        $allowed = $profile !== null && (
            $staff['role'] === 'admin'
            || ($profile['group_id'] !== null && $this->groups->volunteerHasGroup($staff['id'], (int) $profile['group_id']))
        );
        if (!$allowed) {
            throw new HttpException(404, 'Không tìm thấy học viên trong tổ bạn phụ trách.');
        }
        return $profile;
    }

    /** @param array<string, mixed> $s @return array<string, mixed> */
    private function view(array $s): array
    {
        return [
            'id' => (int) $s['id'],
            'learner' => $s['learner_id'],
            'phase' => $s['phase'],
            'clientId' => $s['client_id'],
            'note' => $s['note'],
            'createdAt' => Clock::toIso($s['created_at']),
            'levels' => array_map(static fn($v): ?int => $v === null ? null : (int) $v, $s['levels'] ?? []),
            'confidence' => array_map('intval', $s['confidence'] ?? []),
        ];
    }
}
