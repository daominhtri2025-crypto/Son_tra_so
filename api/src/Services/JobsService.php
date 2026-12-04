<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\LessonRepository;
use SonTra\Repositories\MaintenanceRepository;
use SonTra\Repositories\SettingsRepository;
use SonTra\Services\Portal\PortalSyncService;
use SonTra\Support\Clock;
use SonTra\Support\Env;
use SonTra\Support\HttpException;

/**
 * Tác vụ nền (Đ2) chạy được theo 3 cách, cùng một hàm run():
 *   1. Cron của cPanel: php api/bin/jobs.php
 *   2. POST /api/jobs/run kèm header X-Jobs-Token (= JOBS_TOKEN trong cấu hình, so sánh hằng thời gian)
 *   3. Trang quản trị tự gọi POST /api/admin/jobs/run-if-due khi lần chạy cuối đã quá 15 phút.
 * Khóa GET_LOCK bảo đảm hai tiến trình không cùng chạy.
 */
final class JobsService
{
    private const LOCK = 'sontra_jobs';
    private const LAST_RUN = 'jobs_last_run_at';
    private const DUE_AFTER_SECONDS = 900;
    private const TOKEN_MIN_LENGTH = 32;

    public function __construct(
        private readonly LessonRepository $lessons,
        private readonly SettingsRepository $settings,
        private readonly MaintenanceRepository $maintenance,
        private readonly PortalSyncService $portal,
    ) {
    }

    /** @return array{ran: bool, lastRunAt: ?string, results: array<string, int>} */
    public function run(string $trigger): array
    {
        if (!$this->maintenance->tryLock(self::LOCK)) {
            return ['ran' => false, 'lastRunAt' => Clock::toIso($this->settings->get(self::LAST_RUN)), 'results' => []];
        }
        try {
            $now = Clock::nowUtc();
            $dayAgo = Clock::inUtc('-1 day');
            $results = [
                'expiredSessions' => $this->maintenance->purgeSessions($now),
                'oldRateLimits' => $this->maintenance->purgeRateLimits($dayAgo),
                'oldPasswordResets' => $this->maintenance->purgePasswordResets($dayAgo),
                'lessonsDueForReview' => $this->lessons->markReviewDue($now),
                'oldChatQuestions' => $this->maintenance->purgeChatQuestions(Clock::inUtc('-90 days')),
                // Chỉ chạy khi bật PORTAL_SYNC_ENABLED và đã quá 6 giờ.
                'portalFeeds' => $this->portal->syncIfDue(),
            ];
            $this->settings->set(self::LAST_RUN, $now);
            $this->settings->set('jobs_last_trigger', $trigger);
            return ['ran' => true, 'lastRunAt' => Clock::toIso($now), 'results' => $results];
        } finally {
            $this->maintenance->releaseLock(self::LOCK);
        }
    }

    /** Gọi bằng token (dịch vụ cron trực tuyến). Chưa cấu hình JOBS_TOKEN (≥ 32 ký tự) thì endpoint coi như không có. */
    public function runWithToken(?string $token): array
    {
        $expected = Env::get('JOBS_TOKEN');
        if (strlen($expected) < self::TOKEN_MIN_LENGTH) {
            throw new HttpException(404, 'Không tìm thấy.');
        }
        if ($token === null || !hash_equals($expected, $token)) {
            throw new HttpException(403, 'Mã chạy tác vụ không đúng.');
        }
        return $this->run('token');
    }

    /** Trang quản trị gọi khi mở: chỉ chạy nếu lần chạy cuối đã quá 15 phút. */
    public function runIfDue(array $admin): array
    {
        if ($admin['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
        $last = $this->settings->get(self::LAST_RUN);
        if ($last !== null && strtotime($last . ' UTC') + self::DUE_AFTER_SECONDS > time()) {
            return ['ran' => false, 'lastRunAt' => Clock::toIso($last), 'results' => []];
        }
        return $this->run('admin');
    }
}
