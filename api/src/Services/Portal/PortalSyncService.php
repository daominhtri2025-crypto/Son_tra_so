<?php

declare(strict_types=1);

namespace SonTra\Services\Portal;

use RuntimeException;
use SonTra\Repositories\MaintenanceRepository;
use SonTra\Repositories\NewsRepository;
use SonTra\Repositories\PortalRepository;
use SonTra\Services\MediaService;
use SonTra\Support\Clock;
use SonTra\Support\Env;
use SonTra\Support\HttpException;
use SonTra\Support\PageFetcher;
use Throwable;

/**
 * Lấy dữ liệu từ cổng phường vào bộ đệm. Chạy theo yêu cầu của Quản trị viên, bằng dòng lệnh,
 * hoặc trong tác vụ nền khi PORTAL_SYNC_ENABLED=true (mỗi nguồn tối đa một lần mỗi 6 giờ).
 */
final class PortalSyncService
{
    private const LOCK = 'sontra_portal';
    private const INTERVAL_SECONDS = 6 * 3600;
    private const MAX_PAGE_BYTES = 2 * 1024 * 1024;
    private const MAX_SCHEDULE = 10;
    private const MAX_NEWS = 8;
    private const MAX_GALLERY = 3;
    private const MAX_REPAIR_OLDER = 8;
    private const AUTHOR = 'UBND phường Sơn Trà';

    public function __construct(
        private readonly PageFetcher $fetcher,
        private readonly SontraParser $parser,
        private readonly PortalImageStore $images,
        private readonly PortalRepository $snapshots,
        private readonly NewsRepository $news,
        private readonly MaintenanceRepository $maintenance,
    ) {
    }

    /**
     * @param list<PortalFeed> $feeds
     * @return list<array{feed:string, label:string, ok:bool, count:int, added:int, message:string}>
     */
    public function sync(array $feeds): array
    {
        if (!$this->maintenance->tryLock(self::LOCK)) {
            throw new HttpException(409, 'Đang có một lượt lấy dữ liệu khác chạy. Vui lòng đợi một lát.');
        }
        try {
            if (function_exists('set_time_limit')) {
                @set_time_limit(180);
            }
            return array_map(fn(PortalFeed $feed): array => $this->syncOne($feed), $feeds);
        } finally {
            $this->maintenance->releaseLock(self::LOCK);
        }
    }

    /** Dành cho tác vụ nền: trả về số nguồn đã lấy thành công. */
    public function syncIfDue(): int
    {
        if (!Env::bool('PORTAL_SYNC_ENABLED', false)) {
            return 0;
        }
        $due = array_values(array_filter(PortalFeed::cases(), function (PortalFeed $feed): bool {
            $last = $this->snapshots->find($feed->value)['attempted_at'] ?? null;
            return $last === null || strtotime($last . ' UTC') + self::INTERVAL_SECONDS <= time();
        }));
        if ($due === []) {
            return 0;
        }
        try {
            return count(array_filter($this->sync($due), static fn(array $r): bool => $r['ok']));
        } catch (HttpException) {
            return 0;
        }
    }

    /** @return array{feed:string, label:string, ok:bool, count:int, added:int, message:string} */
    private function syncOne(PortalFeed $feed): array
    {
        $result = ['feed' => $feed->value, 'label' => $feed->label()];
        try {
            [$data, $count, $added, $message] = match ($feed) {
                PortalFeed::Schedule => $this->schedule(),
                PortalFeed::Directory => $this->directory(),
                PortalFeed::News => $this->featuredNews(),
            };
            $json = $data === null ? null : json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
            $this->snapshots->saveSuccess($feed->value, $feed->sourceUrl(), $json, $count, Clock::nowUtc());
            return $result + ['ok' => true, 'count' => $count, 'added' => $added, 'message' => $message];
        } catch (Throwable $e) {
            error_log("[portal-sync] {$feed->value}: " . $e->getMessage());
            // Chỉ lỗi do chính ứng dụng đặt ra mới đủ rõ để hiện cho quản trị.
            $reason = $e instanceof RuntimeException && !$e instanceof \PDOException ? $e->getMessage() : 'Lỗi khi xử lý dữ liệu nguồn.';
            $this->snapshots->saveFailure($feed->value, $feed->sourceUrl(), $reason, Clock::nowUtc());
            return $result + ['ok' => false, 'count' => 0, 'added' => 0, 'message' => $reason . ' Dữ liệu cũ được giữ nguyên.'];
        }
    }

    private function page(string $url): string
    {
        return $this->fetcher->get($url, self::MAX_PAGE_BYTES);
    }

