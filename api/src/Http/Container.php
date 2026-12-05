<?php

declare(strict_types=1);

namespace SonTra\Http;

use SonTra\Controllers\AdminController;
use SonTra\Controllers\AssessmentController;
use SonTra\Controllers\AuthController;
use SonTra\Controllers\CommunityController;
use SonTra\Controllers\EditorialController;
use SonTra\Controllers\LessonMediaController;
use SonTra\Controllers\ChatController;
use SonTra\Controllers\SupportController;
use SonTra\Controllers\ContentController;
use SonTra\Controllers\HeroController;
use SonTra\Controllers\PortalController;
use SonTra\Repositories\PortalRepository;
use SonTra\Services\Portal\PortalImageStore;
use SonTra\Services\Portal\PortalService;
use SonTra\Services\Portal\PortalSyncService;
use SonTra\Services\Portal\SontraParser;
use SonTra\Support\HostBoundFetcher;
use SonTra\Support\PageFetcher;
use SonTra\Controllers\LearnerController;
use SonTra\Controllers\PilotController;
use SonTra\Controllers\PrivacyController;
use SonTra\Repositories\AssessmentRepository;
use SonTra\Repositories\AuditRepository;
use SonTra\Repositories\GroupRepository;
use SonTra\Repositories\LearnerProfileRepository;
use SonTra\Repositories\LoginCardRepository;
use SonTra\Repositories\ClassRepository;
use SonTra\Repositories\LessonContentRepository;
use SonTra\Repositories\LessonRepository;
use SonTra\Repositories\CompetencyRepository;
use SonTra\Repositories\MaintenanceRepository;
use SonTra\Repositories\ObservationRepository;
use SonTra\Repositories\PilotRepository;
use SonTra\Repositories\SettingsRepository;
use SonTra\Repositories\ReviewRepository;
use SonTra\Repositories\SupportRepository;
use SonTra\Repositories\HeroRepository;
use SonTra\Repositories\NewsRepository;
use SonTra\Repositories\ProgressRepository;
use SonTra\Repositories\RateLimitRepository;
use SonTra\Repositories\SessionRepository;
use SonTra\Repositories\UserRepository;
use SonTra\Services\AccountService;
use SonTra\Services\AssessmentService;
use SonTra\Services\AuthService;
use SonTra\Services\CardLoginService;
use SonTra\Services\ClassService;
use SonTra\Services\EditorialService;
use SonTra\Services\LessonMediaService;
use SonTra\Services\JobsService;
use SonTra\Services\Assistant\SiteKnowledge;
use SonTra\Services\ChatService;
use SonTra\Services\SupportService;
use SonTra\Repositories\ChatRepository;
use SonTra\Services\CommunityService;
use SonTra\Services\LoginGuard;
use SonTra\Services\ContentSeeder;
use SonTra\Services\ObservationService;
use SonTra\Services\PilotReportService;
use SonTra\Services\PrivacyService;
use SonTra\Services\PasswordBreachChecker;
use SonTra\Services\PasswordPolicy;
use SonTra\Services\PasswordResetService;
use SonTra\Support\Mailer;
use SonTra\Support\PhpMailer;
use SonTra\Support\SmtpMailer;
use SonTra\Support\Env;
use SonTra\Services\DashboardService;
use SonTra\Services\GoogleTokenVerifier;
use SonTra\Services\LessonService;
use SonTra\Services\LessonSnapshots;
use SonTra\Services\MediaService;
use SonTra\Services\HeroService;
use SonTra\Services\NewsService;
use SonTra\Services\ProgressService;

/**
 * Container thủ công: ghép Repository → Service → Controller (Dependency Injection không cần thư viện).
 * Mỗi đối tượng được tạo một lần cho một request.
 */
final class Container
{
    private array $instances = [];

    /** Thay thế một phụ thuộc (dùng trong kiểm thử, ví dụ thư giả hoặc dịch vụ mạng giả). */
    public function override(string $class, object $instance): void
    {
        $this->instances[$class] = $instance;
    }

    public function get(string $class): object
    {
        return $this->instances[$class] ??= $this->build($class);
    }

    /** Chọn bộ gửi thư: SMTP nếu MAIL_DRIVER=smtp hoặc có SMTP_HOST; ngược lại dùng hàm mail() của PHP. */
    private function mailer(): Mailer
    {
        $driver = Env::get('MAIL_DRIVER') ?: (Env::get('SMTP_HOST') !== '' ? 'smtp' : 'mail');
        return $driver === 'smtp' ? SmtpMailer::fromEnv() : new PhpMailer();
    }

