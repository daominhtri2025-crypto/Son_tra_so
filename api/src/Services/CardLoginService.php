<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\Phone;
use SonTra\Domain\UserView;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\LearnerProfileRepository;
use SonTra\Repositories\LoginCardRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Support\Clock;
use SonTra\Support\Database;
use SonTra\Support\HttpException;
use SonTra\Support\Ids;
use SonTra\Support\Secrets;
use SonTra\Support\Validator;

/**
 * B2 — Học viên do tình nguyện viên cấp: thẻ QR + PIN, đăng nhập bằng số điện thoại + PIN,
 * tra cứu theo số điện thoại và cấp lại PIN nhanh (Đ3).
 *  - Thẻ chứa token 128 bit; CSDL chỉ lưu SHA-256. PIN 6 số, băm bằng password_hash.
 *  - Tình nguyện viên chỉ thao tác được với học viên thuộc tổ mình được giao; Quản trị viên thì mọi tổ.
 *  - Sai PIN dùng chung bộ khóa với mật khẩu: 5 lần liên tiếp thì khóa 15 phút (LoginGuard).
 *  - Mọi lần tạo hồ sơ, cấp thẻ, thu hồi thẻ, cấp lại PIN đều ghi audit_log.
 */
final class CardLoginService
{
    private const PIN_LENGTH = 6;
    private const BATCH_LIMIT = 100;
    private const PERSONAS = ['elder', 'low_digital', 'trader', 'parent', 'worker', 'student'];
    private const IP_LIMIT_HITS = 30;
    private const IP_LIMIT_WINDOW = 900;

    public function __construct(
        private readonly UserRepository $users,
        private readonly LearnerProfileRepository $profiles,
        private readonly LoginCardRepository $cards,
        private readonly GroupRepository $groups,
        private readonly AuditRepository $audit,
        private readonly LoginGuard $guard,
        private readonly AuthService $auth,
    ) {
    }

    /**
     * Tình nguyện viên tạo hồ sơ học viên và in thẻ. PIN và token chỉ trả về MỘT lần ở đây.
     *
     * @param array<string, mixed> $staff
     * @param array<string, mixed> $input {fullName, phone?, groupId?, consent}
     * @return array{learner: array<string, mixed>, pin: string, cardToken: string}
     */
    public function createLearner(array $staff, array $input): array
    {
        $this->assertStaff($staff);
        $fullName = Validator::text($input['fullName'] ?? null, 'Họ và tên', 2, 200);
        $groupId = $this->resolveGroup($staff, $input['groupId'] ?? null);
        $phone = ($input['phone'] ?? '') === '' || ($input['phone'] ?? null) === null ? null : Phone::normalize($input['phone']);
        if (($input['consent'] ?? false) !== true) {
            throw new HttpException(400, 'Cần xác nhận người học đã được giải thích và đồng ý chính sách quyền riêng tư.');
        }
        [$persona, $birthBand, $priority] = self::demographics($input);
        $phoneHash = $phone === null ? null : self::phoneHash($phone);
        if ($phoneHash !== null && $this->profiles->findByPhoneHash($phoneHash) !== null) {
            throw new HttpException(409, 'Số điện thoại này đã có hồ sơ học viên. Hãy tra cứu theo số điện thoại để cấp lại PIN hoặc thẻ.');
        }

        $pin = self::newPin();
        $token = bin2hex(random_bytes(16));
        $accountId = Database::transaction(function () use ($staff, $fullName, $phone, $phoneHash, $groupId, $pin, $token, $persona, $birthBand, $priority): string {
            $now = Clock::nowUtc();
            $id = Ids::random('acc-lrn-');
            $this->users->insert([
                'id' => $id,
                'email' => null,
                'full_name' => $fullName,
                'role' => 'learner',
                'auth_provider' => 'local',
                'password_hash' => null,
                'learner_code' => $this->users->nextLearnerCode(),
                'phone' => $phone,
                'active' => 1,
                'must_change' => 0,
                'failed_attempts' => 0,
                'privacy_consent_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $this->profiles->insert([
                'account_id' => $id,
                'group_id' => $groupId,
                'persona' => $persona,
                'birth_year_band' => $birthBand,
                'priority_flag' => $priority,
                'phone_hash' => $phoneHash,
                'pin_hash' => password_hash($pin, PASSWORD_DEFAULT),
                'created_by' => $staff['id'],
            ]);
            $this->cards->insert(Ids::random('card-'), $id, hash('sha256', $token), $staff['id']);
            $this->audit->record($staff['id'], 'learner.create', $id, ['groupId' => $groupId, 'consentRecordedBy' => $staff['id']]);
            return $id;
        });

        return ['learner' => $this->view($this->profiles->find($accountId)), 'pin' => $pin, 'cardToken' => $token];
    }

