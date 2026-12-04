<?php

declare(strict_types=1);

use SonTra\Services\Portal\SontraParser;
use SonTra\Support\PageFetcher;

/** Cổng phường giả: cùng cấu trúc HTML với cổng thật nhưng toàn bộ tên và số là bịa. Không gọi mạng. */
final class FakePortalFetcher implements PageFetcher
{
    public bool $down = false;
    /** @var list<string> */
    public array $requested = [];

    public function get(string $url, int $maxBytes): string
    {
        $this->requested[] = $url;
        if ($this->down) {
            throw new RuntimeException('Nguồn trả về mã HTTP 503.');
        }
        $base = SontraParser::BASE;
        if (str_contains($url, '/Uploads/')) {
            // Ảnh PNG 1×1 hợp lệ.
            return (string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        }
        return match ($url) {
            $base . 'chitiettheloai.aspx?cid=100000' => '<table id="grid_DXMainTable"><tr><td><a href=\'chitiettintuc.aspx?ID=900001\'>'
                . '<div class="ListTieuDe"> Lịch công tác tuần thử </div><div class="ListDate"><span>14/09/2026 </span></div></a></td></tr></table>',
            $base . 'chitiettintuc.aspx?ID=900001' => '<span id="lblViewContent"><a href="/Uploads/2026/lich thử.pdf">Tệp</a></span>',
            $base . 'chitiettintuc.aspx?id=314651' => '<div class="Cus_EmBoxHeader"><span><a href="#">ĐƠN VỊ THỬ</a></span></div><div class="Cus_EmBoxContainer">'
                . '<div class="Cus_EmBoxItem "><span class="IName">Nguyễn Văn Thử</span><span class="IPosion">Trưởng phòng&nbsp;</span><span class="IPhone">0900.000001</span></div>'
                . '<!-- <div class="Cus_EmBoxItem "><span class="IName">Người Đã Gỡ</span><span class="IPhone">0900.000002</span></div> --></div>',
            $base . 'default.aspx' => '<ul class="tinnoibat-container"><li><img src="/Uploads/TinTuc/anh đại diện.png"><a href="chitiettintuc.aspx?ID=900002" class="des-title">Tin nổi bật thử nghiệm</a></li></ul>',
            $base . 'chitiettintuc.aspx?ID=900002' => '<span id="lblViewDate">Ngày đăng: 06/08/2026</span><span id="lblViewContent"><p>Ảnh</p><p>'
                . str_repeat('Câu mở đầu của bài viết thử nghiệm. ', 20) . '</p><img src="/Uploads/TinTuc/anh2.png"><img src="https://noi-khac.example/Uploads/x.png"></span>',
            default => throw new RuntimeException('Nguồn trả về mã HTTP 404.'),
        };
    }
}
