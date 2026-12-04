<?php

declare(strict_types=1);

/**
 * Cách trợ lý HIỂU câu hỏi. Nội dung trả lời không nằm ở đây: nó lấy từ bài đã đăng, tin tức, lịch công tác,
 * miền M0–M7 và số hỗ trợ đang hiển thị trên website.
 *  - Từ khóa viết thường, KHÔNG dấu, theo cách người dân hay nói.
 *  - 'source': nguồn trả lời của chủ đề (mặc định là bài học trong 'lessons'; số bài không còn đăng tự bị bỏ qua).
 *  - 'ask': câu hỏi gợi ý, chỉ hiện khi chủ đề đang có dữ liệu. Thứ tự khai là thứ tự gợi ý.
 *  - Bài mới không khai ở đây vẫn được tìm theo tên và nội dung.
 */
return [
    'topics' => [
        'chu_to' => ['label' => 'cài chữ to trên điện thoại', 'ask' => 'Cài chữ to trên điện thoại', 'lessons' => [0], 'keywords' => [
            'chu to', 'co chu', 'phong to', 'chu nho', 'chu be', 'chu lon', 'kho doc', 'khong doc duoc', 'khong nhin ro', 'nhin khong ro', 'mat kem', 'mat mo', 'chinh dien thoai']],
        'qr' => ['label' => 'quét mã QR thanh toán', 'ask' => 'Cách quét mã QR an toàn', 'lessons' => [5], 'keywords' => [
            'qr', 'quet ma', 'ma vuong', 'khong dung tien mat', 'tra tien o cho', 'quet o cho']],
        'tin_tuc' => ['label' => 'tin tức phường', 'ask' => 'Phường có tin gì mới?', 'source' => 'news', 'patterns' => ['/^(co )?tin ve\b/'], 'keywords' => [
            'tin tuc', 'tin moi', 'tin phuong', 'tin cua phuong', 'xem tin', 'co tin gi', 'tin gi moi', 'ban tin', 'tin noi bat', 'thong bao cua phuong', 'thong bao moi', 'tin tuc ve', 'su kien']],
        'mien' => ['label' => 'miền năng lực và lộ trình học', 'ask' => 'Nên học bài nào trước?', 'source' => 'areas', 'weight' => 0.4, 'keywords' => [
            'mien nang luc', 'khung nang luc', 'hoc cai gi', 'hoc gi', 'hoc bai nao', 'bai nao truoc', 'bat dau tu dau', 'moi bat dau', 'lo trinh',
            'co nhung bai', 'co bai gi', 'danh sach bai', 'chua biet gi', 'su dung thiet bi co ban', 'tri tue nhan tao co ban']],
        'hoa_don' => ['label' => 'đóng tiền điện, nước', 'ask' => 'Đóng tiền điện nước qua điện thoại', 'lessons' => [6], 'keywords' => [
            'tien dien', 'tien nuoc', 'dien nuoc', 'hoa don']],
        'vneid' => ['label' => 'VNeID', 'ask' => 'Cài VNeID thế nào?', 'lessons' => [21, 22, 23], 'keywords' => [
            'vneid', 'vne id', 'dinh danh', 'can cuoc', 'giay to dien tu', 'dich vu cong']],
        'lich' => ['label' => 'lịch công tác', 'ask' => 'Xem lịch công tác phường', 'source' => 'schedule', 'keywords' => [
            'lich cong tac', 'lich tuan', 'lich hop', 'lich lam viec', 'lich cua phuong', 'lich uy ban']],
        'danh_ba' => ['label' => 'danh bạ điện thoại phường', 'source' => 'directory', 'keywords' => [
            'danh ba', 'so dien thoai cong an', 'so dien thoai phuong', 'so dien thoai uy ban', 'so dien thoai can bo', 'so dien thoai lanh dao',
            'so cua phuong', 'cong an phuong', 'uy ban phuong', 'chu tich phuong', 'bi thu phuong']],
        'lien_he' => ['label' => 'liên hệ hỗ trợ', 'source' => 'contact', 'lessons' => [3], 'keywords' => [
            '1022', 'tong dai', 'goi tong dai', 'lien he', 'goi cho ai', 'hoi ai', 'nguoi that', 'tinh nguyen vien', 'nho goi lai', 'goi lai cho', 'can ho tro', 'giup truc tiep', 'so ho tro', '113']],
        'mang' => ['label' => 'Wifi và 4G', 'lessons' => [1], 'keywords' => [
            'wifi', 'wi fi', 'mat khau wifi', '4g', 'du lieu di dong', 'vao mang', 'mang yeu', 'mat mang', 'khong co mang', 'internet']],
        'thong_tin' => ['label' => 'tra cứu thông tin chính thức', 'lessons' => [2, 32], 'keywords' => [
            'cong thong tin', 'thong tin chinh thong', 'thong tin chinh thuc', 'tin gia', 'tin dom']],
        'phan_anh' => ['label' => 'phản ánh kiến nghị', 'lessons' => [3], 'keywords' => [
            'phan anh', 'kien nghi', 'khieu nai', 'den duong', 'rac thai', 'o ga', 'ngap nuoc', 'on ao']],
        'zalo' => ['label' => 'dùng Zalo', 'lessons' => [4, 26], 'keywords' => ['zalo', 'goi video', 'nhom to dan pho']],
        'chuyen_khoan' => ['label' => 'chuyển khoản ngân hàng', 'lessons' => [24, 25, 5], 'keywords' => [
            'chuyen khoan', 'ngan hang', 'chuyen tien', 'gui tien', 'kiem tra tien', 'tien ve chua']],
        'y_te' => ['label' => 'y tế số', 'lessons' => [30, 31, 32], 'keywords' => [
            'kham benh', 'dat lich kham', 'dang ky kham', 'so suc khoe', 'y te', 'benh vien', 'thuoc gia']],
        'goi_dien' => ['label' => 'gọi và nghe điện thoại', 'lessons' => [9], 'keywords' => ['goi dien', 'nghe may', 'goi cho con', 'cach goi']],
        'nhan_tin' => ['label' => 'nhắn tin', 'lessons' => [10], 'keywords' => ['nhan tin', 'gui tin nhan', 'noi de nhap chu', 'noi ra chu']],
        'ung_dung' => ['label' => 'cài ứng dụng', 'lessons' => [11], 'keywords' => ['cai ung dung', 'tai ung dung', 'cai app', 'tai app', 'ch play', 'app store']],
        'pin' => ['label' => 'giữ pin và sạc', 'lessons' => [12], 'keywords' => ['pin yeu', 'het pin', 'tut pin', 'sac pin', 'sac dien thoai', 'mau het pin', 'giu pin']],
        'bo_nho' => ['label' => 'cập nhật và dọn bộ nhớ', 'lessons' => [13], 'keywords' => [
            'bo nho', 'cap nhat dien thoai', 'day may', 'may cham', 'dien thoai cham', 'may day', 'het dung luong', 'day dung luong', 'xoa bot', 'don may', 'may nang']],
        'chup_anh' => ['label' => 'chụp ảnh', 'lessons' => [14], 'keywords' => ['chup anh', 'chup hinh', 'may anh', 'xem lai anh']],
        'khoa_may' => ['label' => 'khóa màn hình', 'lessons' => [15], 'keywords' => ['khoa man hinh', 'khoa dien thoai', 'khoa may']],
        'mat_may' => ['label' => 'giữ an toàn khi mất điện thoại', 'lessons' => [15, 16], 'intro' => 'Trang chưa có bài riêng về mất máy; bài dưới đây giúp giữ máy và tài khoản an toàn.', 'keywords' => [
            'mat dien thoai', 'mat may', 'roi mat may', 'bi lay dien thoai', 'bi cuop dien thoai']],
        'mat_khau' => ['label' => 'mật khẩu và xác thực hai lớp', 'lessons' => [16], 'keywords' => ['mat khau', 'xac thuc hai lop', 'quen mat khau']],
        'giay_to' => ['label' => 'bảo vệ giấy tờ cá nhân', 'lessons' => [18], 'keywords' => ['dang giay to', 'dang anh giay to', 'dang anh can cuoc', 'thong tin ca nhan', 'lo thong tin']],
    ],

    /* An toàn: luôn xét trước mọi chủ đề. */
    'safety' => [
        // Dấu hiệu người hỏi ĐÃ bị hại.
        'urgent' => [
            'phrases' => ['da bi lua', 'toi bi lua', 'bi mat tien', 'mat tien trong tai khoan', 'bi rut tien', 'bi tru tien', 'lo otp', 'lo ma otp',
                'bi hack', 'bi chiem quyen', 'mat tai khoan', 'lo chuyen tien', 'da chuyen tien cho'],
            'patterns' => [
                // "đã / lỡ / vừa … đọc, gửi, chuyển, bấm … OTP, tiền, link"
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
            'phrases' => ['lua dao', 'lua tien', 'otp', 'gia danh', 'gia mao', 'mao danh', 'cong an goi', 'toa an', 'vien kiem sat', 'trung thuong', 'trung giai',
                'viec nhe luong cao', 'link la', 'duong link', 'tin nhan la', 'so la goi', 'de doa', 'hu doa', 'doa bat', 'rua tien', 'lenh bat',
                'tai khoan an toan', 'chuyen nham', 'deepfake', 'xin tien', 'muon tien gap', 'giong noi gia'],
            'patterns' => [
                // Người xưng công an gọi điện hù dọa, đòi tiền.
                '/\b(doa|xung|gia)\b(?: \w+){0,3} cong an\b/',
                '/\bcong an\b(?: \w+){0,4} (doa|bat giam|chuyen tien|doi tien)\b/',
                // Người "thân" gọi video, nhắn tin đòi chuyển tiền.
                '/\b(goi video|giong noi|nguoi la)\b(?: \w+){0,5} (tien|chuyen khoan)\b/',
            ],
            'text' => 'CẨN THẬN, đây có thể là lừa đảo. Bác nhớ ba điều:',
            'steps' => [
                'Không đọc mã OTP, mật khẩu cho bất kỳ ai.',
                'Công an, tòa án không yêu cầu chuyển tiền qua điện thoại. Nghe vậy thì tắt máy.',
                'Chưa chắc thì hỏi người thân, tình nguyện viên hoặc gọi 113 trước khi làm theo.',
            ],
        ],
        // Bài liên quan: từ khóa trong câu hỏi → bài ưu tiên; 'default' (bài đầu là "Lỡ bị lừa") dùng để bổ sung.
        'lessons' => ['otp' => [8, 16], 'link' => [8], 'gia danh' => [7, 20], 'cong an' => [7], 'toa an' => [7], 'xin tien' => [20], 'goi video' => [20],
            'giong noi' => [20], 'trung thuong' => [17], 'viec nhe' => [17], 'chuyen nham' => [25], 'default' => [19, 7, 8]],
    ],

    'greeting' => ['xin chao', 'chao', 'hello', 'alo'],
    'thanks' => ['cam on', 'cam on em', 'thank', 'thanks'],

    /* Từ quá chung, bỏ qua khi tìm trong nội dung bài. */
    'stopwords' => ['cach', 'lam', 'sao', 'the', 'nao', 'toi', 'bac', 'anh', 'chi', 'em', 'chau', 'minh', 'la', 'gi', 'cho', 'de', 'duoc', 'khong',
        'va', 'o', 'tren', 'cua', 'muon', 'can', 'giup', 'hoi', 've', 'thi', 'khi', 'co', 'mot', 'cac', 'nhu', 'vay', 'dien', 'thoai', 'may',
        'xin', 'vui', 'long', 'bai', 'hoc', 'huong', 'dan', 'su', 'dung', 'qua', 'den', 'voi', 'bi', 'da', 'dang', 'se', 'roi', 'a', 'nhe', 'ban'],
];