    /**
     * Cập nhật nhóm đối tượng của học viên (chỉ khoảng năm sinh, không ngày sinh đầy đủ).
     *
     * @param array<string, mixed> $input {persona?, birthYearBand?, priority?}
     * @return array<string, mixed>
     */
    public function updateProfile(array $staff, string $accountId, array $input): array
    {
        $this->managedProfile($staff, $accountId);
        [$persona, $birthBand, $priority] = self::demographics($input);
        $this->profiles->updateDemographics($accountId, $persona, $birthBand, $priority);
        $this->audit->record($staff['id'], 'learner.profile_update', $accountId);
        return $this->view($this->profiles->find($accountId));
    }

    /**
     * In thẻ hàng loạt cho một tổ: mỗi học viên được cấp thẻ mới kèm PIN mới (PIN cũ chỉ lưu dạng băm nên không in lại được).
     * PIN và token chỉ trả về MỘT lần. Tối đa 100 người mỗi lần; $learnerIds = null nghĩa là cả tổ.
     *
     * @param list<string>|null $learnerIds
     * @return list<array{learner: array<string, mixed>, pin: string, cardToken: string}>
     */
    public function issueBatch(array $staff, int $groupId, ?array $learnerIds, bool $revokeOld): array
    {
        $this->assertStaff($staff);
        if ($this->groups->find($groupId) === null) {
            throw new HttpException(404, 'Tổ dân phố không tồn tại.');
        }
        if ($staff['role'] !== 'admin' && !$this->groups->volunteerHasGroup($staff['id'], $groupId)) {
            throw new HttpException(403, 'Bạn chỉ được in thẻ cho tổ dân phố mình phụ trách.');
        }
        $inGroup = $this->profiles->idsInGroup($groupId);
        $ids = $learnerIds === null ? $inGroup : array_values(array_unique($learnerIds));
        if ($ids === [] || count($ids) > self::BATCH_LIMIT) {
            throw new HttpException(400, sprintf('Chọn từ 1 đến %d học viên để in thẻ.', self::BATCH_LIMIT));
        }
        if (array_diff($ids, $inGroup) !== []) {
            throw new HttpException(404, 'Có học viên không thuộc tổ này.');
        }
        return Database::transaction(function () use ($staff, $groupId, $ids, $revokeOld): array {
            $out = [];
            foreach ($ids as $id) {
                $pin = self::newPin();
                $token = bin2hex(random_bytes(16));
                $this->profiles->updatePin($id, password_hash($pin, PASSWORD_DEFAULT));
                $this->guard->clearFailures($id);
                if ($revokeOld) {
                    $this->cards->revokeAll($id);
                }
                $this->cards->insert(Ids::random('card-'), $id, hash('sha256', $token), $staff['id']);
                $this->audit->record($staff['id'], 'card.batch_issue', $id, ['groupId' => $groupId, 'revokeOld' => $revokeOld]);
                $out[] = ['learner' => $this->view($this->profiles->find($id)), 'pin' => $pin, 'cardToken' => $token];
            }
            return $out;
        });
    }

    /** @return array<string, mixed> */
    public function lookupByPhone(array $staff, mixed $phone): array
    {
        $this->assertStaff($staff);
        $profile = $this->profiles->findByPhoneHash(self::phoneHash(Phone::normalize($phone)));
        // Học viên tổ khác: trả cùng thông báo như "không có" để không lộ dữ liệu ngoài phạm vi.
        if ($profile === null || !$this->canManage($staff, $profile)) {
            throw new HttpException(404, 'Không tìm thấy học viên có số điện thoại này trong tổ bạn phụ trách.');
        }
        return $this->view($profile);
    }

