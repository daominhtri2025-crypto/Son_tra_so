<?php

declare(strict_types=1);

namespace SonTra\Services\Portal;

use DOMDocument;
use DOMElement;
use DOMXPath;

/**
 * Đọc HTML của Cổng thông tin điện tử phường Sơn Trà. Chỉ đọc phần tử đang hiển thị:
 * khối nằm trong chú thích HTML (mục cổng đã gỡ) không bao giờ được lấy.
 */
final class SontraParser
{
    public const HOST = 'sontra.danang.gov.vn';
    public const BASE = 'https://' . self::HOST . '/';
    private const SUMMARY_MIN = 80;
    private const SUMMARY_MAX = 300;

    /** @return list<array{title:string, date:?string, url:string}> */
    public function schedule(string $html): array
    {
        $xpath = $this->load($html);
        $items = [];
        foreach ($xpath->query("//table[@id='grid_DXMainTable']//a[contains(@href,'chitiettintuc.aspx')]") as $link) {
            $title = $this->text($xpath, ".//*[contains(@class,'ListTieuDe')]", $link);
            $url = $this->absolute($link->getAttribute('href'));
            if ($title === '' || $url === null) {
                continue;
            }
            $items[] = ['title' => $title, 'date' => $this->date($this->text($xpath, ".//*[contains(@class,'ListDate')]", $link)), 'url' => $url];
        }
        return $items;
    }

    /** Tệp lịch (PDF, Word, Excel) đính trong bài, hoặc null. */
    public function attachment(string $html): ?string
    {
        $xpath = $this->load($html);
        foreach ($xpath->query("//*[@id='lblViewContent']//a[@href]") as $link) {
            $href = $link->getAttribute('href');
            if (preg_match('/\.(pdf|docx?|xlsx?)$/i', (string) parse_url($href, PHP_URL_PATH)) === 1) {
                return $this->absolute($href);
            }
        }
        return null;
    }

    /** @return list<array{name:string, people:list<array{name:string, title:string, phone:string}>}> */
    public function directory(string $html): array
    {
        $xpath = $this->load($html);
        $class = static fn(string $name): string => "contains(concat(' ', normalize-space(@class), ' '), ' {$name} ')";
        $groups = [];
        $current = -1;
        foreach ($xpath->query("//*[{$class('Cus_EmBoxHeader')} or {$class('Cus_EmBoxItem')}]") as $node) {
            if (str_contains($node->getAttribute('class'), 'Cus_EmBoxHeader')) {
                $groups[] = ['name' => $this->clean($node->textContent), 'people' => []];
                $current++;
                continue;
            }
            $person = [
                'name' => $this->text($xpath, ".//*[{$class('IName')}]", $node),
                'title' => $this->text($xpath, ".//*[{$class('IPosion')}]", $node),
                'phone' => $this->text($xpath, ".//*[{$class('IPhone')}]", $node),
            ];
            if ($current >= 0 && $person['name'] !== '') {
                $groups[$current]['people'][] = $person;
            }
        }
        return array_values(array_filter($groups, static fn(array $g): bool => $g['name'] !== '' && $g['people'] !== []));
    }

    /** Khung "Tin nổi bật" ở trang chủ cổng. @return list<array{title:string, url:string, imageUrl:?string}> */
    public function featured(string $html): array
    {
        $xpath = $this->load($html);
        $items = [];
        foreach ($xpath->query("//ul[contains(@class,'tinnoibat-container')]/li") as $li) {
            $link = $xpath->query(".//a[contains(@class,'des-title')]", $li)->item(0);
            $url = $link instanceof DOMElement ? $this->absolute($link->getAttribute('href')) : null;
            if ($url === null || isset($items[$url])) {
                continue;
            }
            $image = $xpath->query('.//img[@src]', $li)->item(0);
            $items[$url] = [
                'title' => $this->clean($link->textContent),
                'url' => $url,
                'imageUrl' => $image instanceof DOMElement ? $this->absolute($image->getAttribute('src')) : null,
            ];
        }
        return array_values($items);
    }

    /**
     * Chỉ lấy đoạn tóm tắt ngắn (không chép nguyên văn cả bài), ngày đăng và ảnh trong bài.
     *
     * @return array{summary:string, date:?string, images:list<string>}
     */
    public function article(string $html): array
    {
        $xpath = $this->load($html);
        $lead = '';
        foreach ($xpath->query("//*[@id='lblViewContent']//p") as $p) {
            $text = $this->clean($p->textContent);
            if (mb_strlen($text) >= self::SUMMARY_MIN) {
                $lead = $text;
                break;
            }
        }
        if ($lead === '') {
            $lead = $this->text($xpath, "//*[@id='lblViewContent']") ?: $this->text($xpath, "//*[@id='lblViewAbstract']");
        }
        $images = [];
        foreach ($xpath->query("//*[@id='lblViewContent']//img[@src]") as $img) {
            $url = $this->absolute($img->getAttribute('src'));
            if ($url !== null && str_contains($url, '/Uploads/')) {
                $images[$url] = true;
            }
        }
        return [
            'summary' => $this->shorten($lead),
            'date' => $this->date($this->text($xpath, "//*[@id='lblViewDate']")),
            'images' => array_keys($images),
        ];
    }

    /** Cắt ở cuối câu nếu được, nếu không thì cuối từ. */
    public function shorten(string $text): string
    {
        if (mb_strlen($text) <= self::SUMMARY_MAX) {
            return $text;
        }
        $cut = mb_substr($text, 0, self::SUMMARY_MAX);
        if (preg_match('/^(.{' . self::SUMMARY_MIN . ',}[.!?])\s/u', $cut, $m) === 1) {
            return $m[1];
        }
        return rtrim((string) preg_replace('/\s+\S*$/u', '', $cut), ' ,;:') . '…';
    }

    /** Đường dẫn tuyệt đối trên đúng cổng nguồn (đã mã hóa khoảng trắng, chữ có dấu); nơi khác trả null. */
    public function absolute(string $href): ?string
    {
        $href = trim($href);
        if ($href === '' || str_starts_with($href, '//') || str_starts_with($href, '#')) {
            return null;
        }
        if (preg_match('#^[a-z][a-z0-9+.-]*:#i', $href) === 1) {
            $parts = parse_url($href);
            if (!in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || strcasecmp($parts['host'] ?? '', self::HOST) !== 0) {
                return null;
            }
            $href = preg_replace('#^https?://[^/]+#i', '', $href) ?? '';
        }
        return self::BASE . preg_replace_callback(
            '/[^A-Za-z0-9\-._~\/?=&%()+,]/',
            static fn(array $m): string => rawurlencode($m[0]),
            ltrim($href, '/')
        );
    }

    private function load(string $html): DOMXPath
    {
        $doc = new DOMDocument();
        $previous = libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        return new DOMXPath($doc);
    }

    private function text(DOMXPath $xpath, string $query, ?DOMElement $context = null): string
    {
        $node = $xpath->query($query, $context)->item(0);
        return $node === null ? '' : $this->clean($node->textContent);
    }

    private function clean(string $text): string
    {
        return trim((string) preg_replace('/[\s\x{00A0}]+/u', ' ', $text));
    }

    /** "Ngày đăng: 14/09/2026" → "2026-09-14". */
    private function date(string $text): ?string
    {
        if (preg_match('#(\d{1,2})/(\d{1,2})/(\d{4})#', $text, $m) !== 1 || !checkdate((int) $m[2], (int) $m[1], (int) $m[3])) {
            return null;
        }
        return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
    }
}