    /** @return array{0:list<array<string,mixed>>, 1:int, 2:int, 3:string} */
    private function schedule(): array
    {
        $feed = PortalFeed::Schedule;
        $items = array_slice($this->parser->schedule($this->page($feed->sourceUrl())), 0, self::MAX_SCHEDULE);
        if ($items === []) {
            throw new RuntimeException('Không đọc được mục lịch nào (cổng có thể đã đổi bố cục).');
        }
        $known = array_column($this->cached($feed), 'fileUrl', 'url');
        $added = 0;
        foreach ($items as &$item) {
            if (!array_key_exists($item['url'], $known)) {
                $added++;
            }
            // Tệp đính kèm đã biết thì không tải lại bài.
            $item['fileUrl'] = $known[$item['url']] ?? $this->tryAttachment($item['url']);
        }
        unset($item);
        return [$items, count($items), $added, sprintf('Đã lấy %d lịch, %d lịch mới.', count($items), $added)];
    }

    private function tryAttachment(string $url): ?string
    {
        try {
            return $this->parser->attachment($this->page($url));
        } catch (RuntimeException) {
            return null; // Vẫn còn liên kết bài gốc.
        }
    }

    /** @return array{0:list<array<string,mixed>>, 1:int, 2:int, 3:string} */
    private function directory(): array
    {
        $groups = $this->parser->directory($this->page(PortalFeed::Directory->sourceUrl()));
        $people = array_sum(array_map(static fn(array $g): int => count($g['people']), $groups));
        if ($people === 0) {
            throw new RuntimeException('Không đọc được danh bạ (cổng có thể đã đổi bố cục).');
        }
        return [$groups, $people, 0, sprintf('Đã lấy %d người trong %d đơn vị.', $people, count($groups))];
    }

    /**
     * Tin đã có (kể cả tin quản trị đã ẩn) được giữ nguyên nội dung và trạng thái ẩn/hiện.
     * Tin Quản trị đã tự sửa ảnh (images_edited_at) thì không đụng tới ảnh.
     * Riêng ảnh các tin còn lại: tin nào có ảnh mà tệp không còn trên máy chủ (mất khi deploy, chuyển host, nhập CSDL từ máy khác)
     * thì được tải lại từ bài gốc. Tên tệp ảnh suy ra từ địa chỉ ảnh gốc nên tải lại cho đúng tên cũ.
     *
     * @return array{0:null, 1:int, 2:int, 3:string}
     */
    private function featuredNews(): array
    {
        $items = array_slice($this->parser->featured($this->page(PortalFeed::News->sourceUrl())), 0, self::MAX_NEWS);
        if ($items === []) {
            throw new RuntimeException('Không đọc được khung tin nổi bật (cổng có thể đã đổi bố cục).');
        }
        $added = 0;
        $failed = 0;
        $repaired = 0;
        $seen = [];
        foreach ($items as $item) {
            $hash = hash('sha256', $item['url']);
            $seen[$hash] = true;
            $existing = $this->news->findBySourceHash($hash);
            try {
                if ($existing !== null) {
                    $repaired += $this->repairImages($existing, $item['imageUrl']) ? 1 : 0;
                    continue;
                }
                $this->addArticle($item, $hash);
                $added++;
            } catch (RuntimeException $e) {
                error_log('[portal-sync] news: ' . $e->getMessage());
                if ($existing === null) {
                    $failed++;
                }
            }
        }
        if ($failed === count($items)) {
            throw new RuntimeException('Không mở được bài nào trong khung tin nổi bật.');
        }
        // Tin cũ đã rời khung tin nổi bật nhưng vẫn hiển thị trên trang Bản tin.
        $repaired += $this->repairOlder($seen);
        $message = sprintf('Đã đọc %d tin nổi bật, thêm %d tin mới.', count($items), $added)
            . ($failed > 0 ? " {$failed} bài chưa mở được." : '')
            . ($repaired > 0 ? " Đã tải lại ảnh bị thiếu cho {$repaired} tin." : '');
        return [null, count($items), $added, $message];
    }