    /** Cấp lại PIN: PIN mới hiển thị một lần; thẻ cũ vẫn dùng được (với PIN mới). @return array{learner: array<string, mixed>, pin: string} */
    public function resetPin(array $staff, string $accountId): array
    {
        $profile = $this->managedProfile($staff, $accountId);
        $pin = self::newPin();
        $this->profiles->updatePin($accountId, password_hash($pin, PASSWORD_DEFAULT));
        $this->guard->clearFailures($accountId);
        $this->audit->record($staff['id'], 'learner.pin_reset', $accountId);
        return ['learner' => $this->view($profile), 'pin' => $pin];
    }

    /** In thẻ mới; chỉ thu hồi các thẻ cũ khi được chọn rõ ràng. @return array{learner: array<string, mixed>, cardToken: string} */
    public function issueCard(array $staff, string $accountId, bool $revokeOld): array
    {
        $this->managedProfile($staff, $accountId);
        $token = bin2hex(random_bytes(16));
        Database::transaction(function () use ($staff, $accountId, $revokeOld, $token): void {
            if ($revokeOld) {
                $revoked = $this->cards->revokeAll($accountId);
                $this->audit->record($staff['id'], 'card.revoke', $accountId, ['count' => $revoked]);
            }
            $this->cards->insert(Ids::random('card-'), $accountId, hash('sha256', $token), $staff['id']);
            $this->audit->record($staff['id'], 'card.issue', $accountId);
        });
        return ['learner' => $this->view($this->profiles->find($accountId)), 'cardToken' => $token];
    }

    /** Thu hồi mọi thẻ (ví dụ thẻ bị mất). Học viên vẫn đăng nhập được bằng SĐT + PIN. @return array<string, mixed> */
    public function revokeCards(array $staff, string $accountId): array
    {
        $this->managedProfile($staff, $accountId);
        $revoked = $this->cards->revokeAll($accountId);
        $this->audit->record($staff['id'], 'card.revoke', $accountId, ['count' => $revoked]);
        return $this->view($this->profiles->find($accountId));
    }

    /** @return array{user: array<string, mixed>, token: string} */
    public function loginWithCard(mixed $token, mixed $pin, string $ip): array
    {
        $this->guard->throttle('card', $ip, self::IP_LIMIT_HITS, self::IP_LIMIT_WINDOW);
        $token = is_string($token) ? strtolower(trim($token)) : '';
        $card = preg_match('/^[0-9a-f]{32}$/', $token) === 1 ? $this->cards->findActiveByTokenHash(hash('sha256', $token)) : null;
        if ($card === null) {
            throw new HttpException(401, 'Thẻ không còn hiệu lực. Bác vui lòng nhờ tình nguyện viên cấp thẻ mới.');
        }
        $session = $this->verifyPin($card['account_id'], $pin, 'Mã PIN chưa đúng. Bác thử lại nhé.');
        $this->cards->touch($card['id']);
        return $session;
    }

    /** @return array{user: array<string, mixed>, token: string} */
    public function loginWithPhone(mixed $phone, mixed $pin, string $ip): array
    {
        $this->guard->throttle('phone', $ip, self::IP_LIMIT_HITS, self::IP_LIMIT_WINDOW);
        $generic = 'Số điện thoại hoặc mã PIN chưa đúng.';
        $profile = $this->profiles->findByPhoneHash(self::phoneHash(Phone::normalize($phone)));
        if ($profile === null) {
            password_verify(is_string($pin) ? $pin : '', self::dummyHash()); // cân bằng thời gian phản hồi
            throw new HttpException(401, $generic);
        }
        return $this->verifyPin($profile['account_id'], $pin, $generic);
    }

    public static function phoneHash(string $normalizedPhone): string
    {
        return Secrets::hmac('phone', $normalizedPhone);
    }

    /** @return array{user: array<string, mixed>, token: string} */
    private function verifyPin(string $accountId, mixed $pin, string $wrongMessage): array
    {
        $account = $this->users->findById($accountId);
        $profile = $this->profiles->find($accountId);
        if ($account === null || $profile === null) {
            throw new HttpException(401, $wrongMessage);
        }
        $this->guard->assertNotLocked($account);
        $pin = is_string($pin) ? trim($pin) : '';
        if (!password_verify($pin, $profile['pin_hash'])) {
            $this->guard->recordFailure($account);
            throw new HttpException(401, $wrongMessage);
        }
        if ((int) $account['active'] !== 1) {
            throw new HttpException(403, 'Tài khoản đã ngừng hoạt động. Bác vui lòng liên hệ tình nguyện viên.');
        }
        $this->guard->clearFailures($accountId);
        return ['user' => UserView::context($this->users->findById($accountId)), 'token' => $this->auth->issueSession($accountId)];
    }

