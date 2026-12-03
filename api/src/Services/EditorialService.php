<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\Rules;
use SonTra\Domain\ReviewOrgs;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\LessonContentRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Repositories\ReviewRepository;
use SonTra\Support\Clock;
use SonTra\Support\Database;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Quy trình biên tập và thẩm định chuyên môn (Q3, Đ1):
 *   nháp (draft) → đã kiểm tra với người dân (tested) → đang thẩm định (in_review) → đã duyệt (approved)
 *   → đã đăng (published) → đến hạn rà soát sau 6 tháng (needs_update, do jobs.php đánh dấu).
 * Thẩm định song song hai cách, cùng khóa cứng vào MỘT phiên bản đã chụp:
 *   - self: người thẩm định của cơ quan tự đăng nhập web để duyệt;
 *   - proxy: điều phối viên (Quản trị viên) xác nhận thay, bắt buộc có minh chứng, ghi audit_log.
 * Máy chủ chỉ cho đăng khi mọi cơ quan bắt buộc đã duyệt đúng phiên bản đó.
 */
final class EditorialService
{
    private const REVIEW_CYCLE = '+6 months';
    /** Ghi trong biên bản và hiện trên giao diện khi Quản trị viên duyệt thay cơ quan. */
    public const ADMIN_APPROVAL_NOTE = 'Admin duyệt, chưa có xác nhận của cơ quan chuyên môn';

    public function __construct(
        private readonly LessonRepository $lessons,
        private readonly LessonContentRepository $content,
        private readonly ReviewRepository $reviews,
        private readonly LessonSnapshots $snapshots,
        private readonly LessonService $lessonService,
        private readonly AuditRepository $audit,
    ) {
    }

    /**
     * Lưu 2 mức trình bày (easy, full) với các bước có ảnh. Bài trở về nháp; người học vẫn thấy bản đã đăng.
     *
     * @param array<string, mixed> $input {easy?: variant, full?: variant}
     */
    public function saveVariants(array $admin, int $lessonNo, array $input): array
    {
        $this->assertAdmin($admin);
        $variants = VariantValidator::all($input);
        return Database::transaction(function () use ($admin, $lessonNo, $variants): array {
            $row = $this->requireLesson($lessonNo);
            $this->lessonService->markEdited($row, $admin['email']);
            $this->content->replaceVariants($lessonNo, $variants);
            $this->lessons->update($lessonNo, ['updated_at' => Clock::nowUtc()]);
            return $this->lessonService->adminView($this->lessons->find($lessonNo));
        });
    }

    /**
     * Thông tin phân loại bài: miền năng lực (M0–M7), thẻ thẩm định đặc thù (ví dụ health), đối tượng.
     * Đổi thẻ thẩm định khi đang thẩm định thì phải gửi lại (các yêu cầu cũ hết hiệu lực).
     *
     * @param array<string, mixed> $input {area_code?, review_tag?, audience?}
     */
    public function updateMeta(array $admin, int $lessonNo, array $input): array
    {
        $this->assertAdmin($admin);
        $fields = [];
        if (array_key_exists('area_code', $input)) {
            $fields['area_code'] = Rules::areaCode($input['area_code']);
        }
        if (array_key_exists('review_tag', $input)) {
            $tag = $input['review_tag'];
            if ($tag !== null && $tag !== '' && !isset(ReviewOrgs::TAGS[$tag])) {
                throw new HttpException(400, 'Thẻ thẩm định không hợp lệ.');
            }
            $fields['review_tag'] = $tag === '' ? null : $tag;
        }
        if (array_key_exists('audience', $input)) {
            if (!in_array($input['audience'], ['learner', 'volunteer'], true)) {
                throw new HttpException(400, 'Đối tượng bài học không hợp lệ.');
            }
            $fields['audience'] = $input['audience'];
        }
        return Database::transaction(function () use ($admin, $lessonNo, $fields): array {
            $row = $this->requireLesson($lessonNo);
            if (array_key_exists('review_tag', $fields) && $fields['review_tag'] !== $row['review_tag'] && $row['status'] === 'in_review') {
                $this->lessonService->markEdited($row, $admin['email']);
            }
            $this->lessons->update($lessonNo, $fields + ['updated_at' => Clock::nowUtc()]);
            return $this->lessonService->adminView($this->lessons->find($lessonNo));
        });
    }

