<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\CardLoginService;
use SonTra\Services\CommunityService;

/** Tổ dân phố (Quản trị viên) và cấp thẻ học viên tại tổ (Tình nguyện viên). */
final class CommunityController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly CommunityService $community,
        private readonly CardLoginService $cards,
    ) {
    }

    /** GET /groups */
    public function groups(Request $req, array $params): Response
    {
        return Response::json(200, ['groups' => $this->community->groupsFor($this->authenticator->required($req))]);
    }

    /** POST /admin/groups {name} */
    public function createGroup(Request $req, array $params): Response
    {
        $group = $this->community->createGroup($this->authenticator->required($req), $req->body['name'] ?? null);
        return Response::json(201, ['group' => $group]);
    }

    /** PUT /admin/groups/{id}/volunteers {volunteerIds: string[]} */
    public function assignVolunteers(Request $req, array $params): Response
    {
        $group = $this->community->assignVolunteers(
            $this->authenticator->required($req),
            (int) $params['id'],
            $req->body['volunteerIds'] ?? null,
        );
        return Response::json(200, ['group' => $group]);
    }

    /** POST /volunteer/learners {fullName, phone?, groupId, consent} — trả PIN và token thẻ MỘT lần. */
    public function createLearner(Request $req, array $params): Response
    {
        return Response::json(201, $this->cards->createLearner($this->authenticator->required($req), $req->body));
    }

    /** GET /volunteer/learners?phone=… */
    public function lookup(Request $req, array $params): Response
    {
        $learner = $this->cards->lookupByPhone($this->authenticator->required($req), $req->query['phone'] ?? null);
        return Response::json(200, ['learner' => $learner]);
    }

    /** POST /volunteer/learners/{id}/pin */
    public function resetPin(Request $req, array $params): Response
    {
        return Response::json(200, $this->cards->resetPin($this->authenticator->required($req), (string) $params['id']));
    }

    /** POST /volunteer/learners/{id}/cards {revokeOld?: bool} */
    public function issueCard(Request $req, array $params): Response
    {
        $result = $this->cards->issueCard(
            $this->authenticator->required($req),
            (string) $params['id'],
            ($req->body['revokeOld'] ?? false) === true,
        );
        return Response::json(201, $result);
    }

    /** DELETE /volunteer/learners/{id}/cards */
    public function revokeCards(Request $req, array $params): Response
    {
        return Response::json(200, ['learner' => $this->cards->revokeCards($this->authenticator->required($req), (string) $params['id'])]);
    }
}
