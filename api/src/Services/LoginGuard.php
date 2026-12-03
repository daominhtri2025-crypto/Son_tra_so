<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\RateLimitRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;

/**
 * Chống dò mật khẩu/PIN, dùng chung cho mọi cách đăng nhập (email + mật khẩu, thẻ QR + PIN, SĐT + PIN):
 *  - giới hạn số lần thử theo địa chỉ IP (cửa sổ cố định);
 *  - 5 lần sai liên tiếp trên một tài khoản → khóa 15 phút (HTTP 423).
 */
final class LoginGuard
{
    public const MAX_FAILED_ATTEMPTS = 5;
    public const LOCK_MINUTES = 15;

    public function __construct(
        private readonly UserRepository $users,
        private readonly RateLimitRepository $limits,
    ) {
    }

    public function throttle(string $scope, string $ip, int $maxHits, int $windowSeconds): void
    {
        $hits = $this->limits->hit($scope . ':ip:' . $ip, $windowSeconds);
        if ($hits > $maxHits) {
            throw new HttpException(429, 'Quá nhiều yêu cầu từ địa chỉ mạng này. Vui lòng thử lại sau.');
        }
    }

    /** @param array<string, mixed> $account */
    public function assertNotLocked(array $account): void
    {
        if ($account['locked_until'] !== null && strtotime($account['locked_until'] . ' UTC') > time()) {
            $minutes = (int) ceil((strtotime($account['locked_until'] . ' UTC') - time()) / 60);
            throw new HttpException(423, sprintf(
                'Tài khoản tạm thời bị khóa do nhập sai nhiều lần. Vui lòng thử lại sau %d phút.',
                $minutes
            ));
        }
    }

    /** Ghi nhận một lần sai; lần thứ 5 liên tiếp thì khóa tài khoản và ném 423. @param array<string, mixed> $account */
    public function recordFailure(array $account): void
    {
        $failed = (int) $account['failed_attempts'] + 1;
        if ($failed >= self::MAX_FAILED_ATTEMPTS) {
            $this->users->update($account['id'], [
                'failed_attempts' => 0,
                'locked_until' => Clock::inUtc('+' . self::LOCK_MINUTES . ' minutes'),
            ]);
            throw new HttpException(423, sprintf(
                'Nhập sai %d lần liên tiếp. Tài khoản bị khóa tạm thời %d phút.',
                self::MAX_FAILED_ATTEMPTS,
                self::LOCK_MINUTES
            ));
        }
        $this->users->update($account['id'], ['failed_attempts' => $failed]);
    }

    public function clearFailures(string $accountId): void
    {
        $this->users->update($accountId, ['failed_attempts' => 0, 'locked_until' => null]);
    }
}
