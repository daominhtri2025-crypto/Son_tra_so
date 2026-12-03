<?php

declare(strict_types=1);

namespace SonTra\Http;

use SonTra\Controllers\AdminController;
use SonTra\Controllers\AssessmentController;
use SonTra\Controllers\AuthController;
use SonTra\Controllers\CommunityController;
use SonTra\Controllers\ContentController;
use SonTra\Controllers\HeroController;
use SonTra\Controllers\LearnerController;
use SonTra\Controllers\PrivacyController;

/** Bảng định tuyến API. Đường dẫn không kèm tiền tố /api. */
final class Routes
{
    public static function register(Router $router, Container $c): void
    {
        $auth = $c->get(AuthController::class);
        $content = $c->get(ContentController::class);
        $learner = $c->get(LearnerController::class);
        $assessment = $c->get(AssessmentController::class);
        $admin = $c->get(AdminController::class);
        $hero = $c->get(HeroController::class);
        $community = $c->get(CommunityController::class);
        $privacy = $c->get(PrivacyController::class);

        // Xác thực và hồ sơ
        $router->add('GET', '/me', [$auth, 'me']);
        $router->add('POST', '/auth/register', [$auth, 'register']);
        $router->add('POST', '/auth/login', [$auth, 'login']);
        $router->add('POST', '/auth/google', [$auth, 'google']);
        $router->add('POST', '/auth/card', [$auth, 'cardLogin']);
        $router->add('POST', '/auth/phone', [$auth, 'phoneLogin']);
        $router->add('POST', '/auth/logout', [$auth, 'logout']);
        $router->add('POST', '/auth/forgot-password', [$auth, 'forgotPassword']);
        $router->add('POST', '/auth/reset-password', [$auth, 'resetPassword']);
        $router->add('POST', '/auth/change-password', [$auth, 'forcedPasswordChange']);
        $router->add('POST', '/profile', [$auth, 'updateProfile']);
        $router->add('POST', '/profile/password', [$auth, 'changePassword']);

        // Quyền riêng tư: xem/tải và xóa dữ liệu của chính mình
        $router->add('GET', '/me/data', [$privacy, 'export']);
        $router->add('POST', '/me/delete', [$privacy, 'delete']);

        // Nội dung công khai (học viên, khách): bài học và bản tin
        $router->add('GET', '/lessons', [$content, 'lessons']);
        $router->add('GET', '/news', [$content, 'news']);
        $router->add('GET', '/hero-slides', [$hero, 'publicList']);
        $router->add('POST', '/lessons/{no}/check', [$learner, 'check']);

        // Học viên: tiến độ
        $router->add('GET', '/progress', [$learner, 'mine']);
        $router->add('PUT', '/progress', [$learner, 'update']);
        $router->add('POST', '/progress/merge', [$learner, 'merge']);
        $router->add('POST', '/lessons/{no}/answer', [$learner, 'answer']);

        // Tình nguyện viên & Quản trị viên: phiếu quan sát và bảng tổng hợp
        $router->add('GET', '/learners', [$assessment, 'learners']);
        $router->add('GET', '/assessments', [$assessment, 'list']);
        $router->add('POST', '/assessments', [$assessment, 'create']);
        $router->add('GET', '/dashboard', [$assessment, 'dashboard']);

        // Tổ dân phố và thẻ học viên (TNV chỉ trong tổ được giao)
        $router->add('GET', '/groups', [$community, 'groups']);
        $router->add('POST', '/volunteer/learners', [$community, 'createLearner']);
        $router->add('GET', '/volunteer/learners', [$community, 'lookup']);
        $router->add('POST', '/volunteer/learners/{id}/pin', [$community, 'resetPin']);
        $router->add('POST', '/volunteer/learners/{id}/cards', [$community, 'issueCard']);
        $router->add('DELETE', '/volunteer/learners/{id}/cards', [$community, 'revokeCards']);

        // Quản trị viên
        $router->add('GET', '/admin/users', [$admin, 'users']);
        $router->add('GET', '/admin/progress', [$admin, 'progress']);
        $router->add('POST', '/admin/volunteers', [$admin, 'createVolunteer']);
        $router->add('PUT', '/admin/accounts/{id}', [$admin, 'updateAccount']);
        $router->add('POST', '/admin/groups', [$community, 'createGroup']);
        $router->add('PUT', '/admin/groups/{id}/volunteers', [$community, 'assignVolunteers']);
        $router->add('GET', '/admin/lessons', [$content, 'lessons']);
        $router->add('POST', '/admin/lessons', [$content, 'createLesson']);
        $router->add('PUT', '/admin/lessons/{no}', [$content, 'updateLesson']);
        $router->add('DELETE', '/admin/lessons/{no}', [$content, 'deleteLesson']);
        $router->add('POST', '/admin/lessons/{no}/toggle', [$content, 'toggleLesson']);
        $router->add('POST', '/admin/lessons/{no}/restore', [$content, 'restoreLesson']);
        $router->add('GET', '/admin/lesson-versions', [$content, 'lessonVersions']);
        $router->add('POST', '/admin/media', [$content, 'uploadMedia']);
        $router->add('GET', '/admin/hero-slides', [$hero, 'adminList']);
        $router->add('POST', '/admin/hero-slides', [$hero, 'create']);
        $router->add('PUT', '/admin/hero-slides/mode', [$hero, 'setMode']);
        $router->add('PUT', '/admin/hero-slides/{id}', [$hero, 'update']);
        $router->add('DELETE', '/admin/hero-slides/{id}', [$hero, 'delete']);
        $router->add('POST', '/admin/hero-slides/order', [$hero, 'reorder']);
        $router->add('POST', '/admin/news', [$content, 'createNews']);
        $router->add('POST', '/admin/news/{id}/toggle', [$content, 'toggleNews']);
        $router->add('POST', '/admin/news/sync', [$content, 'syncNews']);
    }
}