    /** Đã thử bài với người dân thật (ví dụ 3 người cao tuổi) và sửa xong: nháp → đã kiểm tra. */
    public function markTested(array $admin, int $lessonNo): array
    {
        $this->assertAdmin($admin);
        $row = $this->requireLesson($lessonNo);
        $this->assertStatus($row, ['draft'], 'Chỉ bài ở trạng thái nháp mới đánh dấu "đã kiểm tra".');
        $this->lessons->update($lessonNo, ['status' => 'tested', 'updated_at' => Clock::nowUtc()]);
        $this->audit->record($admin['id'], 'lesson.tested', (string) $lessonNo);
        return $this->lessonService->adminView($this->lessons->find($lessonNo));
    }

    /** Chụp phiên bản cố định và gửi cho các cơ quan bắt buộc theo nhóm bài. */
    public function submitForReview(array $admin, int $lessonNo): array
    {
        $this->assertAdmin($admin);
        return Database::transaction(function () use ($admin, $lessonNo): array {
            $row = $this->requireLesson($lessonNo);
            $this->assertStatus($row, ['tested', 'needs_update'], 'Bài cần được kiểm tra với người dân (đã kiểm tra) trước khi gửi thẩm định.');
            $versionId = $this->snapshots->save($row, 'review', $admin['email']);
            $orgs = $this->requiredFor($row);
            $this->reviews->supersedePending($lessonNo);
            foreach ($orgs as $org) {
                $this->reviews->create($lessonNo, $versionId, $org);
            }
            $this->lessons->update($lessonNo, ['status' => 'in_review', 'review_version_id' => $versionId, 'updated_at' => Clock::nowUtc()]);
            $this->audit->record($admin['id'], 'lesson.submit_review', (string) $lessonNo, ['versionId' => $versionId, 'orgs' => $orgs]);
            return $this->lessonService->adminView($this->lessons->find($lessonNo));
        });
    }

    /** @return list<array<string, mixed>> Quản trị: mọi yêu cầu; người thẩm định: yêu cầu của cơ quan mình. */
    public function requests(array $account, bool $onlyPending): array
    {
        $org = match ($account['role']) {
            'admin' => null,
            'reviewer' => ReviewOrgs::assertValid($account['reviewer_org']),
            default => throw new HttpException(403, 'Chỉ người thẩm định hoặc Quản trị viên được xem yêu cầu thẩm định.'),
        };
        return array_map([$this, 'requestView'], $this->reviews->list($org, $onlyPending));
    }

    /** Chi tiết một yêu cầu kèm bản chụp phiên bản cần duyệt (có cả đáp án để kiểm tra chuyên môn). */
    public function requestDetail(array $account, int $requestId): array
    {
        $request = $this->accessibleRequest($account, $requestId);
        $version = $this->lessons->findVersion((int) $request['version_id']);
        return $this->requestView($request + ['lesson_title' => $version['title'] ?? '']) + [
            'snapshot' => json_decode((string) ($version['snapshot_json'] ?? 'null'), true),
        ];
    }

