<?php

declare(strict_types=1);

/**
 * Kho tri thức của trợ lý hỏi đáp. Sửa tệp này để dạy thêm từ khóa hoặc chủ đề; không cần sửa mã.
 *  - Từ khóa viết thường, KHÔNG dấu.
 *  - Trợ lý không tự viết hướng dẫn thao tác: các bước trả lời lấy từ bài học đã đăng trong 'lessons'.
 *  - Bài mới không khai ở đây vẫn được tìm theo tên bài.
 */
return [
    'topics' => [
        'chu_to' => ['label' => 'cài chữ to trên điện thoại', 'keywords' => ['chu to', 'co chu', 'phong to', 'chu nho', 'kho doc', 'chinh dien thoai'], 'lessons' => [0]],
        'mang' => ['label' => 'Wifi và 4G', 'keywords' => ['wifi', 'wi fi', '4g', 'du lieu di dong', 'vao mang', 'mang yeu', 'internet'], 'lessons' => [1]],
        'thong_tin' => ['label' => 'tra cứu thông tin chính thức', 'keywords' => ['cong thong tin', 'thong tin chinh thong', 'tin gia', 'thong bao cua phuong'], 'lessons' => [2, 32]],
        'phan_anh' => ['label' => 'phản ánh kiến nghị', 'keywords' => ['phan anh', 'kien nghi', 'den duong', 'rac thai'], 'lessons' => [3]],
        'zalo' => ['label' => 'dùng Zalo', 'keywords' => ['zalo', 'goi video', 'nhom to dan pho'], 'lessons' => [4, 26]],
        'qr' => ['label' => 'quét mã QR thanh toán', 'keywords' => ['qr', 'quet ma', 'khong dung tien mat'], 'lessons' => [5]],
        'hoa_don' => ['label' => 'đóng tiền điện, nước', 'keywords' => ['tien dien', 'tien nuoc', 'hoa don'], 'lessons' => [6]],
        'chuyen_khoan' => ['label' => 'chuyển khoản ngân hàng', 'keywords' => ['chuyen khoan', 'ngan hang', 'kiem tra tien'], 'lessons' => [24, 25, 5]],
        'vneid' => ['label' => 'VNeID', 'keywords' => ['vneid', 'vne id', 'dinh danh', 'can cuoc'], 'lessons' => [21, 22, 23]],
        'y_te' => ['label' => 'y tế số', 'keywords' => ['kham benh', 'so suc khoe', 'y te', 'dat lich kham'], 'lessons' => [30, 31, 32]],
        'goi_dien' => ['label' => 'gọi và nghe điện thoại', 'keywords' => ['goi dien', 'nghe may', 'goi cho con'], 'lessons' => [9]],
        'nhan_tin' => ['label' => 'nhắn tin', 'keywords' => ['nhan tin', 'noi de nhap chu'], 'lessons' => [10]],
        'ung_dung' => ['label' => 'cài ứng dụng', 'keywords' => ['cai ung dung', 'tai ung dung', 'ch play', 'app store'], 'lessons' => [11]],
        'pin' => ['label' => 'giữ pin và sạc', 'keywords' => ['pin yeu', 'het pin', 'sac pin', 'sac dien thoai', 'mau het pin', 'giu pin'], 'lessons' => [12]],
        'bo_nho' => ['label' => 'cập nhật và dọn bộ nhớ', 'keywords' => ['bo nho', 'cap nhat dien thoai', 'day may', 'may cham'], 'lessons' => [13]],
        'chup_anh' => ['label' => 'chụp ảnh', 'keywords' => ['chup anh', 'chup hinh', 'may anh', 'xem lai anh'], 'lessons' => [14]],
        'khoa_may' => ['label' => 'khóa màn hình', 'keywords' => ['khoa man hinh', 'khoa dien thoai'], 'lessons' => [15]],
        'mat_khau' => ['label' => 'mật khẩu và xác thực hai lớp', 'keywords' => ['mat khau', 'xac thuc hai lop', 'quen mat khau'], 'lessons' => [16]],
    ],

    /* An toàn: luôn xét trước mọi chủ đề. */
    'safety' => [
        // Dấu hiệu người hỏi ĐÃ bị hại.
        'urgent' => [
            'phrases' => ['da bi lua', 'toi bi lua', 'bi mat tien', 'mat tien trong tai khoan', 'bi rut tien', 'bi tru tien', 'lo otp', 'lo ma otp',
                'bi hack', 'bi chiem quyen', 'mat tai khoan', 'lo chuyen tien', 'da chuyen tien cho'],
            // "đã / lỡ / vừa … đọc, gửi, chuyển, bấm … OTP, tiền, link"
            'patterns' => [
                '/\b(da|lo|vua|trot)\b(?: \w+){0,3} (doc|gui|dua|nhap|chuyen|bam)\b(?: \w+){0,4} (otp|tien|link|mat khau)\b/',
                // "bị lừa", trừ câu hỏi phòng tránh như "có bị lừa không", "tránh bị lừa", "sợ bị lừa".
                '/(?<!co )(?<!tranh )(?<!khong )(?<!phong )(?<!so )\bbi lua\b/',
            ],
            'text' => 'CẢNH BÁO: Bác đừng chuyển thêm tiền và đừng đọc mã OTP cho bất kỳ ai. Làm ngay theo thứ tự:',
            'steps' => [
                'Không chuyển thêm tiền, không đọc mã OTP, kể cả người xưng là công an, ngân hàng.',
                'Gọi ngay tổng đài ngân hàng của mình (số in ở mặt sau thẻ) để khóa tài khoản và thẻ.',
                'Gọi 113 hoặc đến Công an phường gần nhất để trình báo.',
                'Giữ lại tin nhắn, số điện thoại, số tài khoản đã chuyển. Không xóa cuộc trò chuyện.',
            ],
        ],
        // Nhắc tới lừa đảo, giả danh, OTP nhưng chưa rõ đã bị hại.
        'warning' => [
            'phrases' => ['lua dao', 'lua tien', 'otp', 'gia danh', 'gia mao', 'mao danh', 'cong an goi', 'toa an', 'trung thuong', 'trung giai',
                'viec nhe luong cao', 'link la', 'duong link', 'de doa', 'hu doa', 'tai khoan an toan', 'chuyen nham', 'deepfake'],
            'text' => 'CẨN THẬN, đây có thể là lừa đảo. Bác nhớ ba điều:',
            'steps' => [
                'Không đọc mã OTP, mật khẩu cho bất kỳ ai.',
                'Công an, tòa án không yêu cầu chuyển tiền qua điện thoại. Nghe vậy thì tắt máy.',
                'Chưa chắc thì hỏi người thân, tình nguyện viên hoặc gọi 113 trước khi làm theo.',
            ],
        ],
        // Bài liên quan: từ khóa trong câu hỏi → bài ưu tiên; 'default' dùng để bổ sung.
        'lessons' => ['otp' => [8, 16], 'link' => [8], 'gia danh' => [7, 20], 'cong an' => [7], 'toa an' => [7], 'trung thuong' => [17], 'viec nhe' => [17], 'chuyen nham' => [25], 'default' => [19, 7, 8]],
    ],

    'contact' => ['1022', 'tong dai', 'lien he', 'goi cho ai', 'nguoi that', 'tinh nguyen vien', 'nho goi lai', 'can ho tro', 'giup truc tiep'],
    'greeting' => ['xin chao', 'chao', 'hello', 'alo'],

    /* Từ quá chung, bỏ qua khi tìm theo tên bài. */
    'stopwords' => ['cach', 'lam', 'sao', 'the', 'nao', 'toi', 'bac', 'anh', 'chi', 'em', 'chau', 'minh', 'la', 'gi', 'cho', 'de', 'duoc', 'khong',
        'va', 'o', 'tren', 'cua', 'muon', 'can', 'giup', 'hoi', 've', 'thi', 'khi', 'co', 'mot', 'cac', 'nhu', 'vay', 'dien', 'thoai', 'may',
        'xin', 'vui', 'long', 'bai', 'hoc', 'huong', 'dan', 'su', 'dung', 'qua', 'den', 'voi', 'bi', 'da', 'dang', 'se', 'roi', 'a', 'nhe', 'ban'],
];
