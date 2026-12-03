<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\AccountService;
use SonTra\Services\EditorialService;

/** Biên tập bài học (2 mức trình bày) và thẩm định chuyên môn (tự duyệt hoặc xác nhận thay). */
final class EditorialController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly EditorialService $editorial,
        private readonly AccountService $accounts,
    ) {
    }

    /** PUT /admin/lessons/{no}/variants {easy?, full?} */
    public function saveVariants(Request $req, array $params): Response
    {
        $lesson = $this->editorial->saveVariants($this->authenticator->required($req), (int) $params['no'], $req->body);
        return Response::json(200, ['lesson' => $lesson]);
    }

    /** PUT /admin/lessons/{no}/meta {area_code?, review_tag?, audience?} */
    public function updateMeta(Request $req, array $params): Response
    {
        return Response::json(200, ['lesson' => $this->editorial->updateMeta($this->authenticator->required($req), (int) $params['no'], $req->body)]);
    }

    /** POST /admin/lessons/{no}/tested */
    public function markTested(Request $req, array $params): Response
    {
        return Response::json(200, ['lesson' => $this->editorial->markTested($this->authenticator->required($req), (int) $params['no'])]);
    }

    /** POST /admin/lessons/{no}/submit-review */
    public function submit(Request $req, array $params): Response
    {
        return Response::json(200, ['lesson' => $this->editorial->submitForReview($this->authenticator->required($req), (int) $params['no'])]);
    }

    /** POST /admin/lessons/{no}/publish */
    public function publish(Request $req, array $params): Response
    {
        return Response::json(200, ['lesson' => $this->editorial->publish($this->authenticator->required($req), (int) $params['no'])]);
    }

    /** POST /admin/lessons/{no}/approve-publish — Quản trị viên phê duyệt và đăng trực tiếp. */
    public function approveAndPublish(Request $req, array $params): Response
    {
        return Response::json(200, ['lesson' => $this->editorial->approveAndPublish($this->authenticator->required($req), (int) $params['no'])]);
    }

    /** GET /reviews?pending=1 */
    public function requests(Request $req, array $params): Response
    {
        $list = $this->editorial->requests($this->authenticator->required($req), $req->queryFlag('pending'));
        return Response::json(200, ['requests' => $list]);
    }

    /** GET /reviews/{id} */
    public function detail(Request $req, array $params): Response
    {
        return Response::json(200, ['request' => $this->editorial->requestDetail($this->authenticator->required($req), (int) $params['id'])]);
    }

    /** POST /reviews/{id}/decision {decision, note, publish?} — người thẩm định tự duyệt. */
    public function decide(Request $req, array $params): Response
    {
        $request = $this->editorial->decideSelf(
            $this->authenticator->required($req),
            (int) $params['id'],
            $req->body['decision'] ?? null,
            $req->body['note'] ?? null,
            ($req->body['publish'] ?? false) === true,
        );
        return Response::json(200, ['request' => $request]);
    }

    /** POST /admin/reviews/{id}/proxy {decision, note, evidence: {orgName, reviewerName, date, fileUrl}} */
    public function proxy(Request $req, array $params): Response
    {
        $evidence = $req->body['evidence'] ?? [];
        $request = $this->editorial->decideProxy(
            $this->authenticator->required($req),
            (int) $params['id'],
            $req->body['decision'] ?? null,
            is_array($evidence) ? $evidence : [],
            $req->body['note'] ?? null,
        );
        return Response::json(200, ['request' => $request]);
    }

    /** POST /admin/reviewers {email, fullName, initialPassword, org} */
    public function createReviewer(Request $req, array $params): Response
    {
        return Response::json(201, ['reviewer' => $this->accounts->createReviewer($this->authenticator->required($req), $req->body)]);
    }
}
