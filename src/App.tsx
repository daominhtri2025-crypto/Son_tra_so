/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ứng dụng Sơn Trà Số — Nền tảng Chuyển đổi số và Nâng cao năng lực số Sơn Trà, Đà Nẵng
 * Trạng thái ứng dụng được nạp từ máy chủ (API /api). Giao diện không giữ dữ liệu mẫu hay mật khẩu.
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Role, Lesson, LessonVersion, LearnerProgress, Assessment, NewsItem, Account, Learner, UserContext, AnswerResult, HeroSlide } from './types';
import { PasswordResetModal } from './components/PasswordResetModal';
import { Header } from './components/Header';
import { LearnerPortal } from './components/LearnerPortal';
import { AccessDenied } from './components/AccessDenied';
import { LoginModal } from './components/LoginModal';
import { ForcedChangePasswordModal } from './components/ForcedChangePasswordModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { HeroSlider } from './components/HeroSlider';
import { HomeHero, VolunteerInvite } from './features/home/HomeHero';
import { NewsHighlights } from './features/news/NewsHighlights';
import { NewsPage } from './features/news/NewsPage';
import { PathwayCards } from './features/home/PathwayCards';
import { QuickLinks } from './features/home/QuickLinks';
import { SchedulePage } from './features/portal/SchedulePage';
import { DirectoryPage } from './features/portal/DirectoryPage';
import { NewsDetailModal } from './components/NewsDetailModal';
import { apiClient } from './services/apiClient';
import { mergeProgress } from './utils/rules';
import { useFontScale } from './shared/a11y/fontScale';
import { isVisibleToLearners } from './shared/lessonState';
import { lessonNoFromPath, navigate, PATHS, usePath } from './shared/navigation';
import { loadPersona, Persona, savePersona } from './shared/persona';
import {
  clearGuestProgress,
  GUEST_LEARNER_ID,
  GuestProgress,
  loadGuestProgress,
  saveGuestProgress,
  toMergeItems,
} from './shared/guestProgress';
import { WhoAmI } from './features/persona/WhoAmI';
import { EasyMode } from './features/easy-mode/EasyMode';
import { Emergency } from './features/support/Emergency';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { BundleProgress } from './features/learn/BundleProgress';
import { CardLogin } from './features/auth/CardLogin';
import { CallbackForm } from './features/support/CallbackForm';
import { ChatWidget } from './features/chat/ChatWidget';
import { Heart, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Skeleton } from './shared/ui/Skeleton';
import { SessionEndReason, useSessionGuard } from './shared/session/useSessionGuard';
import type { NewsEditInput } from './features/admin/NewsEditModal';
import { usePageTransition } from './shared/motion/motion';

// Phần dành cho tình nguyện viên, người thẩm định, quản trị: tải riêng khi cần để gói đầu tiên của người học nhẹ (B11).
const AssessmentPortal = lazy(() => import('./components/AssessmentPortal').then((m) => ({ default: m.AssessmentPortal })));
const AdminPortal = lazy(() => import('./components/AdminPortal').then((m) => ({ default: m.AdminPortal })));
const CardIssuer = lazy(() => import('./features/volunteer/CardIssuer').then((m) => ({ default: m.CardIssuer })));
const SupportQueue = lazy(() => import('./features/support/SupportQueue').then((m) => ({ default: m.SupportQueue })));
const ClassesPanel = lazy(() => import('./features/classes/ClassesPanel').then((m) => ({ default: m.ClassesPanel })));
const ObservationForm = lazy(() => import('./features/pilot/ObservationForm').then((m) => ({ default: m.ObservationForm })));
const MediaHub = lazy(() => import('./features/editorial/MediaHub').then((m) => ({ default: m.MediaHub })));
const BatchCards = lazy(() => import('./features/pilot/BatchCards').then((m) => ({ default: m.BatchCards })));
const ReviewerPortal = lazy(() => import('./features/editorial/ReviewerPortal').then((m) => ({ default: m.ReviewerPortal })));

/** Phiên đăng nhập nằm trong cookie HttpOnly; giao diện chỉ cần biết là đang có phiên. */
const SESSION_ACTIVE = 'server-session';

type Notice = { type: 'success' | 'error'; text: string } | null;

/** Chuyển bản ghi tài khoản quản trị (camelCase) sang kiểu Account dùng trong giao diện. */
function toAccount(u: any): Account {
  return {
    id: u.id,
    email: u.email,
    full_name: u.fullName,
    role: u.role,
    auth_provider: u.authProvider,
    avatar_url: u.avatarUrl ?? undefined,
    phone: u.phone ?? undefined,
    organization: u.organization ?? undefined,
    active: u.active,
    must_change: u.mustChange,
    failed_attempts: 0,
    locked_until: u.lockedUntil ?? null,
    created: u.createdAt ?? '',
    updated: u.createdAt ?? '',
  };
}

