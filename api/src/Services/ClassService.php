<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Domain\Phone;
use SonTra\Repositories\ClassRepository;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Support\Clock;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/**
 * Lớp học tại tổ dân phố thí điểm: lên lịch (để in lịch lớp A4), nhập lại phiếu đăng ký giấy và điểm danh.
 * Tình nguyện viên chỉ thao tác với lớp của tổ được giao; Quản trị viên thì mọi tổ.
 */
final class ClassService
{
    private const MAX_LESSONS = 10;

    public function __construct(
        private readonly ClassRepository $classes,
        private readonly GroupRepository $groups,
        private readonly LessonRepository $lessons,
    ) {
    }

    /** @return list<array<string, mixed>> */
    public function list(array $staff): array
    {
        return array_map([$this, 'view'], $this->classes->list($this->scope($staff)));
    }

    /** @param array<string, mixed> $input {groupId, title, place, startsAt, capacity?, lessonNos?} */
    public function create(array $staff, array $input): array
    {
        $scope = $this->scope($staff);
        $groupId = Validator::int($input['groupId'] ?? null, 'Tổ dân phố', 1, PHP_INT_MAX);
        if ($this->groups->find($groupId) === null || ($scope !== null && !in_array($groupId, $scope, true))) {
            throw new HttpException(403, 'Bạn chỉ được lên lịch lớp cho tổ dân phố mình phụ trách.');
        }
        $lessonNos = $input['lessonNos'] ?? [];
        if (!is_array($lessonNos) || !array_is_list($lessonNos) || count($lessonNos) > self::MAX_LESSONS) {
            throw new HttpException(400, 'Danh sách bài học của buổi không hợp lệ.');
        }
        foreach ($lessonNos as $no) {
            if (!is_int($no) || $this->lessons->find($no) === null) {
                throw new HttpException(400, 'Có bài học không tồn tại trong danh sách.');
            }
        }
        $id = $this->classes->insert([
            'group_id' => $groupId,
            'title' => Validator::text($input['title'] ?? null, 'Tên buổi học', 3, 200),
            'place' => Validator::text($input['place'] ?? null, 'Địa điểm', 3, 200),
            'starts_at' => Validator::isoDateTime($input['startsAt'] ?? null, 'Thời gian'),
            'capacity' => Validator::int($input['capacity'] ?? 20, 'Số chỗ', 1, 200),
            'lesson_nos_json' => json_encode(array_values(array_unique($lessonNos)), JSON_THROW_ON_ERROR),
            'facilitator_id' => $staff['id'],
            'created_by' => $staff['id'],
            'created_at' => Clock::nowUtc(),
        ]);
        return $this->view($this->classes->find($id));
    }

    /** @return list<array<string, mixed>> */
    public function registrations(array $staff, int $sessionId): array
    {
        $this->managedSession($staff, $sessionId);
        return array_map([$this, 'registrationView'], $this->classes->registrations($sessionId));
    }

    /** Nhập lại một dòng của phiếu đăng ký giấy. @param array<string, mixed> $input {fullName, phone?} */
    public function addPaperRegistration(array $staff, int $sessionId, array $input): array
    {
        $session = $this->managedSession($staff, $sessionId);
        if ((int) $session['registered'] >= (int) $session['capacity']) {
            throw new HttpException(409, 'Buổi học đã đủ chỗ.');
        }
        $phone = ($input['phone'] ?? '') === '' || ($input['phone'] ?? null) === null ? null : Phone::normalize($input['phone']);
        $id = $this->classes->addRegistration(
            $sessionId,
            Validator::text($input['fullName'] ?? null, 'Họ tên', 2, 200),
            $phone,
            null,
            'paper',
            $staff['id'],
        );
        return $this->registrationView($this->classes->findRegistration($id));
    }

    public function setAttended(array $staff, int $registrationId, bool $attended): array
    {
        $registration = $this->classes->findRegistration($registrationId);
        if ($registration === null) {
            throw new HttpException(404, 'Không tìm thấy đăng ký.');
        }
        $this->managedSession($staff, (int) $registration['session_id']);
        $this->classes->setAttended($registrationId, $attended);
        return $this->registrationView($this->classes->findRegistration($registrationId));
    }

    /** @return array<string, mixed> */
    private function managedSession(array $staff, int $sessionId): array
    {
        $scope = $this->scope($staff);
        $session = $this->classes->find($sessionId);
        if ($session === null || ($scope !== null && !in_array((int) $session['group_id'], $scope, true))) {
            throw new HttpException(404, 'Không tìm thấy buổi học trong tổ bạn phụ trách.');
        }
        return $session;
    }

    /** @return list<int>|null */
    private function scope(array $staff): ?array
    {
        return match ($staff['role']) {
            'admin' => null,
            'volunteer' => array_map(static fn(array $g): int => (int) $g['id'], $this->groups->forVolunteer($staff['id'])),
            default => throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được quản lý lớp học.'),
        };
    }

    /** @return array<string, mixed> */
    private function view(array $c): array
    {
        return [
            'id' => (int) $c['id'],
            'groupId' => (int) $c['group_id'],
            'groupName' => $c['group_name'],
            'title' => $c['title'],
            'place' => $c['place'],
            'startsAt' => Clock::toIso($c['starts_at']),
            'capacity' => (int) $c['capacity'],
            'lessonNos' => json_decode((string) $c['lesson_nos_json'], true, 512, JSON_THROW_ON_ERROR),
            'facilitatorName' => $c['facilitator_name'],
            'registered' => (int) $c['registered'],
            'attended' => (int) $c['attended'],
        ];
    }

    /** @return array<string, mixed> */
    private function registrationView(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'fullName' => $r['full_name'],
            'phone' => $r['phone'],
            'source' => $r['source'],
            'attended' => (int) $r['attended'] === 1,
        ];
    }
}
