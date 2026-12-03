<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\ClassService;
use SonTra\Services\JobsService;
use SonTra\Services\LoginGuard;
use SonTra\Services\SupportService;

/** Hỗ trợ (gọi hỗ trợ, nhờ gọi lại, ca trực), lớp học tại tổ dân phố và tác vụ nền. */
final class SupportController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly SupportService $support,
        private readonly ClassService $classes,
        private readonly JobsService $jobs,
        private readonly LoginGuard $guard,
    ) {
    }

    /** GET /support/info — công khai */
    public function info(Request $req, array $params): Response
    {
        return Response::json(200, $this->support->info() + ['groups' => $this->support->publicGroups()]);
    }

    /** POST /support/requests — công khai (khách hoặc đã đăng nhập) */
    public function createRequest(Request $req, array $params): Response
    {
        $result = $this->support->createRequest($this->authenticator->optional($req), $req->body, $req->ip);
        return Response::json($result['created'] ? 201 : 200, ['request' => $result['request']]);
    }

    /** GET /volunteer/support-requests */
    public function queue(Request $req, array $params): Response
    {
        return Response::json(200, ['requests' => $this->support->queue($this->authenticator->required($req))]);
    }

    /** PUT /volunteer/support-requests/{id} {status, note?} */
    public function updateRequest(Request $req, array $params): Response
    {
        $request = $this->support->updateRequest($this->authenticator->required($req), (int) $params['id'], $req->body);
        return Response::json(200, ['request' => $request]);
    }

    /** PUT /admin/support/phone {phone} */
    public function setPhone(Request $req, array $params): Response
    {
        return Response::json(200, $this->support->setPhone($this->authenticator->required($req), $req->body['phone'] ?? null));
    }

    /** GET /support/shifts */
    public function shifts(Request $req, array $params): Response
    {
        return Response::json(200, ['shifts' => $this->support->shifts($this->authenticator->required($req))]);
    }

    /** POST /admin/support/shifts {volunteerId, phone, startsAt, endsAt} */
    public function createShift(Request $req, array $params): Response
    {
        return Response::json(201, ['shifts' => $this->support->createShift($this->authenticator->required($req), $req->body)]);
    }

    /** DELETE /admin/support/shifts/{id} */
    public function deleteShift(Request $req, array $params): Response
    {
        $this->support->deleteShift($this->authenticator->required($req), (int) $params['id']);
        return Response::json(200, ['success' => true]);
    }

    /** GET /classes */
    public function classes(Request $req, array $params): Response
    {
        return Response::json(200, ['classes' => $this->classes->list($this->authenticator->required($req))]);
    }

    /** POST /classes {groupId, title, place, startsAt, capacity?, lessonNos?} */
    public function createClass(Request $req, array $params): Response
    {
        return Response::json(201, ['class' => $this->classes->create($this->authenticator->required($req), $req->body)]);
    }

    /** GET /classes/{id}/registrations */
    public function registrations(Request $req, array $params): Response
    {
        $list = $this->classes->registrations($this->authenticator->required($req), (int) $params['id']);
        return Response::json(200, ['registrations' => $list]);
    }

    /** POST /classes/{id}/registrations {fullName, phone?} — nhập lại phiếu đăng ký giấy */
    public function addRegistration(Request $req, array $params): Response
    {
        $row = $this->classes->addPaperRegistration($this->authenticator->required($req), (int) $params['id'], $req->body);
        return Response::json(201, ['registration' => $row]);
    }

    /** PUT /class-registrations/{id} {attended} */
    public function setAttended(Request $req, array $params): Response
    {
        $row = $this->classes->setAttended($this->authenticator->required($req), (int) $params['id'], ($req->body['attended'] ?? false) === true);
        return Response::json(200, ['registration' => $row]);
    }

    /** POST /jobs/run — header X-Jobs-Token; dùng cho dịch vụ cron trực tuyến khi hosting không có Cron. */
    public function runJobs(Request $req, array $params): Response
    {
        $this->guard->throttle('jobs', $req->ip, 12, 3600);
        return Response::json(200, $this->jobs->runWithToken($req->header('x-jobs-token')));
    }

    /** POST /admin/jobs/run-if-due — trang quản trị tự gọi khi mở */
    public function runJobsIfDue(Request $req, array $params): Response
    {
        return Response::json(200, $this->jobs->runIfDue($this->authenticator->required($req)));
    }
}
