<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Http\SessionCookie;
use SonTra\Services\PrivacyService;

/** Xem, tải và xóa dữ liệu cá nhân của chính mình (B10). */
final class PrivacyController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly PrivacyService $privacy,
    ) {
    }

    /** GET /me/data */
    public function export(Request $req, array $params): Response
    {
        return Response::json(200, ['data' => $this->privacy->export($this->authenticator->required($req))]);
    }

    /** POST /me/delete {confirm: "XÓA"} — xóa dữ liệu định danh và đăng xuất. */
    public function delete(Request $req, array $params): Response
    {
        $this->privacy->deleteAccount($this->authenticator->required($req), $req->body['confirm'] ?? null);
        return Response::json(200, ['message' => 'Đã xóa dữ liệu cá nhân của bạn khỏi hệ thống.'], [
            'Set-Cookie' => SessionCookie::clear(),
        ]);
    }
}
