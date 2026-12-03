<?php

declare(strict_types=1);

namespace SonTra\Services;

use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Support\HttpException;
use SonTra\Support\Validator;

/** Tổ dân phố và phạm vi phụ trách của tình nguyện viên. */
final class CommunityService
{
    public function __construct(
        private readonly GroupRepository $groups,
        private readonly UserRepository $users,
    ) {
    }

    /**
     * Quản trị viên: mọi tổ kèm danh sách TNV được giao. Tình nguyện viên: chỉ các tổ của mình.
     *
     * @return list<array<string, mixed>>
     */
    public function groupsFor(array $account): array
    {
        if ($account['role'] === 'admin') {
            return array_map(fn(array $g): array => $this->view($g) + ['volunteerIds' => $this->groups->volunteerIds((int) $g['id'])],
                $this->groups->all());
        }
        if ($account['role'] === 'volunteer') {
            return array_map([$this, 'view'], $this->groups->forVolunteer($account['id']));
        }
        throw new HttpException(403, 'Chỉ Tình nguyện viên hoặc Quản trị viên được xem danh sách tổ dân phố.');
    }

    /** @return array<string, mixed> */
    public function createGroup(array $admin, mixed $name): array
    {
        $this->assertAdmin($admin);
        $name = Validator::text($name, 'Tên tổ dân phố', 2, 120);
        if ($this->groups->findByName($name) !== null) {
            throw new HttpException(409, 'Tổ dân phố này đã có trong danh sách.');
        }
        $id = $this->groups->create($name);
        return $this->view($this->groups->find($id)) + ['volunteerIds' => []];
    }

    /** @return array<string, mixed> */
    public function assignVolunteers(array $admin, int $groupId, mixed $volunteerIds): array
    {
        $this->assertAdmin($admin);
        $group = $this->groups->find($groupId);
        if ($group === null) {
            throw new HttpException(404, 'Tổ dân phố không tồn tại.');
        }
        if (!is_array($volunteerIds) || !array_is_list($volunteerIds)) {
            throw new HttpException(400, 'Danh sách tình nguyện viên không hợp lệ.');
        }
        $ids = array_values(array_unique(array_map('strval', $volunteerIds)));
        foreach ($ids as $id) {
            $account = $this->users->findById($id);
            if ($account === null || $account['role'] !== 'volunteer') {
                throw new HttpException(400, 'Chỉ giao tổ dân phố cho tài khoản Tình nguyện viên.');
            }
        }
        $this->groups->replaceVolunteers($groupId, $ids);
        return $this->view($group) + ['volunteerIds' => $this->groups->volunteerIds($groupId)];
    }

    /** @param array<string, mixed> $row */
    private function view(array $row): array
    {
        return ['id' => (int) $row['id'], 'name' => $row['name'], 'isPilot' => (int) ($row['is_pilot'] ?? 0) === 1];
    }

    private function assertAdmin(array $account): void
    {
        if ($account['role'] !== 'admin') {
            throw new HttpException(403, 'Chỉ Quản trị viên mới có quyền này.');
        }
    }
}