    /** @param array{title:string, url:string, imageUrl:?string} $item */
    private function addArticle(array $item, string $hash): void
    {
        $article = $this->parser->article($this->page($item['url']));
        $stored = $this->importImages([$item['imageUrl'], ...$article['images']]);
        $now = Clock::nowUtc();
        // Cổng chỉ ghi ngày: đặt 12 giờ trưa Việt Nam để không lệch ngày khi đổi múi giờ.
        $published = $article['date'] === null ? $now : $article['date'] . ' 05:00:00';
        $gallery = array_slice($stored, 1);
        $this->news->insert([
            'title' => mb_substr($item['title'], 0, 500),
            'summary' => $article['summary'] !== '' ? $article['summary'] : $item['title'],
            'content' => null,
            'source_url' => $item['url'],
            'source_hash' => $hash,
            'image_url' => $stored[0] ?? null,
            'gallery_json' => $gallery === [] ? null : json_encode($gallery, JSON_UNESCAPED_SLASHES),
            'source' => 'sontra_gov',
            'hidden' => 0,
            'published_at' => $published,
            'created_by' => self::AUTHOR,
            'crawled_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    /**
     * @param list<?string> $urls địa chỉ ảnh gốc theo thứ tự ưu tiên (ảnh đại diện trước)
     * @return list<string> đường dẫn công khai của các ảnh đã lưu
     */
    private function importImages(array $urls): array
    {
        $stored = [];
        foreach (array_slice(array_values(array_unique(array_filter($urls))), 0, 1 + self::MAX_GALLERY) as $url) {
            $path = $this->images->import($url);
            if ($path !== null) {
                $stored[] = $path;
            }
        }
        return $stored;
    }

    /**
     * Tải lại ảnh của một tin đã có khi tệp ảnh không còn trên máy chủ. Trả về true nếu đã cập nhật.
     *
     * @param array<string, mixed> $row
     */
    private function repairImages(array $row, ?string $listingImage): bool
    {
        if (($row['images_edited_at'] ?? null) !== null) {
            return false; // Ảnh do Quản trị chọn: không ghi đè.
        }
        $gallery = json_decode((string) ($row['gallery_json'] ?? ''), true);
        $paths = array_values(array_filter(
            [$row['image_url'] ?? null, ...(is_array($gallery) ? $gallery : [])],
            static fn($p): bool => is_string($p) && $p !== ''
        ));
        $missing = array_filter($paths, static fn(string $p): bool => MediaService::isMissing($p));
        if ($missing === [] || !is_string($row['source_url'] ?? null) || $row['source_url'] === '') {
            return false;
        }
        $article = $this->parser->article($this->page($row['source_url']));
        $stored = $this->importImages([$listingImage, ...$article['images']]);
        if ($stored === []) {
            return false; // Có thể nguồn ảnh tạm lỗi: giữ nguyên CSDL để lượt sau thử lại.
        }
        // Ảnh tải lại đứng trước, rồi đến ảnh cũ còn tệp; bỏ hẳn đường dẫn không còn tệp.
        $kept = array_filter($paths, static fn(string $p): bool => !MediaService::isMissing($p));
        $final = array_slice(array_values(array_unique([...$stored, ...$kept])), 0, 1 + self::MAX_GALLERY);
        $image = $final[0] ?? null;
        $rest = array_slice($final, 1);
        $json = $rest === [] ? null : json_encode($rest, JSON_UNESCAPED_SLASHES);
        if ($image === ($row['image_url'] ?? null) && $json === ($row['gallery_json'] ?? null)) {
            // Cùng tên tệp như cũ: tệp đã được ghi lại, CSDL không cần đổi.
            return true;
        }
        $this->news->updateImages((int) $row['id'], $image, $json);
        return true;
    }

    /** @param array<string, true> $seen tin đã xử lý trong khung tin nổi bật */
    private function repairOlder(array $seen): int
    {
        $repaired = 0;
        $attempts = 0;
        foreach ($this->news->listBySource('sontra_gov') as $row) {
            if (isset($seen[(string) $row['source_hash']]) || ($row['images_edited_at'] ?? null) !== null) {
                continue;
            }
            if ($attempts >= self::MAX_REPAIR_OLDER) {
                break; // Giới hạn thời gian mỗi lượt; lượt sau làm tiếp.
            }
            $gallery = json_decode((string) ($row['gallery_json'] ?? ''), true);
            $paths = array_filter([$row['image_url'] ?? null, ...(is_array($gallery) ? $gallery : [])], 'is_string');
            if (array_filter($paths, static fn(string $p): bool => MediaService::isMissing($p)) === []) {
                continue;
            }
            $attempts++;
            try {
                $repaired += $this->repairImages($row, null) ? 1 : 0;
            } catch (RuntimeException $e) {
                error_log('[portal-sync] news repair: ' . $e->getMessage());
            }
        }
        return $repaired;
    }

    /** @return list<array<string, mixed>> */
    private function cached(PortalFeed $feed): array
    {
        $json = $this->snapshots->find($feed->value)['data_json'] ?? null;
        $data = $json === null ? null : json_decode($json, true);
        return is_array($data) ? $data : [];
    }
}
