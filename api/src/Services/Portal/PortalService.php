<?php

declare(strict_types=1);

namespace SonTra\Services\Portal;

use SonTra\Repositories\PortalRepository;
use SonTra\Repositories\SettingsRepository;
use SonTra\Support\Clock;
use SonTra\Support\Env;
use SonTra\Support\HttpException;

/** Đọc bộ đệm cho trang công khai, và phần quản trị: trạng thái, lấy dữ liệu ngay, ẩn số di động. */
final class PortalService
{
    private const SHOW_PHONES = 'directory_show_phones';

    public function __construct(
        private readonly PortalRepository $snapshots,
        private readonly SettingsRepository $settings,
        private readonly PortalSyncService $sync,
    ) {
    }

    public function schedule(): array
    {
        return $this->snapshot(PortalFeed::Schedule, 'items');
    }

    /** Khi quản trị tắt hiện số, máy chủ không gửi số điện thoại đi. */
    public function directory(): array
    {
        $result = $this->snapshot(PortalFeed::Directory, 'groups');
        $show = $this->showPhones();
        if (!$show) {
            foreach ($result['groups'] as &$group) {
                foreach ($group['people'] as &$person) {
                    unset($person['phone']);
                }
            }
            unset($group, $person);
        }
        return $result + ['showPhones' => $show];
    }

    public function status(array $admin): array
    {
        $this->assertAdmin($admin);
        $feeds = array_map(function (PortalFeed $feed): array {
            $row = $this->snapshots->find($feed->value);
            return [
                'feed' => $feed->value,
                'label' => $feed->label(),
                'sourceUrl' => $feed->sourceUrl(),
                'count' => (int) ($row['item_count'] ?? 0),
                'fetchedAt' => Clock::toIso($row['fetched_at'] ?? null),
                'attemptedAt' => Clock::toIso($row['attempted_at'] ?? null),
                'lastError' => $row['last_error'] ?? null,
            ];
        }, PortalFeed::cases());
        return [
            'feeds' => $feeds,
            'showPhones' => $this->showPhones(),
            'backgroundEnabled' => Env::bool('PORTAL_SYNC_ENABLED', false),
        ];
    }

    /** @param mixed $feed "all" hoặc tên một nguồn */
    public function syncNow(array $admin, mixed $feed): array
    {
        $this->assertAdmin($admin);
        $one = is_string($feed) ? PortalFeed::tryFrom($feed) : null;
        if ($one === null && $feed !== 'all') {
            throw new HttpException(400, 'Nguồn không hợp lệ.');
        }
        $results = $this->sync->sync($one === null ? PortalFeed::cases() : [$one]);
        return ['results' => $results] + $this->status($admin);
    }

    public function setShowPhones(array $admin, mixed $show): array
    {
        $this->assertAdmin($admin);
        if (!is_bool($show)) {
            throw new HttpException(400, 'Thiếu lựa chọn hiện hoặc ẩn số điện thoại.');
        }
        $this->settings->set(self::SHOW_PHONES, $show ? '1' : '0');
        return $this->status($admin);
    }

    private function showPhones(): bool
    {
        return $this->settings->get(self::SHOW_PHONES) !== '0';
    }

    private function snapshot(PortalFeed $feed, string $key): array
    {
        $row = $this->snapshots->find($feed->value);
        $data = isset($row['data_json']) ? json_decode($row['data_json'], true) : null;
        return [
            'sourceUrl' => $feed->sourceUrl(),
            'fetchedAt' => Clock::toIso($row['fetched_at'] ?? null),
            // true: lần lấy gần nhất lỗi, đang hiện bản cũ.
            'stale' => ($row['last_error'] ?? null) !== null,
            $key => is_array($data) ? $data : [],
        ];
    }

    private function assertAdmin(array $account): void
    {
        if (($account['role'] ?? '') !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
    }
}