    /** @return array<string, mixed> hồ sơ thuộc phạm vi của người thao tác */
    private function managedProfile(array $staff, string $accountId): array
    {
        $this->assertStaff($staff);
        $profile = $this->profiles->find($accountId);
        if ($profile === null || !$this->canManage($staff, $profile)) {
            throw new HttpException(404, 'Không tìm thấy học viên trong tổ bạn phụ trách.');
        }
        return $profile;
    }

    private function canManage(array $staff, array $profile): bool
    {
        return $staff['role'] === 'admin'
            || ($profile['group_id'] !== null && $this->groups->volunteerHasGroup($staff['id'], (int) $profile['group_id']));
    }

    private function resolveGroup(array $staff, mixed $groupId): ?int
    {
        if ($groupId === null || $groupId === '') {
            if ($staff['role'] === 'admin') {
                return null;
            }
            throw new HttpException(400, 'Vui lòng chọn tổ dân phố của học viên.');
        }
        $id = Validator::int($groupId, 'Tổ dân phố', 1, PHP_INT_MAX);
        if ($this->groups->find($id) === null) {
            throw new HttpException(404, 'Tổ dân phố không tồn tại.');
        }
        if ($staff['role'] !== 'admin' && !$this->groups->volunteerHasGroup($staff['id'], $id)) {
            throw new HttpException(403, 'Bạn chỉ được tạo học viên cho tổ dân phố mình phụ trách.');
        }
        return $id;
    }

    private function assertStaff(array $account): void
    {
        if (!in_array($account['role'], ['admin', 'volunteer'], true)) {
            throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được cấp thẻ cho học viên.');
        }
    }

    /**
     * @param array<string, mixed> $input
     * @return array{0: ?string, 1: ?string, 2: int} persona, khoảng năm sinh (ví dụ 1950-1959), nhóm ưu tiên tự khai
     */
    private static function demographics(array $input): array
    {
        $persona = $input['persona'] ?? null;
        if ($persona === '') {
            $persona = null;
        }
        if ($persona !== null && !in_array($persona, self::PERSONAS, true)) {
            throw new HttpException(400, 'Nhóm đối tượng không hợp lệ.');
        }
        $band = $input['birthYearBand'] ?? null;
        if ($band === '') {
            $band = null;
        }
        if ($band !== null && (!is_string($band) || preg_match('/^((?:19|20)\d)0-((?:19|20)\d)9$/', $band, $m) !== 1 || $m[1] !== $m[2])) {
            throw new HttpException(400, 'Khoảng năm sinh phải theo thập niên, ví dụ 1950-1959.');
        }
        return [$persona, $band, ($input['priority'] ?? false) === true ? 1 : 0];
    }

    private static function dummyHash(): string
    {
        static $hash = null;
        return $hash ??= password_hash(bin2hex(random_bytes(8)), PASSWORD_DEFAULT);
    }

    private static function newPin(): string
    {
        return str_pad((string) random_int(0, 10 ** self::PIN_LENGTH - 1), self::PIN_LENGTH, '0', STR_PAD_LEFT);
    }

    /** @param array<string, mixed> $profile */
    private function view(array $profile): array
    {
        $cards = $this->cards->forAccount($profile['account_id']);
        return [
            'id' => $profile['account_id'],
            'code' => $profile['learner_code'],
            'fullName' => $profile['full_name'],
            'phoneMasked' => $profile['phone'] !== null ? Phone::masked($profile['phone']) : null,
            'groupId' => $profile['group_id'] !== null ? (int) $profile['group_id'] : null,
            'groupName' => $profile['group_name'],
            'activeCards' => count(array_filter($cards, static fn(array $c): bool => $c['revoked_at'] === null)),
            'pinUpdatedAt' => Clock::toIso($profile['pin_updated_at']),
            'persona' => $profile['persona'] ?? null,
            'birthYearBand' => $profile['birth_year_band'] ?? null,
            'priority' => (int) ($profile['priority_flag'] ?? 0) === 1,
        ];
    }
}
