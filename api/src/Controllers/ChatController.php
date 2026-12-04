<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\ChatService;

/** Trợ lý hỏi đáp. */
final class ChatController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly ChatService $chat,
    ) {
    }

    /** POST /chat/ask {question, quick?} — công khai; không gắn câu hỏi với tài khoản. */
    public function ask(Request $req, array $params): Response
    {
        return Response::json(200, ['answer' => $this->chat->ask($req->body, $req->ip)]);
    }

    /** GET /chat/suggestions — công khai: câu hỏi gợi ý theo dữ liệu đang hiển thị. */
    public function suggestions(Request $req, array $params): Response
    {
        return Response::json(200, ['suggestions' => $this->chat->suggestions()]);
    }

    /** GET /admin/chat/stats */
    public function stats(Request $req, array $params): Response
    {
        return Response::json(200, $this->chat->stats($this->authenticator->required($req)));
    }
}