/** Thay phần tử có cùng khóa, hoặc thêm lên đầu danh sách nếu chưa có. */
function upsertBy<T, K extends keyof T>(list: T[], item: T, key: K): T[] {
  return list.some((x) => x[key] === item[key])
    ? list.map((x) => (x[key] === item[key] ? item : x))
    : [item, ...list];
}

/** Video do giao diện đọc thành data URL được gửi lên máy chủ trước khi lưu bài học (âm thanh đã tải lên từ trước). */
async function resolveMedia(
  kind: 'video',
  url: string | undefined,
  filename: string | undefined
): Promise<{ url?: string; filename?: string }> {
  if (!url || !url.startsWith('data:')) return { url, filename };
  const blob = await (await fetch(url)).blob();
  const up = await apiClient.uploadMedia(kind, blob, filename || 'video.mp4');
  if (up.status !== 201) throw new Error(up.body.error || 'Tải tệp lên thất bại.');
  return { url: up.body.url, filename: up.body.filename };
}

async function lessonPayload(lesson: Partial<Lesson>): Promise<Record<string, unknown>> {
  const video = await resolveMedia('video', lesson.video_url, lesson.video_filename);
  return {
    title: lesson.title,
    group_no: lesson.group_no,
    area_code: lesson.area_code ?? null,
    body: lesson.body,
    quiz: lesson.quiz,
    next_step: lesson.next_step ?? null,
    video_url: video.url ?? null,
    video_filename: video.filename ?? null,
    audio_url: lesson.audio_url ?? null,
    audio_filename: lesson.audio_filename ?? null,
    hidden: lesson.hidden ?? 0,
    ...(lesson.variants ? { variants: lesson.variants } : {}),
  };
}

