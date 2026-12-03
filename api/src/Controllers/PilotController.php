<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\CardLoginService;
use SonTra\Services\ObservationService;
use SonTra\Services\PilotReportService;

/** Giai đoạn 1: khung năng lực, phiếu quan sát trước–sau, in thẻ hàng loạt, tổ thí điểm, chỉ số a/b/c. */
final class PilotController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly ObservationService $observations,
        private readonly CardLoginService $cards,
        private readonly PilotReportService $report,
    ) {
    }

    /** GET /competency — công khai: 8 miền, 4 mức, các gói học, câu hỏi tự tin. */
    public function framework(Request $req, array $params): Response
    {
        return Response::json(200, $this->observations->framework());
    }

    /** POST /volunteer/observations */
    public function record(Request $req, array $params): Response
    {
        $result = $this->observations->record($this->authenticator->required($req), $req->body);
        return Response::json($result['created'] ? 201 : 200, ['session' => $result['session']]);
    }

    /** GET /volunteer/learners/{id}/observations */
    public function learnerObservations(Request $req, array $params): Response
    {
        return Response::json(200, ['sessions' => $this->observations->forLearner($this->authenticator->required($req), (string) $params['id'])]);
    }

    /** PUT /volunteer/learners/{id}/profile {persona?, birthYearBand?, priority?} */
    public function updateProfile(Request $req, array $params): Response
    {
        return Response::json(200, ['learner' => $this->cards->updateProfile($this->authenticator->required($req), (string) $params['id'], $req->body)]);
    }

    /** GET /volunteer/groups/{id}/learners */
    public function groupLearners(Request $req, array $params): Response
    {
        return Response::json(200, ['learners' => $this->observations->groupLearners($this->authenticator->required($req), (int) $params['id'])]);
    }

    /** POST /volunteer/groups/{id}/cards {learnerIds?: string[], revokeOld?: bool} — thẻ + PIN mới hàng loạt. */
    public function batchCards(Request $req, array $params): Response
    {
        $ids = $req->body['learnerIds'] ?? null;
        $cards = $this->cards->issueBatch(
            $this->authenticator->required($req),
            (int) $params['id'],
            is_array($ids) && array_is_list($ids) ? array_map('strval', $ids) : null,
            ($req->body['revokeOld'] ?? false) === true,
        );
        return Response::json(201, ['cards' => $cards]);
    }

    /** PUT /admin/groups/{id}/pilot {isPilot: bool} */
    public function setPilot(Request $req, array $params): Response
    {
        return Response::json(200, $this->report->setPilot($this->authenticator->required($req), (int) $params['id'], $req->body['isPilot'] ?? null));
    }

    /** GET /admin/pilot/metrics */
    public function metrics(Request $req, array $params): Response
    {
        return Response::json(200, $this->report->metrics($this->authenticator->required($req)));
    }
}
