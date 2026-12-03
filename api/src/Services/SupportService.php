<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\Phone;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Repositories\RateLimitRepository;
use SonTra\Repositories\SettingsRepository;
use SonTra\Repositories\SupportRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Hỗ trợ Đợt 1 (B7): nút "Gọi hỗ trợ" hiện số của ca đang trực (hoặc số chung của phường),
 * "Nhờ người gọi lại" xếp vào hàng đợi của tình nguyện viên theo tổ dân phố.
 */
final class SupportService
{
    private const PHONE_SETTING = 'support_phone';
    private const REQUEST_LIMIT = 10;      // mỗi địa chỉ IP
    private const REQUEST_WINDOW = 3600;   // trong 1 giờ
    private const STATUSES = ['new', 'assigned', 'contacted', 'resolved', 'unreachable', 'closed'];

    public function __construct(
        private readonly SupportRepository $support,
        private readonly SettingsRepository $settings,
        private readonly GroupRepository $groups,
        private readonly LessonRepository $lessons,
        private readonly UserRepository $users,
        private readonly RateLimitRepository $limits,
    ) {
    }

    /** @return array{phone: ?string, onShift: bool} số để nút "Gọi hỗ trợ" gọi tới (công khai) */
    public function info(): array
    {
        $shift = $this->support->currentShift(Clock::nowUtc());
        if ($shift !== null) {
            return ['phone' => $shift['phone_display'], 'onShift' => true];
        }
        return ['phone' => $this->settings->get(self::PHONE_SETTING), 'onShift' => false];
    }

    /** Danh sách tổ dân phố công khai (chỉ tên) để người dân chọn khi nhờ gọi lại. @return list<array{id:int, name:string}> */
    public function publicGroups(): array
    {
        return array_map(static fn(array $g): array => ['id' => (int) $g['id'], 'name' => $g['name']], $this->groups->all());
    }

    /**
     * Người dân (khách hoặc đã đăng nhập) nhờ gọi lại. Idempotent theo clientId: gửi lại khi mạng chập chờn không tạo trùng.
     *
     * @param array<string, mixed> $input {fullName, phone, groupId?, lessonNo?, topic, consent, clientId}
     * @return array{request: array<string, mixed>, created: bool}
     */
    public function createRequest(?array $account, array $input, string $ip): array
    {
        $clientId = is_string($input['clientId'] ?? null) && preg_match('/^[A-Za-z0-9-]{8,64}$/', $input['clientId']) === 1
            ? $input['clientId']
            : throw new HttpException(400, 'Thiếu mã yêu cầu (clientId).');
        $existing = $this->support->findRequestByClientId($clientId);
        if ($existing !== null) {
            return ['request' => $this->publicView($existing), 'created' => false];
        }
        if ($this->limits->hit('support:ip:' . $ip, self::REQUEST_WINDOW) > self::REQUEST_LIMIT) {
            throw new HttpException(429, 'Bác đã gửi nhiều yêu cầu. Tình nguyện viên sẽ gọi lại sớm, bác chờ một chút nhé.');
        }
        if (($input['consent'] ?? false) !== true) {
            throw new HttpException(400, 'Vui lòng đồng ý để tình nguyện viên dùng số điện thoại này gọi lại cho bác.');
        }
        $groupId = Validator::nullableInt($input['groupId'] ?? null, 'Tổ dân phố', 1, PHP_INT_MAX);
        if ($groupId !== null && $this->groups->find($groupId) === null) {
            throw new HttpException(404, 'Tổ dân phố không tồn tại.');
        }
        $lessonNo = Validator::nullableInt($input['lessonNo'] ?? null, 'Bài học', 0, PHP_INT_MAX);
        if ($lessonNo !== null && $this->lessons->find($lessonNo) === null) {
            $lessonNo = null;
        }
        $id = $this->support->insertRequest([
            'account_id' => $account['id'] ?? null,
            'full_name' => Validator::text($input['fullName'] ?? null, 'Họ tên', 2, 200),
            'phone' => Phone::normalize($input['phone'] ?? null),
            'group_id' => $groupId,
            'lesson_no' => $lessonNo,
            'topic' => Validator::text($input['topic'] ?? null, 'Nội dung cần hỗ trợ', 3, 500),
            'channel' => 'web',
            'status' => 'new',
            'client_id' => $clientId,
            'created_at' => Clock::nowUtc(),
        ]);
        return ['request' => $this->publicView($this->support->findRequest($id)), 'created' => true];
    }

    /** Hàng đợi đang mở: quản trị thấy tất cả; TNV thấy tổ mình và yêu cầu chưa rõ tổ. @return list<array<string, mixed>> */
    public function queue(array $staff): array
    {
        return array_map([$this, 'staffView'], $this->support->openQueue($this->scope($staff)));
    }

