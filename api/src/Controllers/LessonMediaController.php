<?php

declare(strict_types=1);

namespace SonTra\Controllers;

use SonTra\Http\Authenticator;
use SonTra\Http\Request;
use SonTra\Http\Response;
use SonTra\Services\LessonMediaService;

/** Ảnh và âm thanh đóng góp cho bài học (Quản trị viên, Tình nguyện viên). */
final class LessonMediaController
{
    public function __construct(
        private readonly Authenticator $authenticator,
        private readonly LessonMediaService $media,
    ) {
    }

    /** GET /photo-tasks?level=easy|full — các bước còn thiếu ảnh Android, kèm hướng dẫn chụp. */
    public function photoTasks(Request $req, array $params): Response
    {
        return Response::json(200, $this->media->photoTasks($this->authenticator->required($req), $req->query['level'] ?? null));
    }

    /** PUT /photo-tasks/{no}/{level}/{step} {imageUrl, imageAlt} */
    public function setStepImage(Request $req, array $params): Response
    {
        $result = $this->media->setStepImage(
            $this->authenticator->required($req),
            (int) $params['no'],
            (string) $params['level'],
            (int) $params['step'],
            $req->body['imageUrl'] ?? null,
            $req->body['imageAlt'] ?? null,
        );
        return Response::json(200, $result);
    }

    /** DELETE /media-slots/{no}/{level}/{step}/image */
    public function removeStepImage(Request $req, array $params): Response
    {
        $result = $this->media->removeStepImage($this->authenticator->required($req), (int) $params['no'], (string) $params['level'], (int) $params['step']);
        return Response::json(200, $result);
    }

    /** GET /media-slots — mọi bài kèm chỗ gắn ảnh, âm thanh. */
    public function slots(Request $req, array $params): Response
    {
        return Response::json(200, $this->media->slots($this->authenticator->required($req)));
    }

    /** PUT /media-slots/{no}/audio {audioUrl, filename?} — âm thanh cho cả bài. */
    public function setLessonAudio(Request $req, array $params): Response
    {
        $result = $this->media->setLessonAudio(
            $this->authenticator->required($req),
            (int) $params['no'],
            $req->body['audioUrl'] ?? null,
            $req->body['filename'] ?? null,
        );
        return Response::json(200, $result);
    }

    /** PUT /media-slots/{no}/{level}/{step}/audio {audioUrl} */
    public function setStepAudio(Request $req, array $params): Response
    {
        $result = $this->media->setStepAudio(
            $this->authenticator->required($req),
            (int) $params['no'],
            (string) $params['level'],
            (int) $params['step'],
            $req->body['audioUrl'] ?? null,
        );
        return Response::json(200, $result);
    }
}
