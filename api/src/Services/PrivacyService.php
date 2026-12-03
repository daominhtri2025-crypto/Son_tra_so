<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\UserView;
use SonTra\Repositories\AssessmentRepository;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\ClassRepository;
use SonTra\Repositories\SupportRepository;
use SonTra\Repositories\LearnerProfileRepository;
use SonTra\Repositories\LoginCardRepository;
use SonTra\Repositories\ObservationRepository;
use SonTra\Repositories\ProgressRepository;
use SonTra\Repositories\SessionRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Support\Clock;
use SonTra\Support\Database;
use SonTra\Support\HttpException;

/**
 * B10 — Quyền của người học với dữ liệu của mình: xem/tải toàn bộ dữ liệu và xóa tài khoản.
 * Xóa = xóa ngay dữ liệu định danh (tên, email, SĐT, thẻ, PIN, phiên) và ghi chú tự do;
 * tiến độ và điểm quan sát được giữ dưới mã ẩn danh để số liệu tổng hợp của phường không sai lệch.
 */
final class PrivacyService
{
    /** Người học phải gõ đúng cụm này để xác nhận xóa (chấp nhận có hoặc không dấu). */
    private const CONFIRM_WORDS = ['XÓA', 'XOA'];

    public function __construct(
        private readonly UserRepository $users,
        private readonly LearnerProfileRepository $profiles,
        private readonly LoginCardRepository $cards,
        private readonly SessionRepository $sessions,
        private readonly ProgressRepository $progress,
        private readonly AssessmentRepository $assessments,
        private readonly AuditRepository $audit,
        private readonly SupportRepository $support,
        private readonly ClassRepository $classes,
        private readonly ObservationRepository $observations,
    ) {
    }

    /** @return array<string, mixed> mọi dữ liệu hệ thống đang giữ về tài khoản này */
    public function export(array $account): array
    {
        $profile = $this->profiles->find($account['id']);
        return [
            'exportedAt' => Clock::toIso(Clock::nowUtc()),
            'account' => UserView::context($account) + [
                'createdAt' => Clock::toIso($account['created_at']),
                'privacyConsentAt' => Clock::toIso($account['privacy_consent_at'] ?? null),
            ],
            'profile' => $profile === null ? null : [
                'groupName' => $profile['group_name'],
                'pinUpdatedAt' => Clock::toIso($profile['pin_updated_at']),
            ],
            'loginCards' => array_map(static fn(array $c): array => [
                'createdAt' => Clock::toIso($c['created_at']),
                'lastUsedAt' => Clock::toIso($c['last_used_at']),
                'revokedAt' => Clock::toIso($c['revoked_at']),
            ], $this->cards->forAccount($account['id'])),
            'progress' => array_map(static fn(array $p): array => [
                'lesson' => (int) $p['lesson_no'],
                'read' => (int) $p['is_read'],
                'done' => (int) $p['is_done'],
                'score' => (int) $p['score'],
                'completedAt' => Clock::toIso($p['completed_at']),
            ], $this->progress->forLearner($account['id'])),
            'assessments' => array_map(static fn(array $a): array => [
                'phase' => $a['phase'],
                'scores' => [$a['task1'], $a['task2'], $a['task3'], $a['task4'], $a['task5']],
                'location' => $a['location'],
                'notes' => $a['notes'],
                'createdAt' => Clock::toIso($a['created_at']),
            ], $this->assessments->forLearner($account['id'])),
            'observations' => array_map(static fn(array $s): array => [
                'phase' => $s['phase'],
                'levels' => array_map(static fn($v): ?int => $v === null ? null : (int) $v, $s['levels']),
                'confidence' => array_map('intval', $s['confidence']),
                'note' => $s['note'],
                'createdAt' => Clock::toIso($s['created_at']),
            ], $this->observations->forLearner($account['id'])),
            'supportRequests' => array_map(static fn(array $r): array => [
                'topic' => $r['topic'],
                'phone' => $r['phone'],
                'status' => $r['status'],
                'createdAt' => Clock::toIso($r['created_at']),
            ], $this->support->requestsForAccount($account['id'])),
            'classes' => array_map(static fn(array $c): array => [
                'title' => $c['title'],
                'startsAt' => Clock::toIso($c['starts_at']),
                'attended' => (int) $c['attended'] === 1,
            ], $this->classes->registrationsForAccount($account['id'])),
            'history' => array_map(static fn(array $h): array => [
                'action' => $h['action'],
                'at' => Clock::toIso($h['created_at']),
            ], $this->audit->forTarget($account['id'])),
        ];
    }

    public function deleteAccount(array $account, mixed $confirm): void
    {
        if ($account['role'] !== 'learner') {
            throw new HttpException(403, 'Tài khoản cán bộ, tình nguyện viên do Quản trị viên xử lý.');
        }
        $word = is_string($confirm) ? mb_strtoupper(trim($confirm), 'UTF-8') : '';
        if (!in_array($word, self::CONFIRM_WORDS, true)) {
            throw new HttpException(400, 'Để xác nhận, vui lòng gõ chữ XÓA vào ô xác nhận.');
        }
        Database::transaction(function () use ($account): void {
            $this->cards->deleteForAccount($account['id']);
            $this->profiles->delete($account['id']);
            $this->assessments->clearFreeText($account['id']);
            $this->observations->clearNotesForLearner($account['id']);
            $this->support->anonymizeForAccount($account['id']);
            $this->classes->anonymizeForAccount($account['id']);
            $this->users->anonymize($account['id']);
            $this->sessions->deleteForAccount($account['id']);
            $this->audit->record($account['id'], 'account.delete', $account['id']);
        });
    }
}
