<?php

declare(strict_types=1);

namespace SonTra\Http;

use SonTra\Controllers\AdminController;
use SonTra\Controllers\AssessmentController;
use SonTra\Controllers\AuthController;
use SonTra\Controllers\ChatController;
use SonTra\Controllers\CommunityController;
use SonTra\Controllers\EditorialController;
use SonTra\Controllers\ContentController;
use SonTra\Controllers\HealthController;
use SonTra\Controllers\HeroController;
use SonTra\Controllers\LearnerController;
use SonTra\Controllers\LessonMediaController;
use SonTra\Controllers\PilotController;
use SonTra\Controllers\PortalController;
use SonTra\Controllers\PrivacyController;
use SonTra\Controllers\SupportController;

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
        $editorial = $c->get(EditorialController::class);
        $lessonMedia = $c->get(LessonMediaController::class);
        $support = $c->get(SupportController::class);
        $pilot = $c->get(PilotController::class);
        $chat = $c->get(ChatController::class);
        $portal = $c->get(PortalController::class);

        // Kiểm tra sau deploy: CSDL và migration chưa chạy
        $router->add('GET', '/health', [$c->get(HealthController::class), 'show']);

        // Xác thực và hồ sơ
        $router->add('GET', '/me', [$auth, 'me']);
        $router->add('POST', '/auth/register', [$auth, 'register']);
        $router->add('POST', '/auth/login', [$auth, 'login']);
        $router->add('POST', '/auth/google', [$auth, 'google']);
        $router->add('POST', '/auth/card', [$auth, 'cardLogin']);
        $router->add('POST', '/auth/phone', [$auth, 'phoneLogin']);
        $router->add('POST', '/auth/logout', [$auth, 'logout']);
        $router->add('POST', '/auth/heartbeat', [$auth, 'heartbeat']);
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
        $router->add('GET', '/portal/schedule', [$portal, 'schedule']);
        $router->add('GET', '/portal/directory', [$portal, 'directory']);
        $router->add('POST', '/lessons/{no}/check', [$learner, 'check']);

        // Trợ lý hỏi đáp: công khai; thống kê cho Quản trị viên
        $router->add('POST', '/chat/ask', [$chat, 'ask']);
        $router->add('GET', '/chat/suggestions', [$chat, 'suggestions']);
        $router->add('GET', '/admin/chat/stats', [$chat, 'stats']);

        // Hỗ trợ: công khai (gọi hỗ trợ, nhờ gọi lại)
        $router->add('GET', '/competency', [$pilot, 'framework']);
        $router->add('GET', '/photo-tasks', [$lessonMedia, 'photoTasks']);
        $router->add('PUT', '/photo-tasks/{no}/{level}/{step}', [$lessonMedia, 'setStepImage']);
        $router->add('GET', '/media-slots', [$lessonMedia, 'slots']);
        $router->add('PUT', '/media-slots/{no}/audio', [$lessonMedia, 'setLessonAudio']);
        $router->add('PUT', '/media-slots/{no}/{level}/{step}/audio', [$lessonMedia, 'setStepAudio']);
        $router->add('DELETE', '/media-slots/{no}/{level}/{step}/image', [$lessonMedia, 'removeStepImage']);
        $router->add('GET', '/support/info', [$support, 'info']);
        $router->add('POST', '/support/requests', [$support, 'createRequest']);

        // Tác vụ nền gọi bằng token (khi hosting không có Cron)
        $router->add('POST', '/jobs/run', [$support, 'runJobs']);

        // Thẩm định chuyên môn: người thẩm định (tự duyệt) và Quản trị viên
        $router->add('GET', '/reviews', [$editorial, 'requests']);
        $router->add('GET', '/reviews/{id}', [$editorial, 'detail']);
        $router->add('POST', '/reviews/{id}/decision', [$editorial, 'decide']);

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

        // Hàng đợi nhờ gọi lại, ca trực, lớp học tại tổ dân phố (TNV theo tổ, Quản trị viên mọi tổ)
        $router->add('POST', '/volunteer/observations', [$pilot, 'record']);
        $router->add('GET', '/volunteer/learners/{id}/observations', [$pilot, 'learnerObservations']);
        $router->add('PUT', '/volunteer/learners/{id}/profile', [$pilot, 'updateProfile']);
        $router->add('GET', '/volunteer/groups/{id}/learners', [$pilot, 'groupLearners']);
        $router->add('POST', '/volunteer/groups/{id}/cards', [$pilot, 'batchCards']);
        $router->add('GET', '/volunteer/support-requests', [$support, 'queue']);
        $router->add('PUT', '/volunteer/support-requests/{id}', [$support, 'updateRequest']);
        $router->add('GET', '/support/shifts', [$support, 'shifts']);
        $router->add('GET', '/classes', [$support, 'classes']);
        $router->add('POST', '/classes', [$support, 'createClass']);
        $router->add('GET', '/classes/{id}/registrations', [$support, 'registrations']);
        $router->add('POST', '/classes/{id}/registrations', [$support, 'addRegistration']);
        $router->add('PUT', '/class-registrations/{id}', [$support, 'setAttended']);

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
        $router->add('PUT', '/admin/lessons/{no}/variants', [$editorial, 'saveVariants']);
        $router->add('PUT', '/admin/lessons/{no}/meta', [$editorial, 'updateMeta']);
        $router->add('POST', '/admin/lessons/{no}/tested', [$editorial, 'markTested']);
        $router->add('POST', '/admin/lessons/{no}/submit-review', [$editorial, 'submit']);
        $router->add('POST', '/admin/lessons/{no}/publish', [$editorial, 'publish']);
        $router->add('POST', '/admin/lessons/{no}/approve-publish', [$editorial, 'approveAndPublish']);
        $router->add('POST', '/admin/reviews/{id}/proxy', [$editorial, 'proxy']);
        $router->add('POST', '/admin/reviewers', [$editorial, 'createReviewer']);
        $router->add('PUT', '/admin/groups/{id}/pilot', [$pilot, 'setPilot']);
        $router->add('GET', '/admin/pilot/metrics', [$pilot, 'metrics']);
        $router->add('PUT', '/admin/support/phone', [$support, 'setPhone']);
        $router->add('POST', '/admin/support/shifts', [$support, 'createShift']);
        $router->add('DELETE', '/admin/support/shifts/{id}', [$support, 'deleteShift']);
        $router->add('POST', '/admin/jobs/run-if-due', [$support, 'runJobsIfDue']);
        $router->add('POST', '/admin/media', [$content, 'uploadMedia']);
        $router->add('GET', '/admin/hero-slides', [$hero, 'adminList']);
        $router->add('POST', '/admin/hero-slides', [$hero, 'create']);
        $router->add('PUT', '/admin/hero-slides/mode', [$hero, 'setMode']);
        $router->add('PUT', '/admin/hero-slides/{id}', [$hero, 'update']);
        $router->add('DELETE', '/admin/hero-slides/{id}', [$hero, 'delete']);
        $router->add('POST', '/admin/hero-slides/order', [$hero, 'reorder']);
        $router->add('POST', '/admin/news', [$content, 'createNews']);
        $router->add('PUT', '/admin/news/{id}', [$content, 'updateNews']);
        $router->add('POST', '/admin/news/{id}/toggle', [$content, 'toggleNews']);
        $router->add('POST', '/admin/news/sync', [$content, 'syncNews']);
        $router->add('GET', '/admin/portal', [$portal, 'status']);
        $router->add('POST', '/admin/portal/sync', [$portal, 'sync']);
        $router->add('PUT', '/admin/portal/settings', [$portal, 'settings']);
    }
}