export default function App() {
  const [currentRole, setCurrentRole] = useState<Role>('learner');
  const [fontScale, setFontScale] = useFontScale();
  const path = usePath();
  const [persona, setPersona] = useState<Persona | null>(loadPersona);
  // B1: tiến độ khi chưa đăng nhập, lưu trên trình duyệt
  const [guestProgress, setGuestProgress] = useState<GuestProgress[]>(loadGuestProgress);
  const [volunteerTab, setVolunteerTab] = useState<'assessments' | 'observe' | 'cards' | 'batch' | 'photos' | 'support' | 'classes'>('observe');
  const [openHeroNews, setOpenHeroNews] = useState<NewsItem | null>(null);
  // Liên kết chia sẻ /bai/<số> (ví dụ từ nhóm Zalo) mở thẳng bài đó.
  const sharedLessonNo = lessonNoFromPath(path);
  useEffect(() => {
    if (sharedLessonNo !== null) setFocusLessonNo(sharedLessonNo);
  }, [sharedLessonNo]);
  const [bootstrapped, setBootstrapped] = useState<boolean>(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Liên kết khôi phục có dạng /?reset=<token>. Lấy token rồi xóa khỏi thanh địa chỉ để không lưu vào lịch sử.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset');
    if (token && /^[0-9a-f]{64}$/.test(token)) {
      setResetToken(token);
    }
    if (params.has('reset')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const [currentUser, setCurrentUser] = useState<UserContext | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState<boolean>(false);
  const [deniedAttempt, setDeniedAttempt] = useState<{ targetRole: Role; reason: string } | null>(null);

  // Dữ liệu công khai
  const [lessons, setLessons] = useState<Lesson[]>([]);
  // Phiên quản trị tải cả bản nháp; các màn hình học chỉ nhận bài đang hiện.
  const learnerLessons = useMemo(() => lessons.filter(isVisibleToLearners), [lessons]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  // Bài học được mở từ nút trên trang chủ; học viên sẽ được đưa tới bài này sau khi đăng nhập.
  const [focusLessonNo, setFocusLessonNo] = useState<number | null>(null);

  // Dữ liệu riêng theo vai trò (rỗng khi chưa đăng nhập)
  const [lessonVersions, setLessonVersions] = useState<LessonVersion[]>([]);
  const [progress, setProgress] = useState<LearnerProgress[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);

  const sessionToken = currentUser ? SESSION_ACTIVE : null;
  const staffEmails = useMemo(
    () => accounts.filter((a) => a.role === 'volunteer').map((a) => a.email),
    [accounts]
  );

  const flash = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 6000);
  }, []);

  const roleFor = (user: UserContext): Role => user.role;

  /** Nạp dữ liệu riêng theo vai trò sau khi đăng nhập hoặc khi tải lại trang. */
  const loadPrivateData = useCallback(async (user: UserContext) => {
    if (user.role === 'learner') {
      const pending = loadGuestProgress();
      const res =
        pending.length > 0
          ? await apiClient.request<{ progress: LearnerProgress[] }>({ method: 'POST', path: '/progress/merge', body: { items: toMergeItems(pending) } })
          : await apiClient.request<{ progress: LearnerProgress[] }>({ method: 'GET', path: '/progress' });
      if (res.status === 200) {
        setProgress(res.body.progress);
        if (pending.length > 0) {
          clearGuestProgress();
          setGuestProgress([]);
          setNotice({ type: 'success', text: `Đã chuyển ${pending.length} bài đã học trên máy này vào tài khoản.` });
        }
      }
    }
    if (user.role === 'volunteer' || user.role === 'admin') {
      const [asm, lrn] = await Promise.all([
        apiClient.request<{ assessments: Assessment[] }>({ method: 'GET', path: '/assessments' }),
        apiClient.request<{ learners: Learner[] }>({ method: 'GET', path: '/learners' }),
      ]);
      if (asm.status === 200) setAssessments(asm.body.assessments);
      if (lrn.status === 200) setLearners(lrn.body.learners);
    }
    if (user.role === 'admin') {
      // Đ2: mở trang quản trị thì tự chạy tác vụ nền nếu lần chạy cuối đã quá 15 phút (không chờ kết quả).
      void apiClient.request({ method: 'POST', path: '/admin/jobs/run-if-due', body: {} });
      const [users, prog, versions, adminLessons] = await Promise.all([
        apiClient.request<{ users: any[]; learners: Learner[] }>({ method: 'GET', path: '/admin/users' }),
        apiClient.request<{ progress: LearnerProgress[] }>({ method: 'GET', path: '/admin/progress' }),
        apiClient.request<{ versions: LessonVersion[] }>({ method: 'GET', path: '/admin/lesson-versions' }),
        apiClient.request<{ lessons: Lesson[] }>({ method: 'GET', path: '/admin/lessons' }),
      ]);
      // Quản trị cần bản đang làm việc kèm trạng thái quy trình, không phải bản đã đăng.
      if (adminLessons.status === 200) setLessons(adminLessons.body.lessons);
      if (users.status === 200) {
        setAccounts(users.body.users.map(toAccount));
        setLearners(users.body.learners);
      }
      if (prog.status === 200) setProgress(prog.body.progress);
      if (versions.status === 200) setLessonVersions(versions.body.versions);
    }
  }, []);

  const applyUser = useCallback(
    async (user: UserContext) => {
      setCurrentUser(user);
      setCurrentRole(roleFor(user));
      setDeniedAttempt(null);
      await loadPrivateData(user);
    },
    [loadPrivateData]
  );

  const clearPrivateData = () => {
    setProgress([]);
    setAssessments([]);
    setAccounts([]);
    setLearners([]);
    setLessonVersions([]);
  };

  // Khởi động: nạp nội dung công khai và kiểm tra phiên hiện có trên máy chủ
  useEffect(() => {
    (async () => {
      const [me, ls, ns, hs] = await Promise.all([
        apiClient.request<{ authenticated: boolean; user?: UserContext }>({ method: 'GET', path: '/me' }),
        apiClient.request<{ lessons: Lesson[] }>({ method: 'GET', path: '/lessons' }),
        apiClient.request<{ news: NewsItem[] }>({ method: 'GET', path: '/news' }),
        apiClient.request<{ slides: HeroSlide[] }>({ method: 'GET', path: '/hero-slides' }),
      ]);
      if (ls.status === 200) setLessons(ls.body.lessons);
      if (ns.status === 200) setNews(ns.body.news);
      if (hs.status === 200) setHeroSlides(hs.body.slides);
      if (me.status === 200 && me.body.authenticated && me.body.user) {
        await applyUser(me.body.user);
      }
      setBootstrapped(true);
    })();
  }, [applyUser]);

  const handleSelectRole = (requestedRole: Role) => {
    setDeniedAttempt(null);
    if (!currentUser) {
      setIsLoginModalOpen(true);
      return;
    }
    if (requestedRole === 'admin' && currentUser.role !== 'admin') {
      setDeniedAttempt({
        targetRole: 'admin',
        reason:
          currentUser.role === 'volunteer'
            ? 'Tình nguyện viên không có quyền truy cập vào phân hệ Quản trị viên và không được xem dashboard tổng hợp (Quy tắc nghiệp vụ 4.8).'
            : 'Học viên không có quyền truy cập vào phân hệ Quản trị viên.',
      });
      return;
    }
    if (requestedRole === 'volunteer' && currentUser.role !== 'volunteer' && currentUser.role !== 'admin') {
      setDeniedAttempt({
        targetRole: 'volunteer',
        reason: 'Học viên chỉ có quyền xem bài học và theo dõi tiến độ cá nhân của chính mình.',
      });
      return;
    }
    setCurrentRole(requestedRole);
  };

  const handleLoginSuccess = async (user: UserContext) => {
    await applyUser(user);
    const [ls, ns] = await Promise.all([
      apiClient.request<{ lessons: Lesson[] }>({ method: 'GET', path: user.role === 'admin' ? '/admin/lessons' : '/lessons' }),
      apiClient.request<{ news: NewsItem[] }>({ method: 'GET', path: '/news' }),
    ]);
    if (ls.status === 200) setLessons(ls.body.lessons);
    if (ns.status === 200) setNews(ns.body.news);
  };

  const handleLogout = async () => {
    await apiClient.request({ method: 'POST', path: '/auth/logout', body: {} });
    setCurrentUser(null);
    setDeniedAttempt(null);
    clearPrivateData();
    setCurrentRole('learner');
  };

  // Quên đăng xuất: rảnh quá lâu, đóng trình duyệt hoặc phiên hết hạn thì giao diện về trạng thái chưa đăng nhập.
  const endSession = useCallback(
    (reason: SessionEndReason) => {
      setCurrentUser(null);
      setDeniedAttempt(null);
      clearPrivateData();
      setCurrentRole('learner');
      flash(
        'error',
        reason === 'idle'
          ? 'Đã tự đăng xuất vì lâu không thao tác. Vui lòng đăng nhập lại bằng mật khẩu.'
          : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại bằng mật khẩu.'
      );
    },
    [flash]
  );
  useSessionGuard(currentUser, endSession);

  // ---------------------------------------------------------------- Khách (B1)
  const updateGuest = (lessonNo: number, change: Partial<GuestProgress>) => {
    setGuestProgress((prev) => {
      const current = prev.find((p) => p.lesson === lessonNo);
      const merged: GuestProgress = {
        ...mergeProgress(current, { learner: GUEST_LEARNER_ID, lesson: lessonNo, ...change }),
        proof: change.proof ?? current?.proof,
      };
      const next = [...prev.filter((p) => p.lesson !== lessonNo), merged];
      saveGuestProgress(next);
      return next;
    });
  };

  /**
   * Chấm không lưu tiến độ: khách (lưu tạm trên máy) và cán bộ đang xem trang Bài học (Quản trị, tình nguyện viên,
   * người thẩm định không có tiến độ học; POST /answer trả 403 cho họ nên trước đây bấm Nộp không có kết quả).
   */
  const handleGuestAnswer = async (lessonNo: number, choice: number, saveOnDevice = true): Promise<AnswerResult | null> => {
    const res = await apiClient.request<AnswerResult & { proof: string | null }>({
      method: 'POST',
      path: `/lessons/${lessonNo}/check`,
      body: { choice },
    });
    if (res.status !== 200) {
      flash('error', res.body.error || 'Không chấm được câu trả lời.');
      return null;
    }
    if (saveOnDevice) updateGuest(lessonNo, res.body.correct ? { read: 1, score: 1, proof: res.body.proof ?? undefined } : { read: 1 });
    return { correct: res.body.correct, correctChoice: res.body.correctChoice, explanation: res.body.explanation };
  };

  const isGuest = !currentUser;
  const mainRef = useRef<HTMLElement>(null);
  // Phân hệ người dân chia hai trang: trang chủ (tổng quan) và trang Bài học (/bai-hoc, /bai/<số>).
  const onLessonsPage = path === PATHS.lessons || lessonNoFromPath(path) !== null;
  const isCitizen = !currentUser || currentUser.role === 'learner';
  const learnerProgress = isGuest ? guestProgress : progress;
  const onLearnerProgress = (updated: LearnerProgress) =>
    isGuest ? updateGuest(updated.lesson, { read: updated.read, done: updated.done }) : handleUpdateProgress(updated);
  const onLearnerAnswer = (lessonNo: number, choice: number) =>
    isGuest ? handleGuestAnswer(lessonNo, choice) : isCitizen ? handleSubmitAnswer(lessonNo, choice) : handleGuestAnswer(lessonNo, choice, false);
  const markProgress = (lessonNo: number, change: { read?: number; done?: number }) => {
    if (isGuest) {
      updateGuest(lessonNo, change);
      return;
    }
    const current = progress.find((p) => p.lesson === lessonNo);
    void handleUpdateProgress(mergeProgress(current, { learner: currentUser!.id, lesson: lessonNo, ...change }));
  };

  const choosePersona = (next: Persona | null) => {
    setPersona(next);
    savePersona(next);
    if (next && next.fontScale > fontScale) setFontScale(next.fontScale);
  };

  /** Mở một bài từ bất kỳ đâu: sang trang Bài học, chọn bài rồi cuộn tới nội dung. */
  const openLesson = (lessonNo: number) => {
    navigate(`${PATHS.lesson}/${lessonNo}`);
    setFocusLessonNo(null); // chọn lại cả khi trùng bài được mở lần trước
    setTimeout(() => {
      setFocusLessonNo(lessonNo);
      setTimeout(() => document.getElementById('active-lesson-viewer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }, 0);
  };

  // Trợ lý hỏi đáp: nút nổi chỉ dành cho người dân; chế độ Học từng bước mở từ thanh "Nhờ giúp".
  const easyPath = path === PATHS.easy || path.startsWith(PATHS.easy + '/');
  // Thanh "Nhờ giúp" của chế độ dễ dùng cố định cuối màn hình nên ở đó chỉ mờ dần, không trượt.
  usePageTransition(mainRef, `${path}|${currentRole}|${bootstrapped}`, !easyPath);
  const chatLauncher = currentRole === 'learner' && !easyPath && path !== PATHS.callback && path !== PATHS.cardLogin;
  const openFromAssistant = (lessonNo: number) => {
    if (easyPath) {
      navigate(`${PATHS.easy}/bai/${lessonNo}`);
      return;
    }
    openLesson(lessonNo);
  };

  // ---------------------------------------------------------------- Học viên
  const handleUpdateProgress = async (updated: LearnerProgress) => {
    const res = await apiClient.request<{ progress: LearnerProgress }>({
      method: 'PUT',
      path: '/progress',
      body: { lesson: updated.lesson, read: updated.read, done: updated.done, score: updated.score },
    });
    if (res.status === 200) {
      setProgress((prev) => {
        const others = prev.filter((p) => !(p.learner === res.body.progress.learner && p.lesson === res.body.progress.lesson));
        return [...others, res.body.progress];
      });
    } else {
      flash('error', res.body.error || 'Không lưu được tiến độ học tập.');
    }
  };

  const handleSubmitAnswer = async (lessonNo: number, choice: number): Promise<AnswerResult | null> => {
    const res = await apiClient.request<AnswerResult & { progress: LearnerProgress }>({
      method: 'POST',
      path: `/lessons/${lessonNo}/answer`,
      body: { choice },
    });
    if (res.status !== 200) {
      flash('error', res.body.error || 'Không chấm được câu trả lời.');
      return null;
    }
    const saved = res.body.progress;
    setProgress((prev) => [
      ...prev.filter((p) => !(p.learner === saved.learner && p.lesson === saved.lesson)),
      saved,
    ]);
    return { correct: res.body.correct, correctChoice: res.body.correctChoice, explanation: res.body.explanation };
  };

  // ---------------------------------------------------------- Tình nguyện viên
  const handleAddAssessment = async (asm: Assessment) => {
    const res = await apiClient.request<{ assessment: Assessment }>({
      method: 'POST',
      path: '/assessments',
      body: {
        learner: asm.learner,
        phase: asm.phase,
        scores: asm.scores,
        location: asm.location ?? null,
        notes: asm.notes ?? null,
        clientId: asm.client_id,
      },
    });
    if (res.status === 200 || res.status === 201) {
      setAssessments((prev) => upsertBy(prev, res.body.assessment, 'id'));
      if (res.status === 201) flash('success', 'Đã lưu phiếu quan sát.');
    } else {
      flash('error', res.body.error || 'Không lưu được phiếu quan sát.');
    }
  };

  // ---------------------------------------------------------------- Quản trị
  /** Trả về thông báo lỗi để hộp thoại giữ nguyên nội dung đang soạn, hoặc null khi đã lưu. */
  const handleAddLesson = async (lesson: Lesson): Promise<string | null> => {
    try {
      const res = await apiClient.request<{ lesson: Lesson }>({ method: 'POST', path: '/admin/lessons', body: await lessonPayload(lesson) });
      if (res.status === 201) {
        setLessons((prev) => upsertBy(prev, res.body.lesson, 'lesson'));
        flash('success', `Đã tạo bài học #${res.body.lesson.lesson}.`);
        return null;
      }
      return res.body.error || 'Không tạo được bài học.';
    } catch (e: any) {
      return e.message;
    }
  };

  const handleUpdateLesson = async (lesson: Lesson): Promise<string | null> => {
    try {
      const res = await apiClient.request<{ lesson: Lesson }>({
        method: 'PUT',
        path: `/admin/lessons/${lesson.lesson}`,
        body: await lessonPayload(lesson),
      });
      if (res.status === 200) {
        setLessons((prev) => upsertBy(prev, res.body.lesson, 'lesson'));
        const versions = await apiClient.request<{ versions: LessonVersion[] }>({ method: 'GET', path: '/admin/lesson-versions' });
        if (versions.status === 200) setLessonVersions(versions.body.versions);
        flash('success', 'Đã cập nhật bài học (bản cũ đã lưu vào lịch sử).');
        return null;
      }
      return res.body.error || 'Không cập nhật được bài học.';
    } catch (e: any) {
      return e.message;
    }
  };

  const applyLessonAction = async (method: 'POST' | 'DELETE', path: string, okText: string) => {
    const res = await apiClient.request<{ lesson: Lesson }>({ method, path, body: method === 'POST' ? {} : undefined });
    if (res.status === 200) {
      setLessons((prev) => upsertBy(prev, res.body.lesson, 'lesson'));
      flash('success', okText);
    } else flash('error', res.body.error || 'Thao tác không thành công.');
  };

  const handleToggleLessonVisibility = (lessonId: number) =>
    applyLessonAction('POST', `/admin/lessons/${lessonId}/toggle`, 'Đã đổi trạng thái ẩn/hiện.');
  const handleSoftDeleteLesson = (lessonId: number) =>
    applyLessonAction('DELETE', `/admin/lessons/${lessonId}`, 'Đã xóa mềm bài học (vẫn giữ lịch sử).');
  const handleRestoreLesson = (lessonId: number) =>
    applyLessonAction('POST', `/admin/lessons/${lessonId}/restore`, 'Đã khôi phục bài học.');

  const handleAddVolunteer = async (data: {
    email: string;
    fullName: string;
    initialPassword: string;
    phone?: string;
    organization?: string;
  }) => {
    const res = await apiClient.request<{ volunteer: any }>({
      method: 'POST',
      path: '/admin/volunteers',
      body: data,
    });
    if (res.status !== 201) throw new Error(res.body.error || 'Không tạo được tài khoản tình nguyện viên.');
    setAccounts((prev) => [toAccount(res.body.volunteer), ...prev]);
  };

  const updateAccountOnServer = async (accountId: string, body: Record<string, unknown>) => {
    const res = await apiClient.request<{ account: any }>({ method: 'PUT', path: `/admin/accounts/${accountId}`, body });
    if (res.status === 200) {
      setAccounts((prev) => prev.map((a) => (a.id === accountId ? toAccount(res.body.account) : a)));
    } else flash('error', res.body.error || 'Không cập nhật được tài khoản.');
  };

  const handleToggleAccountActive = (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    if (acc) void updateAccountOnServer(accountId, { active: acc.active !== 1 });
  };

  const handleResetAccountMustChange = (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    if (acc) void updateAccountOnServer(accountId, { mustChange: acc.must_change !== 1 });
  };

  const handleToggleNewsVisibility = async (id: number) => {
    const res = await apiClient.request<{ news: NewsItem }>({ method: 'POST', path: `/admin/news/${id}/toggle`, body: {} });
    if (res.status === 200) setNews((prev) => upsertBy(prev, res.body.news, 'id'));
    else flash('error', res.body.error || 'Không đổi được trạng thái bài viết.');
  };

  const handleUpdateNews = async (id: number, input: NewsEditInput) => {
    const res = await apiClient.request<{ news: NewsItem }>({ method: 'PUT', path: `/admin/news/${id}`, body: input });
    if (res.status === 200) {
      setNews((prev) => upsertBy(prev, res.body.news, 'id'));
      flash('success', 'Đã lưu tin và ảnh.');
    } else throw new Error(res.body.error || 'Không lưu được tin.');
  };

  const handleAddNews = async (item: NewsItem) => {
    const res = await apiClient.request<{ news: NewsItem }>({
      method: 'POST',
      path: '/admin/news',
      body: {
        title: item.title,
        summary: item.summary,
        content: item.content,
        sourceUrl: item.source_url || null,
        imageUrl: item.image_url || null,
      },
    });
    if (res.status === 201) setNews((prev) => [res.body.news, ...prev]);
    else throw new Error(res.body.error || 'Không đăng được bài viết.');
  };

  const reloadNews = async () => {
    const res = await apiClient.request<{ news: NewsItem[] }>({ method: 'GET', path: '/news' });
    if (res.status === 200) setNews(res.body.news);
  };

  const handleSyncNews = async () => {
    const res = await apiClient.request<{ items: NewsItem[]; message: string }>({ method: 'POST', path: '/admin/news/sync', body: {} });
    if (res.status === 200) {
      setNews(res.body.items);
      return res.body;
    }
    const err: Error & { status?: number } = new Error(res.body.error || 'Không thể đồng bộ tin tức từ nguồn đã cấu hình.');
    err.status = res.status;
    throw err;
  };

  return (
    <div className="min-h-screen bg-sand-50 flex flex-col font-sans text-base">
      <Header
        path={path}
        currentUser={currentUser}
        onSelectRole={handleSelectRole}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
        fontScale={fontScale}
        onFontScale={setFontScale}
        portalOpen={!deniedAttempt && currentRole === currentUser?.role && !easyPath && !([PATHS.emergency, PATHS.privacy, PATHS.callback, PATHS.cardLogin, PATHS.schedule, PATHS.directory, PATHS.news] as string[]).includes(path)}
      />

      {notice && (
        <div
          role="status"
          className="fade-up max-w-7xl w-full mx-auto mt-4 px-4 flex items-start gap-2 text-sm"
        >
          <div
            className={`flex-1 flex items-start gap-2 rounded-xl border px-4 py-3 ${
              notice.type === 'success'
                ? 'bg-ocean-50 border-ocean-200 text-ocean-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
            <span className="flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Đóng thông báo">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main ref={mainRef} className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {path === PATHS.emergency ? (
          <Emergency />
        ) : !bootstrapped ? (
          <Skeleton shape="page" label="Đang tải dữ liệu…" />
        ) : path === PATHS.privacy ? (
          <PrivacyPage
            currentUser={currentUser}
            onOpenLogin={() => setIsLoginModalOpen(true)}
            onDeleted={(message) => {
              setCurrentUser(null);
              clearPrivateData();
              setCurrentRole('learner');
              flash('success', message);
              navigate(PATHS.home);
            }}
          />
        ) : path === PATHS.news ? (
          <NewsPage news={news} />
        ) : path === PATHS.schedule ? (
          <SchedulePage />
        ) : path === PATHS.directory ? (
          <DirectoryPage />
        ) : path === PATHS.callback ? (
          <CallbackForm currentUser={currentUser} />
        ) : path === PATHS.cardLogin ? (
          <CardLogin onLoginSuccess={handleLoginSuccess} />
        ) : path === PATHS.easy || path.startsWith(PATHS.easy + '/') ? (
          <EasyMode
            path={path}
            lessons={learnerLessons}
            progress={learnerProgress}
            learnerId={currentUser?.id ?? GUEST_LEARNER_ID}
            onMarkProgress={markProgress}
            onSubmitAnswer={onLearnerAnswer}
          />
        ) : deniedAttempt ? (
          <AccessDenied
            currentRole={currentUser?.role || 'learner'}
            targetRole={deniedAttempt.targetRole}
            reason={deniedAttempt.reason}
            onReturnToAllowed={() => {
              setDeniedAttempt(null);
              setCurrentRole(currentUser ? roleFor(currentUser) : 'learner');
            }}
            onSwitchAccount={() => {
              setDeniedAttempt(null);
              setIsLoginModalOpen(true);
            }}
          />
        ) : (
          <Suspense fallback={<Skeleton shape="page" label="Đang tải…" />}>
            {currentRole === 'learner' && !onLessonsPage && (
              <div className="space-y-8">
                <HeroSlider
                  slides={heroSlides}
                  onOpenNews={(id) => setOpenHeroNews(news.find((n) => n.id === id) ?? null)}
                  onOpenLesson={openLesson}
                />
                <QuickLinks />
                <PathwayCards lessons={learnerLessons} progress={learnerProgress} onOpenLesson={openLesson} />
                {isCitizen && <BundleProgress lessons={learnerLessons} progress={learnerProgress} onOpenLesson={openLesson} />}
                <HomeHero onLogin={isGuest ? () => setIsLoginModalOpen(true) : undefined} />
                <NewsHighlights news={news} />
                <VolunteerInvite />
              </div>
            )}
            {currentRole === 'learner' && onLessonsPage && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-black text-gray-900">Bài học</h2>
                  <p className="text-base text-gray-800">Chọn một nhóm bài, tìm theo tên bài hoặc lọc bài đã học, chưa học.</p>
                </div>
                <LearnerPortal
                  currentUser={currentUser}
                  lessons={learnerLessons}
                  progress={learnerProgress}
                  onUpdateProgress={onLearnerProgress}
                  onSubmitAnswer={onLearnerAnswer}
                  focusLessonNo={focusLessonNo}
                  onAskHelp={(no) => navigate(`${PATHS.callback}?bai=${no}`)}
                />
                {isCitizen && <WhoAmI persona={persona} onChoose={choosePersona} lessons={learnerLessons} progress={learnerProgress} onOpenLesson={openLesson} />}
              </div>
            )}
            {currentRole === 'volunteer' && (
              <div className="space-y-6">
                <div role="tablist" aria-label="Công việc tình nguyện viên" className="bg-white rounded-3xl border border-gray-200 p-2 flex flex-wrap gap-2">
                  {([
                    ['observe', 'Phiếu trước – sau'],
                    ['cards', 'Cấp thẻ học viên'],
                    ['batch', 'In thẻ hàng loạt'],
                    ['photos', 'Ảnh và ghi âm'],
                    ['assessments', 'Phiếu 5 nhiệm vụ (cũ)'],
                    ['support', 'Nhờ gọi lại'],
                    ['classes', 'Lớp học & in phiếu'],
                  ] as const).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={volunteerTab === tab}
                      onClick={() => setVolunteerTab(tab)}
                      className={`min-h-[44px] px-4 rounded-2xl font-bold ${volunteerTab === tab ? 'bg-ocean-800 text-white' : 'text-gray-800 hover:bg-gray-100'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {volunteerTab === 'observe' ? (
                  <ObservationForm />
                ) : volunteerTab === 'batch' ? (
                  <BatchCards />
                ) : volunteerTab === 'photos' ? (
                  <MediaHub />
                ) : volunteerTab === 'support' ? (
                  <SupportQueue />
                ) : volunteerTab === 'classes' ? (
                  <ClassesPanel lessons={lessons} />
                ) : volunteerTab === 'assessments' ? (
                  <AssessmentPortal
                    assessments={assessments}
                    onAddAssessment={handleAddAssessment}
                    learners={learners}
                    accounts={accounts}
                    staffEmails={staffEmails}
                    onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
                  />
                ) : (
                  <CardIssuer />
                )}
              </div>
            )}
            {currentRole === 'reviewer' && currentUser && <ReviewerPortal currentUser={currentUser} />}
            {currentRole === 'admin' && (
              <AdminPortal
                lessons={lessons}
                lessonVersions={lessonVersions}
                onAddLesson={handleAddLesson}
                onUpdateLesson={handleUpdateLesson}
                onApproveLesson={(no) => applyLessonAction('POST', `/admin/lessons/${no}/approve-publish`, `Đã phê duyệt và đăng bài #${no}.`)}
                onToggleLessonVisibility={handleToggleLessonVisibility}
                onSoftDeleteLesson={handleSoftDeleteLesson}
                onRestoreLesson={handleRestoreLesson}
                progress={progress}
                assessments={assessments}
                accounts={accounts}
                onAddVolunteer={handleAddVolunteer}
                onToggleAccountActive={handleToggleAccountActive}
                onResetAccountMustChange={handleResetAccountMustChange}
                news={news}
                onAddNews={handleAddNews}
                onToggleNewsVisibility={handleToggleNewsVisibility}
                onUpdateNews={handleUpdateNews}
                onSyncNews={handleSyncNews}
                onReloadNews={reloadNews}
                sessionToken={sessionToken}
                learners={learners}
                onLessonChanged={(lesson) => setLessons((prev) => upsertBy(prev, lesson, 'lesson'))}
              />
            )}
          </Suspense>
        )}
      </main>

      {resetToken && (
        <PasswordResetModal
          token={resetToken}
          onDone={(message) => {
            setResetToken(null);
            flash('success', message);
            setIsLoginModalOpen(true);
          }}
          onClose={() => setResetToken(null)}
        />
      )}

      {openHeroNews && <NewsDetailModal item={openHeroNews} onClose={() => setOpenHeroNews(null)} />}

      <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} onLoginSuccess={handleLoginSuccess} />

      {currentUser && currentUser.mustChange === 1 && sessionToken && (
        <ForcedChangePasswordModal
          user={currentUser}
          sessionToken={sessionToken}
          onPasswordChanged={(updatedUser) => {
            setCurrentUser(updatedUser);
          }}
        />
      )}

      {currentUser && sessionToken && (
        <ProfileSettingsModal
          isOpen={isProfileSettingsOpen}
          onClose={() => setIsProfileSettingsOpen(false)}
          currentUser={currentUser}
          sessionToken={sessionToken}
          onUserUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            setAccounts((prev) =>
              prev.map((a) =>
                a.id === updatedUser.id
                  ? { ...a, full_name: updatedUser.fullName, phone: updatedUser.phone ?? undefined, organization: updatedUser.organization ?? undefined, must_change: updatedUser.mustChange }
                  : a
              )
            );
          }}
        />
      )}

      <ChatWidget
        dock={!easyPath}
        launcher={chatLauncher}
        onOpenLesson={openFromAssistant}
        onOpenNews={(id) => setOpenHeroNews(news.find((n) => n.id === id) ?? null)}
      />

      {/* Chừa chỗ cho thanh hỗ trợ để không che chân trang. */}
      <footer className={`bg-white text-gray-800 py-6 border-t border-slate-200 mt-12 text-sm ${easyPath ? '' : 'pb-40 md:pb-28'}`}>
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p className="font-bold text-ocean-900">Dự án Sơn Trà Số — Nền tảng Chuyển đổi số & An toàn An ninh Thông tin</p>
          <div className="flex items-center gap-2 flex-wrap justify-center">
            {([[PATHS.schedule, 'Lịch công tác'], [PATHS.directory, 'Danh bạ điện thoại'], [PATHS.privacy, 'Quyền riêng tư']] as const).map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(href);
                }}
                className="underline hover:text-ocean-800 min-h-[48px] inline-flex items-center px-1"
              >
                {label}
              </a>
            ))}
            <span aria-hidden="true">·</span>
            <span>Đồng hành cùng người dân phường Sơn Trà</span>
            <Heart className="w-4 h-4 text-rose-600 fill-rose-600" aria-hidden="true" />
          </div>
        </div>
      </footer>
    </div>
  );
}