    private function build(string $class): object
    {
        return match ($class) {
            UserRepository::class, SessionRepository::class, RateLimitRepository::class,
            LessonRepository::class, ProgressRepository::class, AssessmentRepository::class,
            NewsRepository::class, HeroRepository::class, PortalRepository::class, SontraParser::class, GroupRepository::class, LearnerProfileRepository::class,
            LoginCardRepository::class, AuditRepository::class, LessonContentRepository::class, ReviewRepository::class,
            SupportRepository::class, ClassRepository::class, SettingsRepository::class, MaintenanceRepository::class, CompetencyRepository::class, ObservationRepository::class,
            PilotRepository::class, ChatRepository::class => new $class(),
            GoogleTokenVerifier::class, MediaService::class, \SonTra\Controllers\HealthController::class => new $class(),
            PasswordBreachChecker::class => new PasswordBreachChecker(),
            Mailer::class => $this->mailer(),
            PasswordPolicy::class => new PasswordPolicy($this->get(PasswordBreachChecker::class)),
            PasswordResetService::class => new PasswordResetService(
                $this->get(UserRepository::class),
                $this->get(SessionRepository::class),
                $this->get(RateLimitRepository::class),
                $this->get(PasswordPolicy::class),
                $this->get(Mailer::class),
            ),
            LoginGuard::class => new LoginGuard(
                $this->get(UserRepository::class),
                $this->get(RateLimitRepository::class),
            ),
            AuthService::class => new AuthService(
                $this->get(UserRepository::class),
                $this->get(SessionRepository::class),
                $this->get(LoginGuard::class),
                $this->get(GoogleTokenVerifier::class),
                $this->get(PasswordPolicy::class),
            ),
            CardLoginService::class => new CardLoginService(
                $this->get(UserRepository::class),
                $this->get(LearnerProfileRepository::class),
                $this->get(LoginCardRepository::class),
                $this->get(GroupRepository::class),
                $this->get(AuditRepository::class),
                $this->get(LoginGuard::class),
                $this->get(AuthService::class),
            ),
            CommunityService::class => new CommunityService(
                $this->get(GroupRepository::class),
                $this->get(UserRepository::class),
            ),
            PrivacyService::class => new PrivacyService(
                $this->get(UserRepository::class),
                $this->get(LearnerProfileRepository::class),
                $this->get(LoginCardRepository::class),
                $this->get(SessionRepository::class),
                $this->get(ProgressRepository::class),
                $this->get(AssessmentRepository::class),
                $this->get(AuditRepository::class),
                $this->get(SupportRepository::class),
                $this->get(ClassRepository::class),
                $this->get(ObservationRepository::class),
            ),
            EditorialService::class => new EditorialService(
                $this->get(LessonRepository::class),
                $this->get(LessonContentRepository::class),
                $this->get(ReviewRepository::class),
                $this->get(LessonSnapshots::class),
                $this->get(LessonService::class),
                $this->get(AuditRepository::class),
            ),
            LessonMediaService::class => new LessonMediaService(
                $this->get(LessonRepository::class),
                $this->get(LessonContentRepository::class),
                $this->get(LessonService::class),
                $this->get(AuditRepository::class),
            ),
            SupportService::class => new SupportService(
                $this->get(SupportRepository::class),
                $this->get(SettingsRepository::class),
                $this->get(GroupRepository::class),
                $this->get(LessonRepository::class),
                $this->get(UserRepository::class),
                $this->get(RateLimitRepository::class),
            ),
            SiteKnowledge::class => new SiteKnowledge(
                $this->get(LessonService::class),
                $this->get(CompetencyRepository::class),
                $this->get(NewsService::class),
                $this->get(PortalService::class),
                $this->get(SupportService::class),
            ),
            ChatService::class => new ChatService(
                $this->get(SiteKnowledge::class),
                $this->get(ChatRepository::class),
                $this->get(RateLimitRepository::class),
            ),
            ChatController::class => new ChatController(
                $this->get(Authenticator::class),
                $this->get(ChatService::class),
            ),
            ClassService::class => new ClassService(
                $this->get(ClassRepository::class),
                $this->get(GroupRepository::class),
                $this->get(LessonRepository::class),
            ),
            ContentSeeder::class => new ContentSeeder(
                $this->get(LessonContentRepository::class),
                $this->get(CompetencyRepository::class),
            ),
            ObservationService::class => new ObservationService(
                $this->get(ObservationRepository::class),
                $this->get(CompetencyRepository::class),
                $this->get(LearnerProfileRepository::class),
                $this->get(GroupRepository::class),
                $this->get(AuditRepository::class),
                $this->get(PilotRepository::class),
            ),
            PilotReportService::class => new PilotReportService(
                $this->get(PilotRepository::class),
                $this->get(GroupRepository::class),
                $this->get(AuditRepository::class),
            ),
            PilotController::class => new PilotController(
                $this->get(Authenticator::class),
                $this->get(ObservationService::class),
                $this->get(CardLoginService::class),
                $this->get(PilotReportService::class),
            ),
            PageFetcher::class => new HostBoundFetcher(SontraParser::HOST),
            PortalImageStore::class => new PortalImageStore($this->get(PageFetcher::class)),
            PortalSyncService::class => new PortalSyncService(
                $this->get(PageFetcher::class),
                $this->get(SontraParser::class),
                $this->get(PortalImageStore::class),
                $this->get(PortalRepository::class),
                $this->get(NewsRepository::class),
                $this->get(MaintenanceRepository::class),
            ),
            PortalService::class => new PortalService(
                $this->get(PortalRepository::class),
                $this->get(SettingsRepository::class),
                $this->get(PortalSyncService::class),
            ),
            PortalController::class => new PortalController(
                $this->get(Authenticator::class),
                $this->get(PortalService::class),
            ),
            JobsService::class => new JobsService(
                $this->get(LessonRepository::class),
                $this->get(SettingsRepository::class),
                $this->get(MaintenanceRepository::class),
                $this->get(PortalSyncService::class),
            ),
            EditorialController::class => new EditorialController(
                $this->get(Authenticator::class),
                $this->get(EditorialService::class),
                $this->get(AccountService::class),
            ),
            LessonMediaController::class => new LessonMediaController(
                $this->get(Authenticator::class),
                $this->get(LessonMediaService::class),
            ),
            SupportController::class => new SupportController(
                $this->get(Authenticator::class),
                $this->get(SupportService::class),
                $this->get(ClassService::class),
                $this->get(JobsService::class),
                $this->get(LoginGuard::class),
            ),
            AccountService::class => new AccountService(
                $this->get(UserRepository::class),
                $this->get(SessionRepository::class),
                $this->get(PasswordPolicy::class),
            ),
            LessonSnapshots::class => new LessonSnapshots(
                $this->get(LessonRepository::class),
                $this->get(LessonContentRepository::class),
            ),
            LessonService::class => new LessonService(
                $this->get(LessonRepository::class),
                $this->get(LessonContentRepository::class),
                $this->get(LessonSnapshots::class),
                $this->get(ReviewRepository::class),
            ),
            ProgressService::class => new ProgressService(
                $this->get(ProgressRepository::class),
                $this->get(LessonRepository::class),
                $this->get(LessonSnapshots::class),
            ),
            AssessmentService::class => new AssessmentService(
                $this->get(AssessmentRepository::class),
                $this->get(UserRepository::class),
            ),
            DashboardService::class => new DashboardService(
                $this->get(AssessmentRepository::class),
                $this->get(UserRepository::class),
            ),
            NewsService::class => new NewsService($this->get(NewsRepository::class)),
            HeroService::class => new HeroService($this->get(HeroRepository::class)),
            Authenticator::class => new Authenticator($this->get(AuthService::class)),
            AuthController::class => new AuthController(
                $this->get(Authenticator::class),
                $this->get(AuthService::class),
                $this->get(AccountService::class),
                $this->get(PasswordResetService::class),
                $this->get(CardLoginService::class),
            ),
            CommunityController::class => new CommunityController(
                $this->get(Authenticator::class),
                $this->get(CommunityService::class),
                $this->get(CardLoginService::class),
            ),
            PrivacyController::class => new PrivacyController(
                $this->get(Authenticator::class),
                $this->get(PrivacyService::class),
            ),
            ContentController::class => new ContentController(
                $this->get(Authenticator::class),
                $this->get(LessonService::class),
                $this->get(NewsService::class),
                $this->get(MediaService::class),
            ),
            HeroController::class => new HeroController(
                $this->get(Authenticator::class),
                $this->get(HeroService::class),
            ),
            LearnerController::class => new LearnerController(
                $this->get(Authenticator::class),
                $this->get(ProgressService::class),
            ),
            AssessmentController::class => new AssessmentController(
                $this->get(Authenticator::class),
                $this->get(AssessmentService::class),
                $this->get(DashboardService::class),
                $this->get(AccountService::class),
            ),
            AdminController::class => new AdminController(
                $this->get(Authenticator::class),
                $this->get(AccountService::class),
                $this->get(ProgressService::class),
            ),
            default => throw new \LogicException('Không có định nghĩa container cho ' . $class),
        };
    }
}
