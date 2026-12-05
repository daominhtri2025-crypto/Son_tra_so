<?php

declare(strict_types=1);

namespace SonTra\Domain;

/**
 * Chính sách thời hạn phiên đăng nhập (an toàn khi quên đăng xuất trên máy dùng chung).
 *
 *  - Cookie phiên không có Expires/Max-Age: trình duyệt xóa khi đóng hẳn (trừ khi bật "mở lại các thẻ trước đó").
 *  - Hạn tuyệt đối 12 giờ kể từ lúc đăng nhập, dù có thao tác hay không.
 *  - Hết hạn khi rảnh: không thao tác quá IDLE thì phải đăng nhập lại.
 *  - Cửa sổ "còn mở trang": giao diện gửi tín hiệu duy trì mỗi 2 phút khi còn mở trang. Tắt trình duyệt, tắt máy
 *    hoặc đóng thẻ thì tín hiệu dừng và phiên hết hạn sau ALIVE, kể cả khi trình duyệt khôi phục cookie phiên.
 *
 * Cán bộ (quản trị, tình nguyện viên, thẩm định) dùng cửa sổ 5 phút. Học viên giữ 60 phút vì người cao tuổi
 * hay chuyển sang Zalo, ngân hàng... để thực hành rồi quay lại, trình duyệt điện thoại tạm dừng trang ở nền.
 */
final class SessionPolicy
{
    public const ABSOLUTE_SECONDS = 12 * 3600;
    public const HEARTBEAT_SECONDS = 120;
    /** Không ghi CSDL ở mỗi yêu cầu: chỉ cập nhật khi mốc thời gian lệch quá ngưỡng này. */
    public const WRITE_SLACK_SECONDS = 30;

    public static function isStaff(string $role): bool
    {
        return $role !== 'learner';
    }

    /** Thời gian không thao tác tối đa (giây). */
    public static function idleSeconds(string $role): int
    {
        return self::isStaff($role) ? 30 * 60 : 60 * 60;
    }

    /** Phiên còn sống bao lâu sau yêu cầu cuối cùng (kể cả tín hiệu duy trì), tính bằng giây. */
    public static function aliveSeconds(string $role): int
    {
        return self::isStaff($role) ? 5 * 60 : 60 * 60;
    }
}