    /**
     * Người thẩm định tự duyệt trên web (method = self). $publish = true ("Phê duyệt & Đăng bài"): nếu đây là
     * phê duyệt cuối cùng còn thiếu thì đăng luôn đúng phiên bản vừa duyệt.
     */
    public function decideSelf(array $reviewer, int $requestId, mixed $decision, mixed $note, bool $publish = false): array
    {
        if ($reviewer['role'] !== 'reviewer') {
            throw new HttpException(403, 'Chỉ tài khoản người thẩm định được tự duyệt. Điều phối viên dùng chức năng "Xác nhận thay".');
        }
        $request = $this->accessibleRequest($reviewer, $requestId);
        $view = $this->decide($request, $decision, $note, [
            'method' => 'self',
            'reviewer_account_id' => $reviewer['id'],
            'recorded_by' => $reviewer['id'],
        ], $reviewer['id'], 'review.self');
        $published = false;
        if ($publish && $decision === 'approved') {
            $published = Database::transaction(function () use ($reviewer, $request): bool {
                $row = $this->requireLesson((int) $request['lesson_no']);
                if ($row['status'] !== 'approved' || (int) $row['review_version_id'] !== (int) $request['version_id']) {
                    return false;
                }
                $this->publishApproved($row, $reviewer['id']);
                return true;
            });
        }
        return $view + ['published' => $published];
    }

    /**
     * Quản trị viên "Phê duyệt & Đăng bài" trực tiếp ở mọi nhóm và mọi trạng thái chưa đăng. Khóa một phiên bản
     * đã chụp; cơ quan nào chưa tự duyệt / chưa có minh chứng thì ghi method = admin kèm ADMIN_APPROVAL_NOTE,
     * không ghi như cơ quan đã duyệt.
     */
    public function approveAndPublish(array $admin, int $lessonNo): array
    {
        $this->assertAdmin($admin);
        return Database::transaction(function () use ($admin, $lessonNo): array {
            $row = $this->requireLesson($lessonNo);
            $this->assertStatus($row, ['draft', 'tested', 'in_review', 'approved', 'needs_update'], 'Bài này đã đăng, không có thay đổi cần duyệt.');
            $previousStatus = $row['status'];
            $required = $this->requiredFor($row);
            $keepVersion = in_array($previousStatus, ['in_review', 'approved'], true) && $row['review_version_id'] !== null;
            $versionId = $keepVersion ? (int) $row['review_version_id'] : $this->snapshots->save($row, 'review', $admin['email']);
            if (!$keepVersion) {
                $this->reviews->supersedePending($lessonNo);
            }
            $existing = array_column($this->reviews->forVersion($versionId), null, 'org');
            foreach (array_diff($required, array_keys($existing)) as $org) {
                $this->reviews->create($lessonNo, $versionId, $org);
            }
            $byAdmin = [];
            foreach ($this->reviews->forVersion($versionId) as $request) {
                if ($request['status'] !== 'pending') {
                    continue;
                }
                $this->reviews->decide((int) $request['id'], [
                    'status' => 'approved',
                    'method' => 'admin',
                    'recorded_by' => $admin['id'],
                    'note' => self::ADMIN_APPROVAL_NOTE,
                    'decided_at' => Clock::nowUtc(),
                ]);
                $byAdmin[] = $request['org'];
            }
            $this->lessons->update($lessonNo, ['status' => 'approved', 'review_version_id' => $versionId]);
            $this->audit->record($admin['id'], 'lesson.admin_approve', (string) $lessonNo, [
                'versionId' => $versionId,
                'fromStatus' => $previousStatus,
                'withoutOrgConfirmation' => $byAdmin,
            ]);
            $this->publishApproved($this->requireLesson($lessonNo), $admin['id']);
            return $this->lessonService->adminView($this->lessons->find($lessonNo));
        });
    }

