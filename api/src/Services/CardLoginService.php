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
        $phoneHash = $phone === null ? null : self::phoneHash($phone);
        if ($phoneHash !== null && $this->profiles->findByPhoneHash($phoneHash) !== null) {
            throw new HttpException(409, 'Số điện thoại này đã có hồ sơ học viên. Hãy tra cứu theo số điện thoại để cấp lại PIN hoặc thẻ.');
        }

        $pin = self::newPin();
        $token = bin2hex(random_bytes(16));
        $accountId = Database::transaction(function () use ($staff, $fullName, $phone, $phoneHash, $groupId, $pin, $token): string {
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
        ];
    }
}