    /** @param array<string, mixed> $input {status, note?} */
    public function updateRequest(array $staff, int $id, array $input): array
    {
        $request = $this->support->findRequest($id);
        $scope = $this->scope($staff);
        if ($request === null || ($scope !== null && $request['group_id'] !== null && !in_array((int) $request['group_id'], $scope, true))) {
            throw new HttpException(404, 'Không tìm thấy yêu cầu hỗ trợ.');
        }
        $status = $input['status'] ?? null;
        if (!in_array($status, self::STATUSES, true)) {
            throw new HttpException(400, 'Trạng thái không hợp lệ.');
        }
        $now = Clock::nowUtc();
        $fields = ['status' => $status, 'note' => Validator::optionalText($input['note'] ?? null, 2000) ?? $request['note']];
        if ($request['assigned_to'] === null || $status === 'assigned') {
            $fields['assigned_to'] = $staff['id'];
        }
        if (in_array($status, ['contacted', 'resolved', 'unreachable'], true) && $request['first_contact_at'] === null) {
            $fields['first_contact_at'] = $now;
        }
        if (in_array($status, ['resolved', 'closed'], true) && $request['resolved_at'] === null) {
            $fields['resolved_at'] = $now;
        }
        $this->support->updateRequest($id, $fields);
        return $this->staffView($this->support->findRequest($id));
    }

    public function setPhone(array $admin, mixed $phone): array
    {
        $this->assertAdmin($admin);
        if ($phone === null || $phone === '') {
            $this->settings->delete(self::PHONE_SETTING);
        } else {
            $this->settings->set(self::PHONE_SETTING, self::displayPhone($phone));
        }
        return $this->info();
    }

    /** @return list<array<string, mixed>> */
    public function shifts(array $staff): array
    {
        $this->scope($staff);
        return array_map(static fn(array $s): array => [
            'id' => (int) $s['id'],
            'volunteerId' => $s['volunteer_id'],
            'volunteerName' => $s['volunteer_name'],
            'phone' => $s['phone_display'],
            'startsAt' => Clock::toIso($s['starts_at']),
            'endsAt' => Clock::toIso($s['ends_at']),
        ], $this->support->upcomingShifts(Clock::nowUtc()));
    }

    /** @param array<string, mixed> $input {volunteerId, phone, startsAt, endsAt} */
    public function createShift(array $admin, array $input): array
    {
        $this->assertAdmin($admin);
        $volunteer = $this->users->findById((string) ($input['volunteerId'] ?? ''));
        if ($volunteer === null || $volunteer['role'] !== 'volunteer' || (int) $volunteer['active'] !== 1) {
            throw new HttpException(400, 'Chỉ xếp ca trực cho tình nguyện viên đang hoạt động.');
        }
        $starts = Validator::isoDateTime($input['startsAt'] ?? null, 'Giờ bắt đầu');
        $ends = Validator::isoDateTime($input['endsAt'] ?? null, 'Giờ kết thúc');
        if ($ends <= $starts) {
            throw new HttpException(400, 'Giờ kết thúc phải sau giờ bắt đầu.');
        }
        $this->support->createShift($volunteer['id'], self::displayPhone($input['phone'] ?? null), $starts, $ends);
        return $this->shifts($admin);
    }

    public function deleteShift(array $admin, int $id): void
    {
        $this->assertAdmin($admin);
        if (!$this->support->deleteShift($id)) {
            throw new HttpException(404, 'Không tìm thấy ca trực.');
        }
    }

    /** Số hiển thị: số di động chuẩn hóa, hoặc tổng đài ngắn 3–5 số (ví dụ 1022). */
    private static function displayPhone(mixed $phone): string
    {
        if (is_string($phone) && preg_match('/^\d{3,5}$/', trim($phone)) === 1) {
            return trim($phone);
        }
        return Phone::normalize($phone);
    }

    /** @return list<int>|null null = mọi tổ (quản trị) */
    private function scope(array $staff): ?array
    {
        return match ($staff['role']) {
            'admin' => null,
            'volunteer' => array_map(static fn(array $g): int => (int) $g['id'], $this->groups->forVolunteer($staff['id'])),
            default => throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được xem hàng đợi hỗ trợ.'),
        };
    }

    private function assertAdmin(array $account): void
    {
        if ($account['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
    }

    /** Người gửi chỉ nhận lại mã và trạng thái, không kèm dữ liệu của người khác. @return array<string, mixed> */
    private function publicView(array $r): array
    {
        return ['id' => (int) $r['id'], 'status' => $r['status'], 'createdAt' => Clock::toIso($r['created_at'])];
    }

    /** @return array<string, mixed> */
    private function staffView(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'fullName' => $r['full_name'],
            'phone' => $r['phone'],
            'groupId' => $r['group_id'] !== null ? (int) $r['group_id'] : null,
            'groupName' => $r['group_name'],
            'lesson' => $r['lesson_no'] !== null ? (int) $r['lesson_no'] : null,
            'lessonTitle' => $r['lesson_title'],
            'topic' => $r['topic'],
            'status' => $r['status'],
            'assignedTo' => $r['assigned_to'],
            'assigneeName' => $r['assignee_name'],
            'note' => $r['note'],
            'createdAt' => Clock::toIso($r['created_at']),
            'firstContactAt' => Clock::toIso($r['first_contact_at']),
            'resolvedAt' => Clock::toIso($r['resolved_at']),
        ];
    }
}