    /**
     * Điều phối viên xác nhận thay cơ quan (method = proxy). Bắt buộc: tên cơ quan, tên người duyệt,
     * ngày duyệt và tệp/ảnh xác nhận (đã tải lên qua /admin/media).
     *
     * @param array<string, mixed> $evidence
     */
    public function decideProxy(array $admin, int $requestId, mixed $decision, array $evidence, mixed $note): array
    {
        $this->assertAdmin($admin);
        $request = $this->accessibleRequest($admin, $requestId);
        $date = is_string($evidence['date'] ?? null) ? $evidence['date'] : '';
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        if ($parsed === false || $parsed->format('Y-m-d') !== $date || $parsed > new \DateTimeImmutable('today')) {
            throw new HttpException(400, 'Ngày duyệt không hợp lệ (định dạng YYYY-MM-DD, không ở tương lai).');
        }
        $fileUrl = is_string($evidence['fileUrl'] ?? null) ? $evidence['fileUrl'] : '';
        if (!MediaService::isStored($fileUrl, 'evidence')) {
            throw new HttpException(400, 'Cần tải lên tệp hoặc ảnh văn bản xác nhận của cơ quan thẩm định.');
        }
        return $this->decide($request, $decision, $note, [
            'method' => 'proxy',
            'recorded_by' => $admin['id'],
            'evidence_org_name' => Validator::text($evidence['orgName'] ?? null, 'Tên cơ quan', 2, 200),
            'evidence_reviewer_name' => Validator::text($evidence['reviewerName'] ?? null, 'Tên người duyệt', 2, 200),
            'evidence_date' => $date,
            'evidence_url' => $fileUrl,
        ], $admin['id'], 'review.proxy');
    }

    /** Đăng bài: chỉ khi phiên bản đang thẩm định đã được MỌI cơ quan bắt buộc duyệt. */
    public function publish(array $admin, int $lessonNo): array
    {
        $this->assertAdmin($admin);
        return Database::transaction(function () use ($admin, $lessonNo): array {
            $row = $this->requireLesson($lessonNo);
            $this->assertStatus($row, ['approved'], 'Chỉ đăng được bài đã được thẩm định và duyệt.');
            $this->publishApproved($row, $admin['id']);
            return $this->lessonService->adminView($this->lessons->find($lessonNo));
        });
    }

    /** Đưa phiên bản đã duyệt cho người học; kiểm tra lại đủ phê duyệt. Gọi trong giao dịch. */
    private function publishApproved(array $row, string $actorId): void
    {
        $lessonNo = (int) $row['lesson_no'];
        $versionId = (int) $row['review_version_id'];
        $approved = array_column(
            array_filter($this->reviews->forVersion($versionId), static fn(array $r): bool => $r['status'] === 'approved'),
            'org'
        );
        $missing = array_diff($this->requiredFor($row), $approved);
        if ($missing !== []) {
            throw new HttpException(409, 'Phiên bản này chưa được duyệt bởi: ' . implode(', ', array_map(
                static fn(string $o): string => ReviewOrgs::LABELS[$o] ?? $o,
                $missing
            )) . '.');
        }
        $now = Clock::nowUtc();
        $this->content->setPublished($lessonNo, $versionId, $actorId);
        $this->lessons->update($lessonNo, [
            'status' => 'published',
            'last_reviewed_at' => $now,
            'review_due_at' => Clock::inUtc(self::REVIEW_CYCLE),
            'updated_at' => $now,
        ]);
        $this->audit->record($actorId, 'lesson.publish', (string) $lessonNo, ['versionId' => $versionId]);
    }

    /** @return list<string> */
    private function requiredFor(array $row): array
    {
        return $this->reviews->requiredOrgs((int) $row['group_no'], $row['review_tag']) ?: ['ward'];
    }

