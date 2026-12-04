<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\Portal\PortalService;

/** Lịch công tác, danh bạ điện thoại lấy từ cổng phường và phần quản trị việc lấy dữ liệu. */
final class PortalController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly PortalService $portal,
    ) {
    }

    /** GET /portal/schedule — công khai */
    public function schedule(Request $req, array $params): Response
    {
        return Response::json(200, $this->portal->schedule());
    }

    /** GET /portal/directory — công khai */
    public function directory(Request $req, array $params): Response
    {
        return Response::json(200, $this->portal->directory());
    }

    /** GET /admin/portal */
    public function status(Request $req, array $params): Response
    {
        return Response::json(200, $this->portal->status($this->authenticator->required($req)));
    }

    /** POST /admin/portal/sync */
    public function sync(Request $req, array $params): Response
    {
        return Response::json(200, $this->portal->syncNow($this->authenticator->required($req), $req->body['feed'] ?? 'all'));
    }

    /** PUT /admin/portal/settings */
    public function settings(Request $req, array $params): Response
    {
        return Response::json(200, $this->portal->setShowPhones($this->authenticator->required($req), $req->body['showPhones'] ?? null));
    }
}
