<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\ProgressService;

final class LearnerController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly ProgressService $progress,
    ) {
    }

    public function mine(Request $req, array $params): Response
    {
        return Response::json(200, ['progress' => $this->progress->forLearner($this->authenticator->required($req))]);
    }

    public function update(Request $req, array $params): Response
    {
        $row = $this->progress->update($this->authenticator->required($req), $req->body);
        return Response::json(200, ['progress' => $row]);
    }

    /** POST /lessons/{no}/check — khách chưa đăng nhập tự kiểm tra đáp án; không lưu gì (B1). */
    public function check(Request $req, array $params): Response
    {
        return Response::json(200, $this->progress->checkAnswer((int) $params['no'], $req->body['choice'] ?? null));
    }

    /** POST /progress/merge {items: [...]} — gộp tiến độ đã học khi chưa đăng nhập. */
    public function merge(Request $req, array $params): Response
    {
        $rows = $this->progress->mergeGuest($this->authenticator->required($req), $req->body['items'] ?? null);
        return Response::json(200, ['progress' => $rows]);
    }

    /** @param array<string, mixed> $params */
    public function answer(Request $req, array $params): Response
    {
        $result = $this->progress->answerQuiz($this->authenticator->required($req), (int) $params['no'], $req->body['choice'] ?? null);
        return Response::json(200, $result);
    }
}