    /** @param array<string, mixed> $fields */
    private function decide(array $request, mixed $decision, mixed $note, array $fields, string $actorId, string $action): array
    {
        if (!in_array($decision, ['approved', 'changes_requested'], true)) {
            throw new HttpException(400, 'Kết quả thẩm định phải là "approved" hoặc "changes_requested".');
        }
        $note = Validator::optionalText($note, 2000);
        if ($decision === 'changes_requested' && $note === null) {
            throw new HttpException(400, 'Vui lòng ghi rõ nội dung cần sửa.');
        }
        return Database::transaction(function () use ($request, $decision, $note, $fields, $actorId, $action): array {
            $lessonNo = (int) $request['lesson_no'];
            $row = $this->requireLesson($lessonNo);
            if ($request['status'] !== 'pending') {
                throw new HttpException(409, 'Yêu cầu này đã được xử lý hoặc không còn hiệu lực.');
            }
            if ($row['status'] !== 'in_review' || (int) $row['review_version_id'] !== (int) $request['version_id']) {
                throw new HttpException(409, 'Bài đã được sửa sau khi gửi thẩm định; phiên bản này không còn hiệu lực.');
            }
            $this->reviews->decide((int) $request['id'], $fields + [
                'status' => $decision,
                'note' => $note,
                'decided_at' => Clock::nowUtc(),
            ]);

            if ($decision === 'changes_requested') {
                $this->reviews->supersedePending($lessonNo);
                $this->lessons->update($lessonNo, ['status' => 'draft', 'updated_at' => Clock::nowUtc()]);
            } else {
                $all = $this->reviews->forVersion((int) $request['version_id']);
                $pending = array_filter($all, static fn(array $r): bool => $r['status'] !== 'approved');
                if ($pending === []) {
                    $this->lessons->update($lessonNo, ['status' => 'approved', 'updated_at' => Clock::nowUtc()]);
                }
            }
            $this->audit->record($actorId, $action, (string) $lessonNo, [
                'requestId' => (int) $request['id'],
                'versionId' => (int) $request['version_id'],
                'org' => $request['org'],
                'decision' => $decision,
            ]);
            return $this->requestView($this->reviews->find((int) $request['id']) + ['lesson_title' => $row['title']]);
        });
    }

    /** @return array<string, mixed> */
    private function accessibleRequest(array $account, int $requestId): array
    {
        $request = $this->reviews->find($requestId);
        $allowed = $request !== null && (
            $account['role'] === 'admin'
            || ($account['role'] === 'reviewer' && $account['reviewer_org'] === $request['org'])
        );
        if (!$allowed) {
            throw new HttpException(404, 'Không tìm thấy yêu cầu thẩm định.');
        }
        return $request;
    }

    /** @return array<string, mixed> */
    private function requestView(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'lesson' => (int) $r['lesson_no'],
            'lessonTitle' => $r['lesson_title'] ?? null,
            'versionId' => (int) $r['version_id'],
            'org' => $r['org'],
            'orgLabel' => ReviewOrgs::LABELS[$r['org']] ?? $r['org'],
            'status' => $r['status'],
            'method' => $r['method'],
            'methodNote' => $r['method'] === 'admin' ? self::ADMIN_APPROVAL_NOTE : null,
            'evidence' => $r['method'] === 'proxy' ? [
                'orgName' => $r['evidence_org_name'],
                'reviewerName' => $r['evidence_reviewer_name'],
                'date' => $r['evidence_date'],
                'fileUrl' => $r['evidence_url'],
            ] : null,
            'note' => $r['note'],
            'createdAt' => Clock::toIso($r['created_at']),
            'decidedAt' => Clock::toIso($r['decided_at']),
        ];
    }

    /** @param list<string> $allowed */
    private function assertStatus(array $row, array $allowed, string $message): void
    {
        if (!in_array($row['status'], $allowed, true)) {
            throw new HttpException(409, $message);
        }
    }

    /** @return array<string, mixed> */
    private function requireLesson(int $lessonNo): array
    {
        $row = $this->lessons->find($lessonNo);
        if ($row === null || $row['deleted_at'] !== null) {
            throw new HttpException(404, sprintf('Không tìm thấy bài học #%d.', $lessonNo));
        }
        return $row;
    }

    private function assertAdmin(array $account): void
    {
        if ($account['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên (điều phối viên nội dung) được thực hiện thao tác này.');
        }
    }
}
