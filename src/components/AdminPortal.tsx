/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phân hệ Quản trị viên (Admin Portal):
 * 1. Quản lý Tình nguyện viên (Thêm mới, Vô hiệu hóa bảo tồn lịch sử)
 * 2. Quản lý Bài học & Xóa mềm (Soft Delete bảo vệ toàn vẹn tham chiếu, lesson_versions)
 * 3. Thống kê & Báo cáo chuyên sâu:
 *    - Báo cáo tổng hợp theo 5 nhóm bài
 *    - Báo cáo kiểm tra hiểu bài từng học viên
 *    - Báo cáo đối chiếu năng lực Trước-Sau (Quy tắc 4.6)
 *    - Xuất CSV UTF-8 BOM chuẩn UTC+7
 * 4. Quản lý Bản tin Sơn Trà
 */

import { Pagination, usePagination } from '../shared/ui/Pagination';
import React, { useEffect, useState, useRef } from 'react';
import {
  Lesson,
  LessonVersion,
  LearnerProgress,
  Assessment,
  Account,
  NewsItem,
  Learner,
} from '../types';
import {
  filterEligibleLearnersForComparison,
  exportCsvWithBom,
  formatUtcPlus7,
  calculateQuizPassStatus,
} from '../utils/rules';
import { GROUPS_META } from '../data/groups';
import { lessonState, LessonState } from '../shared/lessonState';
import { AreaBadge, AreaFilter, AreaSelect, LessonStateBadge, MissingMediaBadge } from '../features/editorial/LessonLabels';
import { GroupsAdmin } from '../features/admin/GroupsAdmin';
import { AdminShell, AdminTab } from '../features/admin/AdminShell';
import { AdminOverview } from '../features/admin/AdminOverview';
import { StatCard } from '../shared/ui/StatCard';
import { PortalSyncPanel } from '../features/admin/PortalSyncPanel';
import { FormSection } from '../shared/ui/FormSection';
import { EditorialAdmin } from '../features/editorial/EditorialAdmin';
import { PilotDashboard } from '../features/pilot/PilotDashboard';
import { SupportAdmin } from '../features/support/SupportAdmin';
import { ChatInsights } from '../features/chat/ChatInsights';
import { SupportQueue } from '../features/support/SupportQueue';
import { ClassesPanel } from '../features/classes/ClassesPanel';
import { HeroSlidesAdmin } from './HeroSlidesAdmin';
import { NewsEditInput, NewsEditModal } from '../features/admin/NewsEditModal';
import {
  BarChart3,
  BookOpen,
  Users,
  Newspaper,
  Download,
  Eye,
  EyeOff,
  Edit,
  Plus,
  History,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
  Save,
  CheckCircle,
  Trash2,
  RotateCcw,
  UserPlus,
  UserX,
  FileSpreadsheet,
  Award,
  Layers,
  GraduationCap,
  Search,
  Video,
  Radio,
  FileVideo,
  Headphones,
  Volume2,
  UploadCloud,
  RefreshCw,
  ExternalLink,
  Globe,
  Calendar,
  Clock,
  Sparkles,
  CheckCheck,
  Filter,
  CheckCircle2,
} from 'lucide-react';
import { LessonAudio, LessonAudioInput } from '../features/admin/LessonAudioInput';
import { Variants, VariantsForm } from '../features/editorial/VariantEditor';
import { orgNames, UnconfirmedNotice } from '../features/editorial/UnconfirmedNotice';
import { ADMIN_APPROVAL_NOTE } from '../features/editorial/model';
import { bodyFromVariant, completeVariants, editableVariants } from '../features/learn/lessonOutline';
import { PasswordInput } from '../shared/ui/PasswordInput';
import { BusyButton, useBusy } from '../shared/ui/busy';
import { useUnsavedGuard } from '../shared/ui/useUnsavedGuard';

/** Số mục mỗi trang khi phân trang bài học và bản tin. */
const PAGE_SIZE = 10;

interface AdminPortalProps {
  lessons: Lesson[];
  lessonVersions: LessonVersion[];
  onAddLesson: (lesson: Lesson) => Promise<string | null>;
  onUpdateLesson: (lesson: Lesson) => Promise<string | null>;
  onApproveLesson: (lessonNo: number) => void;
  onToggleLessonVisibility: (lessonId: number) => void;
  onSoftDeleteLesson: (lessonId: number) => void;
  onRestoreLesson: (lessonId: number) => void;
  progress: LearnerProgress[];
  assessments: Assessment[];
  accounts: Account[];
  onAddVolunteer: (data: {
    email: string;
    fullName: string;
    initialPassword: string;
    phone?: string;
    organization?: string;
  }) => Promise<void>;
  onToggleAccountActive: (accountId: string) => void;
  onResetAccountMustChange: (accountId: string) => void;
  news: NewsItem[];
  onAddNews: (item: NewsItem) => Promise<void>;
  onToggleNewsVisibility: (id: number) => void;
  onUpdateNews: (id: number, input: NewsEditInput) => Promise<void>;
  onSyncNews?: () => Promise<any>;
  onReloadNews: () => void;
  sessionToken?: string | null;
  learners: Learner[];
  /** Bài vừa đổi trạng thái biên tập/thẩm định (cập nhật danh sách ở App). */
  onLessonChanged: (lesson: Lesson) => void;
}

const blankLessonSteps = (): Variants => ({ full: { goal: '', prepare: '', safety_note: '', practice: '', steps: [{ text: '' }] } });

export const AdminPortal: React.FC<AdminPortalProps> = ({
  lessons,
  lessonVersions,
  onAddLesson,
  onUpdateLesson,
  onApproveLesson,
  onToggleLessonVisibility,
  onSoftDeleteLesson,
  onRestoreLesson,
  progress,
  assessments,
  accounts,
  onAddVolunteer,
  onToggleAccountActive,
  onResetAccountMustChange,
  news,
  onAddNews,
  onToggleNewsVisibility,
  onUpdateNews,
  onSyncNews,
  onReloadNews,
  sessionToken,
  learners,
  onLessonChanged,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('reports');
  const [reportSubTab, setReportSubTab] = useState<'prepost' | 'groups' | 'learners'>('prepost');

  // Modal / Form thêm tình nguyện viên mới
  const [isAddVolunteerOpen, setIsAddVolunteerOpen] = useState<boolean>(false);
  const [volEmail, setVolEmail] = useState<string>('');
  const [volFullName, setVolFullName] = useState<string>('');
  const [volPassword, setVolPassword] = useState<string>('');
  const [volPhone, setVolPhone] = useState<string>('');
  const [volOrg, setVolOrg] = useState<string>('Tổ TNV Chuyển đổi số Sơn Trà');
  const [volMsg, setVolMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal / Form chỉnh sửa bài học
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  // Các bước đang soạn; null = chưa đụng tới, khi lưu giữ nguyên chữ và các bước đang có.
  const [editedSteps, setEditedSteps] = useState<Variants | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const draft = useUnsavedGuard();
  const [isCreateLessonOpen, setIsCreateLessonOpen] = useState<boolean>(false);
  const [showVersionHistory, setShowVersionHistory] = useState<number | null>(null);

  // Bộ lọc danh sách bài học dành cho Admin (Khắc phục cuộn dài)
  const [lessonFilterArea, setLessonFilterArea] = useState<string | null>(null);
  const [lessonFilterSearch, setLessonFilterSearch] = useState<string>('');
  const [lessonFilterStatus, setLessonFilterStatus] = useState<'all' | LessonState>('all');

  // Form tạo bài học mới
  const [newLessonTitle, setNewLessonTitle] = useState<string>('');
  const [newLessonGroup, setNewLessonGroup] = useState<number>(1);
  const [newLessonArea, setNewLessonArea] = useState<string>('M0');
  const [newLessonSteps, setNewLessonSteps] = useState<Variants>(blankLessonSteps);
  const [newLessonNextStep, setNewLessonNextStep] = useState<string>('');
  const [newLessonVideoMode, setNewLessonVideoMode] = useState<'url' | 'none'>('url');
  const [newLessonVideoUrl, setNewLessonVideoUrl] = useState<string>('');
  const [newLessonAudio, setNewLessonAudio] = useState<LessonAudio>({});
  const [newLessonQuestion, setNewLessonQuestion] = useState<string>('');
  const [newLessonOptions, setNewLessonOptions] = useState<string>('Đáp án A, Đáp án B, Đáp án C, Đáp án D');
  const [newLessonCorrect, setNewLessonCorrect] = useState<number>(0);
  const [newLessonExpl, setNewLessonExpl] = useState<string>('');

  // Trạng thái đồng bộ bản tin (RSS/Atom)
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    details?: { added: number; updated: number; skipped: number; total: number; source: string; timestamp: string };
  } | null>(null);
  const [scheduledInterval, setScheduledInterval] = useState<number>(0); // 0 = Thủ công
  const [newsFilterSearch, setNewsFilterSearch] = useState<string>('');
  const [newsFilterStatus, setNewsFilterStatus] = useState<'all' | 'visible' | 'hidden'>('all');
  const [newsFilterSource, setNewsFilterSource] = useState<'all' | 'sontra_gov' | 'manual' | 'feed'>('all');
  const [isAddNewsOpen, setIsAddNewsOpen] = useState<boolean>(false);
  const [editingNews, setEditingNews] = useState<NewsItem | null>(null);
  const [newNewsTitle, setNewNewsTitle] = useState<string>('');
  const [newNewsSummary, setNewNewsSummary] = useState<string>('');
  const [newNewsContent, setNewNewsContent] = useState<string>('');
  const [newNewsSourceUrl, setNewNewsSourceUrl] = useState<string>('');
  const [newNewsImageUrl, setNewNewsImageUrl] = useState<string>('');
  const [newNewsError, setNewNewsError] = useState<string>('');
  const [newNewsSaving, setNewNewsSaving] = useState<boolean>(false);

  // Phân trang và bộ lọc (tách thành hàm để đếm tổng số mục)
  const [lessonPage, setLessonPage] = useState<number>(1);
  const [newsPage, setNewsPage] = useState<number>(1);

  const lessonMatches = (l: Lesson): boolean => {
    if (lessonFilterStatus !== 'all' && lessonState(l) !== lessonFilterStatus) return false;
    if (lessonFilterArea !== null && (l.area_code ?? '') !== lessonFilterArea) return false;
    if (lessonFilterSearch.trim()) {
      const q = lessonFilterSearch.toLowerCase();
      const matchTitle = l.title.toLowerCase().includes(q);
      const matchBody = l.body.toLowerCase().includes(q);
      const matchNum = String(l.lesson).includes(q);
      if (!matchTitle && !matchBody && !matchNum) return false;
    }
    return true;
  };
  const filteredLessons = lessons.filter(lessonMatches);
  const lessonPageCount = Math.max(1, Math.ceil(filteredLessons.length / PAGE_SIZE));
  const lessonCurrentPage = Math.min(lessonPage, lessonPageCount);
  const lessonPageItems = filteredLessons.slice((lessonCurrentPage - 1) * PAGE_SIZE, lessonCurrentPage * PAGE_SIZE);

  const newsMatches = (n: NewsItem): boolean => {

            if (newsFilterStatus === 'visible' && n.hidden === 1) return false;
            if (newsFilterStatus === 'hidden' && n.hidden === 0) return false;
            if (newsFilterSource === 'sontra_gov' && n.source !== 'sontra_gov') return false;
            if (newsFilterSource === 'manual' && n.source !== 'manual') return false;
    if (newsFilterSource === 'feed' && n.source !== 'feed') return false;
            if (newsFilterSearch.trim()) {
              const q = newsFilterSearch.trim().toLowerCase();
              const matchTitle = n.title.toLowerCase().includes(q);
              const matchSummary = n.summary.toLowerCase().includes(q);
              if (!matchTitle && !matchSummary) return false;
            }
            return true;
            };
  const newsFiltered = news.filter(newsMatches);
  const newsPageCount = Math.max(1, Math.ceil(newsFiltered.length / PAGE_SIZE));
  const newsCurrentPage = Math.min(newsPage, newsPageCount);
  const newsPageItems = newsFiltered.slice((newsCurrentPage - 1) * PAGE_SIZE, newsCurrentPage * PAGE_SIZE);

  // Quay về trang 1 khi đổi bộ lọc
  useEffect(() => setLessonPage(1), [lessonFilterStatus, lessonFilterArea, lessonFilterSearch]);
  useEffect(() => setNewsPage(1), [newsFilterStatus, newsFilterSource, newsFilterSearch]);

  // Nhấn Esc để đóng các hộp thoại sửa/thêm
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') escape.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 1. Phân tích đối chiếu năng lực theo Quy tắc 4.6 (chỉ học viên đủ 5 nhiệm vụ ở CẢ 2 lần đo)
  const comparisonResult = filterEligibleLearnersForComparison(assessments);
  const eligiblePairs = comparisonResult.pairedData;

  const taskKeys = ['task1', 'task2', 'task3', 'task4', 'task5'] as const;
  const taskNames = [
    'Nhiệm vụ 1: Thiết bị & Kết nối cơ bản',
    'Nhiệm vụ 2: Dịch vụ công & Thông tin Sơn Trà',
    'Nhiệm vụ 3: Giao tiếp & Mạng xã hội an toàn',
    'Nhiệm vụ 4: Thanh toán số & Tiện ích dân sinh',
    'Nhiệm vụ 5: Tự bảo vệ & Phòng chống lừa đảo số',
  ];

  const taskStats = taskKeys.map((key, idx) => {
    if (eligiblePairs.length === 0) {
      return { key, title: taskNames[idx], preAvg: 0, postAvg: 0, diff: 0 };
    }
    const preSum = eligiblePairs.reduce((acc, p) => acc + (p.pre.scores[key] || 0), 0);
    const postSum = eligiblePairs.reduce((acc, p) => acc + (p.post.scores[key] || 0), 0);
    const preAvg = Number((preSum / eligiblePairs.length).toFixed(2));
    const postAvg = Number((postSum / eligiblePairs.length).toFixed(2));
    const diff = Number((postAvg - preAvg).toFixed(2));
    return { key, title: taskNames[idx], preAvg, postAvg, diff };
  });

  // 2. Thống kê theo 5 nhóm bài học
  const groupStats = GROUPS_META.map((g) => {
    const groupLessons = lessons.filter((l) => l.group_no === g.id && !l.deleted_at);
    const lessonIds = new Set(groupLessons.map((l) => l.lesson));
    const completedProgress = progress.filter((p) => lessonIds.has(p.lesson) && p.done === 1);
    const passedProgress = progress.filter((p) => lessonIds.has(p.lesson) && p.score === 1);

    return {
      groupNo: g.id,
      name: g.name,
      totalLessons: groupLessons.length,
      completedCount: completedProgress.length,
      passedQuizCount: passedProgress.length,
    };
  });

  // 3. Thống kê kiểm tra hiểu bài chi tiết theo từng học viên (Quy tắc 4.17)
  const learnerDetailedStats = learners.map((lrn) => {
    const lrnProgress = progress.filter((p) => p.learner === lrn.id);
    const quizStats = calculateQuizPassStatus(lessons.filter((l) => !l.deleted_at), lrnProgress);
    const completedCount = lrnProgress.filter((p) => p.done === 1).length;

    return {
      id: lrn.id,
      code: lrn.code,
      name: lrn.full_name || lrn.email || lrn.code,
      email: lrn.email,
      provider: lrn.auth_provider || 'local',
      completedCount,
      passedQuizCount: quizStats.passedLessonCount,
      visibleCount: quizStats.visibleLessonCount,
      percentage: quizStats.percentage,
      isPassed: quizStats.isPassed,
      hasAttempts: quizStats.hasAttempts,
    };
  });

  // Xuất CSV Báo cáo Đối chiếu Năng lực (Quy tắc 4.6, UTF-8 BOM, UTC+7)
  const handleExportPrePostCsv = () => {
    const headers = [
      'Mã học viên',
      'T1 Trước',
      'T2 Trước',
      'T3 Trước',
      'T4 Trước',
      'T5 Trước',
      'T1 Sau',
      'T2 Sau',
      'T3 Sau',
      'T4 Sau',
      'T5 Sau',
      'Địa điểm cơ sở',
      'Người đánh giá trước',
      'Người đánh giá sau',
      'Thời gian đo trước (UTC+7)',
      'Thời gian đo sau (UTC+7)',
    ];

    const rows = eligiblePairs.map((p) => [
      p.learnerId,
      p.pre.scores.task1 ?? '',
      p.pre.scores.task2 ?? '',
      p.pre.scores.task3 ?? '',
      p.pre.scores.task4 ?? '',
      p.pre.scores.task5 ?? '',
      p.post.scores.task1 ?? '',
      p.post.scores.task2 ?? '',
      p.post.scores.task3 ?? '',
      p.post.scores.task4 ?? '',
      p.post.scores.task5 ?? '',
      p.post.location || p.pre.location || 'Sơn Trà',
      p.pre.assessor,
      p.post.assessor,
      formatUtcPlus7(p.pre.created),
      formatUtcPlus7(p.post.created),
    ]);

    exportCsvWithBom(headers, rows, `son_tra_so_doi_chieu_nang_luc_${Date.now()}.csv`);
  };

  // Xuất CSV Báo cáo Tiến độ Học viên
  const handleExportLearnersCsv = () => {
    const headers = [
      'Mã học viên',
      'Họ và tên',
      'Email',
      'Hình thức đăng nhập',
      'Số bài hoàn thành',
      'Số bài đạt quiz',
      'Tổng số bài hiện',
      'Tỷ lệ đạt (%)',
      'Trạng thái đạt chuẩn (≥70%)',
    ];

    const rows = learnerDetailedStats.map((l) => [
      l.code,
      l.name,
      l.email || '',
      l.provider,
      l.completedCount,
      l.passedQuizCount,
      l.visibleCount,
      `${l.percentage}%`,
      l.isPassed ? 'ĐẠT CHUẨN' : 'CHƯA ĐẠT',
    ]);

    exportCsvWithBom(headers, rows, `son_tra_so_bao_cao_hoc_vien_${Date.now()}.csv`);
  };

  // Thêm TNV mới
  const handleCreateVolunteerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVolMsg(null);
    try {
      await onAddVolunteer({
        email: volEmail,
        fullName: volFullName,
        initialPassword: volPassword,
        phone: volPhone,
        organization: volOrg,
      });
      setVolMsg({ type: 'success', text: `Đã khởi tạo TNV ${volFullName} thành công! Cờ must_change=1 đã được bật.` });
      setVolEmail('');
      setVolFullName('');
      setVolPhone('');
      setTimeout(() => {
        setIsAddVolunteerOpen(false);
        setVolMsg(null);
      }, 1500);
    } catch (err: any) {
      setVolMsg({ type: 'error', text: err.message || 'Lỗi khi tạo tình nguyện viên.' });
    }
  };

  const openEditor = (lesson: Lesson) => {
    draft.reset();
    setEditedSteps(null);
    setFormError(null);
    setEditingLesson(lesson);
  };

  /** Phần chữ của bài được dựng lại từ các bước để trang học và danh sách luôn khớp. */
  const contentFrom = (steps: Variants): Pick<Lesson, 'body' | 'variants'> | null => {
    const variants = completeVariants(steps);
    return variants && { variants, body: bodyFromVariant((variants.full ?? variants.easy)!) };
  };
  const NO_STEPS = 'Cần ít nhất một bước có nội dung.';

  // Lưu sửa bài học (ghi snapshot vào lesson_versions)
  const [savingEdit, handleSaveLessonEdit] = useBusy(async (e: React.FormEvent) => {
    if (!editingLesson) return;
    const content = editedSteps ? contentFrom(editedSteps) : { variants: undefined };
    if (!content) return setFormError(NO_STEPS);
    const error = await onUpdateLesson({ ...editingLesson, ...content });
    setFormError(error);
    if (!error) {
      draft.reset();
      setEditingLesson(null);
    }
  });

  const confirmApprove = (l: Lesson) => {
    const orgs = orgNames(l.required_orgs ?? []);
    const message = `Đăng bài #${l.lesson} "${l.title}" cho người dân ngay?\n\nCơ quan phụ trách: ${orgs}. Phần nào cơ quan chưa tự xác nhận sẽ ghi: "${ADMIN_APPROVAL_NOTE}".`;
    if (window.confirm(message)) onApproveLesson(l.lesson);
  };

  // Thêm bài học mới
  const [savingNew, handleCreateLesson] = useBusy(async (e: React.FormEvent) => {
    const content = contentFrom(newLessonSteps);
    if (!content) return setFormError(NO_STEPS);
    const nextLessonNo = Math.max(...lessons.map((l) => l.lesson), 0) + 1;
    const opts = newLessonOptions.split(',').map((s) => s.trim()).filter(Boolean);

    // Xác định video
    let video_url: string | undefined = undefined;
    let video_type: 'url' | 'file' | undefined = undefined;
    let video_filename: string | undefined = undefined;

    if (newLessonVideoMode === 'url' && newLessonVideoUrl.trim()) {
      video_url = newLessonVideoUrl.trim();
      video_type = 'url';
    }

    const newL: Lesson = {
      lesson: nextLessonNo,
      title: newLessonTitle.trim(),
      group_no: Number(newLessonGroup),
      area_code: newLessonArea,
      status: 'draft',
      ...content,
      body: content.body,
      quiz: {
        question: newLessonQuestion.trim(),
        options: opts.length > 0 ? opts : ['Đáp án A', 'Đáp án B'],
        correctChoice: Number(newLessonCorrect),
        explanation: newLessonExpl.trim() || 'Vui lòng đọc lại bài học.',
      },
      next_step: newLessonNextStep.trim() || undefined,
      video_url,
      video_type,
      video_filename,
      ...newLessonAudio,
      hidden: 0,
      deleted_at: null,
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    };

    const error = await onAddLesson(newL);
    setFormError(error);
    if (error) return;
    draft.reset();
    setIsCreateLessonOpen(false);
    setNewLessonTitle('');
    setNewLessonSteps(blankLessonSteps());
    setNewLessonNextStep('');
    setNewLessonVideoUrl('');
    setNewLessonAudio({});
    setNewLessonQuestion('');
  });

  const closeEditor = () => {
    if (draft.confirmDiscard()) setEditingLesson(null);
  };
  const closeCreator = () => {
    if (draft.confirmDiscard()) setIsCreateLessonOpen(false);
  };
  // Phím Esc được gắn một lần nên gọi qua ref để luôn dùng trạng thái mới nhất.
  const escape = useRef(() => {});
  escape.current = () => {
    if (editingLesson) closeEditor();
    if (isCreateLessonOpen) closeCreator();
    setIsAddNewsOpen(false);
  };

  // Đồng bộ bản tin từ nguồn RSS đã cấu hình
  const handleTriggerSync = async () => {
    if (!onSyncNews) return;
    setIsSyncing(true);
    setSyncStatusMsg(null);
    try {
      const res = await onSyncNews();
      setSyncStatusMsg({
        type: 'success',
        text: res.message || 'Đồng bộ tin tức thành công!',
        details: {
          added: res.added,
          updated: res.updated,
          skipped: res.skipped,
          total: res.total,
          source: res.source,
          timestamp: res.timestamp,
        },
      });
    } catch (err: any) {
      // 403 = tính năng đang tắt chủ đích: không phải lỗi, hiển thị trung tính
      setSyncStatusMsg(
        err.status === 403
          ? { type: 'info', text: err.message }
          : { type: 'error', text: `Lỗi khi đồng bộ: ${err.message}` }
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // Cấu hình lịch đồng bộ định kỳ (Cron Schedule)
  const handleScheduleChange = async (minutes: number) => {
    setScheduledInterval(minutes);
    setSyncStatusMsg({
      type: 'info',
      text: minutes > 0
        ? `Đã cài đặt lịch Cron: Tự động cào và đồng bộ tin tức mỗi ${minutes >= 60 ? `${minutes / 60} giờ` : `${minutes} phút`}.`
        : 'Đã chuyển sang chế độ đồng bộ thủ công (Tắt Cron).',
    });
  };

  // Tạo bài viết thủ công
  const handleCreateNewsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNewsTitle.trim() || newNewsSaving) return;
    const now = new Date().toISOString();
    setNewNewsError('');
    setNewNewsSaving(true);
    try {
      await onAddNews({
      id: Date.now(),
      title: newNewsTitle.trim(),
      summary: newNewsSummary.trim() || 'Thông tin chỉ đạo, hoạt động chuyển đổi số Sơn Trà.',
      content: newNewsContent.trim() || newNewsSummary.trim(),
      source_url: newNewsSourceUrl.trim() || undefined,
      image_url: newNewsImageUrl.trim() || undefined,
      source: 'manual',
      status: 'published',
      hidden: 0,
      published_at: now,
      created_by: 'Quản trị viên Sơn Trà Số',
      created: now,
      updated: now,
      });
      setIsAddNewsOpen(false);
      setNewNewsTitle('');
      setNewNewsSummary('');
      setNewNewsContent('');
      setNewNewsSourceUrl('');
      setNewNewsImageUrl('');
    } catch (err) {
      // Giữ nguyên nội dung đã nhập để quản trị viên sửa và lưu lại.
      setNewNewsError(err instanceof Error ? err.message : 'Không đăng được bài viết.');
    } finally {
      setNewNewsSaving(false);
    }
  };

  const volunteerAccounts = accounts.filter((a) => a.role === 'volunteer');
  const pagedLearners = usePagination(learnerDetailedStats, PAGE_SIZE);
  const pagedVolunteers = usePagination(volunteerAccounts, PAGE_SIZE);
  const pagedVersions = usePagination(lessonVersions.filter((v) => v.lesson === showVersionHistory), 5, String(showVersionHistory));

  return (
    <div className="text-base">
      <AdminShell active={activeTab} onSelect={setActiveTab} counts={{ volunteers: volunteerAccounts.length }}>
      {activeTab === 'hero' && <HeroSlidesAdmin />}
      {activeTab === 'groups' && <GroupsAdmin accounts={accounts} />}
      {activeTab === 'pilot' && <PilotDashboard />}
      {activeTab === 'editorial' && <EditorialAdmin lessons={lessons} onLessonChanged={onLessonChanged} />}
      {activeTab === 'support' && (
        <div className="space-y-6">
          <SupportAdmin accounts={accounts} />
          <ChatInsights />
          <SupportQueue />
          <ClassesPanel lessons={lessons} />
        </div>
      )}

      {/* ================= TAB 1: THỐNG KÊ & BÁO CÁO CHUYÊN SÂU ================= */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <AdminOverview
            lessons={lessons}
            progress={progress}
            accounts={accounts}
            learnerCount={learners.length}
            onOpenEditorial={() => setActiveTab('editorial')}
          />

          {/* Sub-tab selection */}
          <div className="flex flex-wrap items-center gap-2 bg-gray-100 p-1.5 rounded-2xl max-w-xl">
            <button
              type="button"
              onClick={() => setReportSubTab('prepost')}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5 ${
                reportSubTab === 'prepost'
                  ? 'bg-white text-marine-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-ocean-700" />
              <span>Năng lực số Trước &amp; Sau Khóa học</span>
            </button>

            <button
              type="button"
              onClick={() => setReportSubTab('groups')}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5 ${
                reportSubTab === 'groups'
                  ? 'bg-white text-marine-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Layers className="w-4 h-4 text-marine-600" />
              <span>Báo cáo 5 Nhóm bài</span>
            </button>

            <button
              type="button"
              onClick={() => setReportSubTab('learners')}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5 ${
                reportSubTab === 'learners'
                  ? 'bg-white text-marine-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 text-amber-700" />
              <span>Kiểm tra từng Học viên</span>
            </button>
          </div>

          {/* BÁO CÁO 1: ĐỐI CHIẾU NĂNG LỰC TRƯỚC - SAU (QUY TẮC 4.6) */}
          {reportSubTab === 'prepost' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="bg-ocean-100 text-ocean-800 text-sm font-bold px-2.5 py-1 rounded-md uppercase font-mono">
                      Khảo sát Thực nghiệm Khoa học
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 mt-1">
                      Báo cáo Đối chiếu Năng lực số Trước & Sau Khóa học
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportPrePostCsv}
                    className="min-h-[44px] px-5 py-2.5 bg-ocean-700 hover:bg-ocean-800 text-white font-bold text-sm rounded-xl flex items-center gap-2 transition shadow-sm self-start sm:self-auto"
                  >
                    <Download className="w-4 h-4" />
                    Xuất CSV (UTF-8 BOM, UTC+7)
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    Quy tắc 4.6: Chỉ tính học viên hoàn thành đủ 5 nhiệm vụ ở CẢ HAI lần đo!
                  </p>
                  <p className="text-sm text-amber-800">
                    Các phiếu có trường null ("chưa đánh giá" theo Quy tắc 4.2) hoặc chỉ có 1 lần đo bị loại trừ khỏi bảng thống kê đối chiếu cặp để bảo đảm tính chuẩn xác khoa học.
                  </p>
                </div>

                {/* Thẻ số liệu */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
                    <div className="text-sm font-semibold text-gray-500 uppercase">Tổng số học viên khảo sát</div>
                    <div className="text-2xl font-black text-gray-900 mt-1">{learners.length} học viên</div>
                  </div>

                  <div className="p-4 rounded-2xl bg-ocean-50 border border-ocean-200">
                    <div className="text-sm font-semibold text-ocean-800 uppercase">Học viên đủ 5 nhiệm vụ 2 lần</div>
                    <div className="text-2xl font-black text-ocean-800 mt-1">{comparisonResult.eligibleLearners.length} học viên</div>
                    <span className="text-sm text-ocean-700 font-semibold">Được đưa vào phân tích đối chiếu</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                    <div className="text-sm font-semibold text-rose-800 uppercase">Học viên chưa đủ điều kiện</div>
                    <div className="text-2xl font-black text-rose-800 mt-1">{learners.length - comparisonResult.eligibleLearners.length} học viên</div>
                    <span className="text-sm text-rose-700">Bị loại trừ (thiếu task hoặc chỉ có 1 lần đo)</span>
                  </div>
                </div>

                {/* 5 Nhiệm vụ Trước vs Sau */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                  {taskStats.map((st) => (
                    <div
                      key={st.key}
                      className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-2.5 flex flex-col justify-between"
                    >
                      <h5 className="font-bold text-gray-900 text-sm">{st.title}</h5>

                      <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-gray-200">
                        <div>
                          <div className="text-sm text-gray-500">Trước (Pre)</div>
                          <div className="text-base font-bold text-amber-700">{st.preAvg}</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-500">Sau (Post)</div>
                          <div className="text-base font-bold text-ocean-700">{st.postAvg}</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-500">Tăng trưởng</div>
                          <div className="text-base font-black text-marine-700">+{st.diff}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* BÁO CÁO 2: TỔNG HỢP THEO 5 NHÓM BÀI HỌC */}
          {reportSubTab === 'groups' && (
            <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    Báo cáo Tổng hợp Hoàn thành theo 5 Nhóm Nhiệm vụ
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Theo dõi tỷ lệ hoàn thành bài học và vượt qua câu hỏi trắc nghiệm của từng nhóm chuyên đề.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groupStats.map((grp) => (
                  <div key={grp.groupNo} className="p-5 rounded-2xl border border-gray-200 bg-gray-50/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold px-2 py-0.5 rounded bg-marine-100 text-marine-800">
                        Nhóm {grp.groupNo}
                      </span>
                      <span className="text-sm text-gray-500 font-mono">{grp.totalLessons} bài học</span>
                    </div>

                    <h4 className="font-bold text-gray-900 text-sm">{grp.name}</h4>

                    <div className="space-y-1.5 pt-2 border-t border-gray-200 text-sm">
                      <div className="flex justify-between text-gray-600">
                        <span>Lượt hoàn thành bài:</span>
                        <strong className="text-gray-900">{grp.completedCount} lượt</strong>
                      </div>
                      <div className="flex justify-between text-gray-600">
                        <span>Lượt vượt qua Quiz:</span>
                        <strong className="text-ocean-700 font-bold">{grp.passedQuizCount} lượt</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BÁO CÁO 3: KIỂM TRA HIỂU BÀI TỪNG HỌC VIÊN */}
          {reportSubTab === 'learners' && (
            <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    Báo cáo Kiểm tra Hiểu bài Chi tiết từng Học viên
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Chuẩn Quy tắc 4.17: Đạt chuẩn khi đúng từ 70% số bài học đang hiện trở lên (so sánh số nguyên).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportLearnersCsv}
                  className="min-h-[44px] px-4 py-2 bg-ocean-700 hover:bg-ocean-800 text-white font-bold text-sm rounded-xl flex items-center gap-2 transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Xuất danh sách CSV (UTF-8 BOM)
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500 bg-gray-50/80">
                      <th className="py-2.5 px-3">Mã học viên</th>
                      <th className="py-2.5 px-3">Họ và tên / Email</th>
                      <th className="py-2.5 px-3">Xác thực</th>
                      <th className="py-2.5 px-3">Đã hoàn thành</th>
                      <th className="py-2.5 px-3">Kết quả Quiz (Tử/Mẫu)</th>
                      <th className="py-2.5 px-3">Tỷ lệ (%)</th>
                      <th className="py-2.5 px-3">Chuẩn năng lực (≥70%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pagedLearners.items.map((l) => (
                      <tr key={l.id} className="hover:bg-gray-50/60">
                        <td className="py-3 px-3 font-bold text-gray-900 font-mono">{l.code}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-gray-900">{l.name}</div>
                          {l.email && <div className="text-sm text-gray-500 font-mono">{l.email}</div>}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-sm font-bold ${
                              l.provider === 'google'
                                ? 'bg-marine-100 text-marine-900'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {l.provider === 'google' ? 'Google OAuth' : 'Email/Pass'}
                          </span>
                        </td>
                        <td className="py-3 px-3">{l.completedCount} bài</td>
                        <td className="py-3 px-3 font-mono font-bold text-ocean-800">
                          {l.passedQuizCount} / {l.visibleCount} bài
                        </td>
                        <td className="py-3 px-3 font-bold">{l.percentage}%</td>
                        <td className="py-3 px-3">
                          {!l.hasAttempts ? (
                            <span className="text-gray-600 italic">Chưa làm bài</span>
                          ) : l.isPassed ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-ocean-100 text-ocean-800 text-sm font-bold">
                              ĐẠT CHUẨN (≥70%)
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-sm font-bold">
                              Chưa đạt
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={pagedLearners.page} pageCount={pagedLearners.pageCount} onPage={pagedLearners.setPage} label="học viên" />
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: QUẢN LÝ TÌNH NGUYỆN VIÊN (ADMIN ONLY) ================= */}
      {activeTab === 'volunteers' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-sm font-bold px-2 py-0.5 rounded bg-marine-100 text-marine-800 uppercase font-mono">
                  Phân cấp Quản trị
                </span>
                <h3 className="text-xl font-black text-gray-900 mt-1">
                  Quản lý Đội ngũ Tình nguyện viên Cơ sở
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Tình nguyện viên <strong>KHÔNG tự đăng ký</strong>. Toàn bộ tài khoản do Admin cấp phát. Khi kết thúc đợt tình nguyện, Admin thực hiện <strong>Vô hiệu hóa (Deactivate)</strong> mà <strong>không xóa cứng</strong> dữ liệu phiếu đánh giá đã ghi nhận.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddVolunteerOpen(true)}
                className="min-h-[44px] px-4 py-2 bg-marine-700 hover:bg-marine-800 text-white font-bold text-sm rounded-xl flex items-center gap-2 transition shadow-sm self-start sm:self-auto"
              >
                <UserPlus className="w-4 h-4" />
                Khởi tạo Tình nguyện viên mới
              </button>
            </div>

            {/* Danh sách TNV */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 bg-gray-50/80">
                    <th className="py-2.5 px-3">Họ và tên TNV</th>
                    <th className="py-2.5 px-3">Email liên hệ</th>
                    <th className="py-2.5 px-3">Đơn vị / Tổ</th>
                    <th className="py-2.5 px-3">Số phiếu đã ghi</th>
                    <th className="py-2.5 px-3">Trạng thái (active)</th>
                    <th className="py-2.5 px-3">Cờ đổi MK (must_change)</th>
                    <th className="py-2.5 px-3">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pagedVolunteers.items.map((vol) => {
                    const countAsm = assessments.filter((a) => a.assessor.toLowerCase() === vol.email.toLowerCase()).length;
                    return (
                      <tr key={vol.id} className="hover:bg-gray-50/60">
                        <td className="py-3 px-3 font-bold text-gray-900">{vol.full_name}</td>
                        <td className="py-3 px-3 font-mono text-gray-600">{vol.email}</td>
                        <td className="py-3 px-3 text-gray-600">{vol.organization || 'Tổ TNV Sơn Trà'}</td>
                        <td className="py-3 px-3 font-bold text-ocean-800">{countAsm} phiếu</td>
                        <td className="py-3 px-3">
                          {vol.active === 1 ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-ocean-100 text-ocean-800 text-sm font-bold flex items-center gap-1 w-max">
                              <CheckCircle className="w-3.5 h-3.5" /> Hoạt động
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-sm font-bold w-max">
                              Đã vô hiệu hóa (0)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {vol.must_change === 1 ? (
                            <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded text-sm font-bold">
                              1 (Buộc đổi lần đầu)
                            </span>
                          ) : (
                            <span className="text-gray-500 text-sm">0 (Đã đổi)</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleAccountActive(vol.id)}
                              className={`min-h-[36px] px-3 py-1 text-sm font-bold rounded-lg border transition ${
                                vol.active === 1
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-ocean-200 text-ocean-700 hover:bg-ocean-50'
                              }`}
                            >
                              {vol.active === 1 ? 'Vô hiệu hóa' : 'Kích hoạt lại'}
                            </button>

                            <button
                              type="button"
                              onClick={() => onResetAccountMustChange(vol.id)}
                              className="min-h-[36px] px-2.5 py-1 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100"
                              title="Yêu cầu TNV đổi mật khẩu ở lần đăng nhập tới"
                            >
                              {vol.must_change === 1 ? 'Bỏ cờ đổi MK' : 'Buộc đổi MK'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={pagedVolunteers.page} pageCount={pagedVolunteers.pageCount} onPage={pagedVolunteers.setPage} label="tình nguyện viên" />
          </div>

          {/* Modal Thêm TNV mới */}
          {isAddVolunteerOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-lg text-gray-900 flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-marine-700" />
                    Khởi tạo Tài khoản Tình nguyện viên
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsAddVolunteerOpen(false)}
                    className="text-gray-600 hover:text-gray-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleCreateVolunteerSubmit} className="space-y-3">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Họ và tên TNV:</label>
                    <input
                      type="text"
                      value={volFullName}
                      onChange={(e) => setVolFullName(e.target.value)}
                      placeholder="Ví dụ: Hoàng Minh Đức"
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Email đăng nhập:</label>
                    <input
                      type="email"
                      value={volEmail}
                      onChange={(e) => setVolEmail(e.target.value)}
                      placeholder="tnv.duc@sontra.edu.vn"
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">
                      Mật khẩu tạm thời (10 - 200 ký tự):
                    </label>
                    <PasswordInput
                      value={volPassword}
                      onChange={(e) => setVolPassword(e.target.value)}
                      minLength={10}
                      maxLength={200}
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Đơn vị / Tổ công tác:</label>
                    <input
                      type="text"
                      value={volOrg}
                      onChange={(e) => setVolOrg(e.target.value)}
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                    />
                  </div>

                  {volMsg && (
                    <div
                      className={`p-3 rounded-xl text-sm ${
                        volMsg.type === 'success' ? 'bg-ocean-50 text-ocean-800' : 'bg-rose-50 text-rose-800'
                      }`}
                    >
                      {volMsg.text}
                    </div>
                  )}

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddVolunteerOpen(false)}
                      className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-bold text-gray-700"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 py-2 bg-marine-700 hover:bg-marine-800 text-white font-bold text-sm rounded-xl shadow-sm"
                    >
                      Cấp tài khoản & Bật cờ must_change
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: QUẢN LÝ BÀI HỌC & XÓA MỀM ================= */}
      {activeTab === 'lessons' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-gray-200 p-3 sm:p-6 shadow-sm space-y-5">
            {/* Header Tab */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold px-2 py-0.5 rounded bg-ocean-100 text-ocean-800 uppercase font-mono">
                    Quản lý Vòng đời & Bản lưu
                  </span>
                  <span className="text-sm text-gray-500 font-mono">Quy tắc 4.4, 4.15 & Soft Delete</span>
                </div>
                <h3 className="text-2xl font-black text-gray-900 mt-1">
                  Quản lý Nội dung Bài học, Video & Âm thanh Thuyết minh
                </h3>
                <p className="text-sm text-gray-500 mt-1 max-w-3xl">
                  Áp dụng <strong>Xóa mềm (Soft Delete)</strong> sử dụng trường <code>deleted_at</code> thay vì xóa cứng khỏi cơ sở dữ liệu, đảm bảo bảo toàn tính toàn vẹn tham chiếu của tiến độ học tập và các lượt quiz lịch sử. Hỗ trợ tải tệp Video (.mp4, .webm) hoặc nhúng URL YouTube, cùng tệp âm thanh đọc bài (.mp3, .wav) cho người lớn tuổi.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  draft.reset();
                  setIsCreateLessonOpen(true);
                }}
                className="min-h-[46px] px-5 py-2.5 bg-ocean-700 hover:bg-ocean-800 text-white font-bold text-sm rounded-xl flex items-center gap-2 transition shadow-sm self-start sm:self-auto cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Thêm bài học mới
              </button>
            </div>

            {/* Thanh công cụ định vị nhanh & Lọc bài học (Khắc phục cuộn chuột dài) */}
            <div className="bg-gray-50/80 p-3 sm:p-4 rounded-2xl border border-gray-200 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {/* Ô tìm kiếm: tối thiểu đủ đọc gợi ý; không đủ chỗ thì bộ lọc trạng thái xuống dòng */}
                <div className="relative flex-1 basis-72 min-w-0">
                  <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-600" />
                  <input
                    type="text"
                    placeholder="Tìm theo tiêu đề, nội dung hoặc mã bài #..."
                    value={lessonFilterSearch}
                    onChange={(e) => setLessonFilterSearch(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-ocean-600"
                  />
                  {lessonFilterSearch && (
                    <button
                      type="button"
                      onClick={() => setLessonFilterSearch('')}
                      className="absolute right-3 top-3 text-sm text-gray-600 hover:text-gray-700"
                    >
                      Xóa
                    </button>
                  )}
                </div>

                {/* Bộ lọc trạng thái bài */}
                <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-gray-200 text-sm font-semibold max-w-full">
                  <button
                    type="button"
                    onClick={() => setLessonFilterStatus('all')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                      lessonFilterStatus === 'all'
                        ? 'bg-ocean-700 text-white shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Tất cả ({lessons.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonFilterStatus('live')}
                    aria-pressed={lessonFilterStatus === 'live'}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                      lessonFilterStatus === 'live' ? 'bg-ocean-700 text-white shadow-2xs' : 'text-gray-700 hover:text-gray-900'
                    }`}
                  >
                    Đang hiện ({lessons.filter((l) => lessonState(l) === 'live').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonFilterStatus('pending')}
                    aria-pressed={lessonFilterStatus === 'pending'}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                      lessonFilterStatus === 'pending' ? 'bg-gray-800 text-white shadow-2xs' : 'text-gray-700 hover:text-gray-900'
                    }`}
                  >
                    Nháp / chờ thẩm định ({lessons.filter((l) => lessonState(l) === 'pending').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonFilterStatus('hidden')}
                    aria-pressed={lessonFilterStatus === 'hidden'}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                      lessonFilterStatus === 'hidden' ? 'bg-amber-800 text-white shadow-2xs' : 'text-amber-800 hover:text-amber-900'
                    }`}
                  >
                    Đã ẩn ({lessons.filter((l) => lessonState(l) === 'hidden').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonFilterStatus('deleted')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                      lessonFilterStatus === 'deleted'
                        ? 'bg-rose-700 text-white shadow-2xs'
                        : 'text-rose-700 hover:text-rose-800'
                    }`}
                  >
                    Đã xóa mềm ({lessons.filter((l) => Boolean(l.deleted_at)).length})
                  </button>
                </div>
              </div>

              {/* Lọc theo 8 miền năng lực */}
              <AreaFilter lessons={lessons} value={lessonFilterArea} onChange={setLessonFilterArea} />
            </div>

            {/* Danh sách bài học */}
            <div className="space-y-3 pt-2">
              {lessonPageItems
                .map((l) => {
                  const isSoftDeleted = Boolean(l.deleted_at);
                  const versionsCount = lessonVersions.filter((v) => v.lesson === l.lesson).length;

                  return (
                    <div
                      key={l.lesson}
                      className={`p-3 sm:p-5 rounded-2xl border-2 transition flex flex-col gap-3 ${
                        isSoftDeleted
                          ? 'bg-rose-50/60 border-rose-300'
                          : l.hidden === 1
                          ? 'bg-amber-50/50 border-amber-200'
                          : lessonState(l) === 'pending'
                          ? 'bg-gray-50 border-dashed border-gray-400'
                          : 'bg-white border-gray-200 hover:border-ocean-300 shadow-2xs'
                      }`}
                    >
                      {/* Thông tin bài: chiếm trọn bề ngang thẻ, không bị cụm nút ép hẹp */}
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                            #{l.lesson}
                          </span>
                          <AreaBadge code={l.area_code} />

                          {/* Huy hiệu Video */}
                          {l.video_url && (
                            <span className="text-sm font-semibold px-2 py-0.5 rounded bg-marine-100 text-marine-900 border border-marine-200 flex items-center gap-1">
                              {l.video_type === 'file' ? <FileVideo className="w-3 h-3 text-marine-700" /> : <Video className="w-3 h-3 text-marine-700" />}
                              <span>Video URL</span>
                            </span>
                          )}

                          {/* Huy hiệu Âm thanh đọc bài (Audio Narration) */}
                          {l.audio_url && (
                            <span className="text-sm font-semibold px-2 py-0.5 rounded bg-marine-100 text-marine-900 border border-marine-200 flex items-center gap-1">
                              <Headphones className="w-3 h-3 text-marine-700" />
                              <span>{l.audio_type === 'file' ? (l.audio_filename || 'Tệp Audio') : 'Audio URL'}</span>
                            </span>
                          )}

                          {/* Trạng thái vòng đời */}
                          <LessonStateBadge lesson={l} />
                          <MissingMediaBadge lesson={l} />
                        </div>

                        <h4 className="font-bold text-base sm:text-lg text-gray-900 leading-snug">
                          {l.title}
                        </h4>
                        <p className="text-sm text-gray-500 line-clamp-2">{l.body}</p>

                        <UnconfirmedNotice lesson={l} />

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600 font-mono pt-1">
                          <span>Tạo: {formatUtcPlus7(l.created)}</span>
                          <span aria-hidden="true" className="hidden sm:inline">•</span>
                          <span>Sửa: {formatUtcPlus7(l.updated)}</span>
                        </div>
                      </div>

                      {/* Hàng thao tác: dưới thông tin bài, xuống dòng gọn khi màn hình hẹp */}
                      {l.status && l.status !== 'published' && l.published_version_id && !isSoftDeleted && (
                        <p className="text-sm text-amber-900">
                          Người học đang thấy bản đã đăng. Thay đổi mới (kể cả ảnh vừa tải) chỉ tới người học sau khi bấm <strong>Phê duyệt &amp; Đăng bài</strong>.
                        </p>
                      )}
                      <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-gray-200">
                        {!isSoftDeleted ? (
                          <>
                            {l.status && l.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() => confirmApprove(l)}
                                className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-ocean-800 hover:bg-ocean-900 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Phê duyệt &amp; Đăng bài
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditor(l)}
                              className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-100 text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5 text-ocean-700" /> Sửa bài
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleLessonVisibility(l.lesson)}
                              className="min-h-[42px] px-3.5 py-1.5 rounded-xl text-sm font-bold border border-gray-300 hover:bg-gray-100 flex items-center gap-1.5 transition cursor-pointer"
                            >
                              {l.hidden === 1 ? (
                                <>
                                  <Eye className="w-3.5 h-3.5 text-ocean-700" /> Hiện bài
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5 text-amber-700" /> Ẩn bài
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa mềm bài #${l.lesson} “${l.title}”? Người học sẽ không còn thấy bài; có thể khôi phục lại sau.`)) onSoftDeleteLesson(l.lesson);
                              }}
                              className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
                              title="Xóa mềm bảo vệ toàn vẹn tham chiếu"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Xóa mềm
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRestoreLesson(l.lesson)}
                            className="min-h-[42px] px-4 py-1.5 rounded-xl bg-ocean-600 text-white hover:bg-ocean-700 text-sm font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Khôi phục bài
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowVersionHistory(showVersionHistory === l.lesson ? null : l.lesson)}
                          className={`min-h-[42px] px-3.5 py-1.5 rounded-xl border text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            showVersionHistory === l.lesson
                              ? 'bg-marine-100 text-marine-900 border-marine-300'
                              : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <History className="w-3.5 h-3.5" />
                          Bản lưu ({versionsCount})
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <Pager page={lessonCurrentPage} pageCount={lessonPageCount} total={filteredLessons.length} onChange={setLessonPage} />

          {/* Form Sửa bài học */}
                    {editingLesson && (
            <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-3 sm:p-8" role="dialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget) closeEditor(); }}>
              <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-3xl border-2 border-ocean-600 p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="font-black text-xl text-gray-900 flex items-center gap-2">
                  <Edit className="w-5 h-5 text-ocean-700" />
                  Chỉnh sửa Bài học #{editingLesson.lesson} (Tự động ghi bản lưu vào lesson_versions)
                </h4>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="text-gray-600 hover:text-gray-600 text-sm font-bold min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveLessonEdit} onChange={draft.touch} className="space-y-4">
                <FormSection step={1} title="Thông tin chung">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-bold text-gray-700 mb-1">Tiêu đề bài học</label>
                      <input
                        type="text"
                        aria-label="Tiêu đề bài học"
                        value={editingLesson.title}
                        onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-ocean-500 font-bold"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Nhóm thẩm định (cơ quan duyệt):</label>
                      <select
                        aria-label="Nhóm thẩm định"
                        value={editingLesson.group_no}
                        onChange={(e) => setEditingLesson({ ...editingLesson, group_no: Number(e.target.value) })}
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-ocean-500 font-semibold"
                      >
                        {GROUPS_META.map((g) => (
                          <option key={g.id} value={g.id}>
                            Nhóm {g.id}: {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <AreaSelect value={editingLesson.area_code ?? ''} onChange={(code) => setEditingLesson({ ...editingLesson, area_code: code || null })} />
                  </div>
                </FormSection>

                <FormSection step={2} title="Hướng dẫn từng bước">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-bold text-gray-900 mb-1">Nội dung bài học theo từng bước</legend>
                    <VariantsForm
                      key={editingLesson.lesson}
                      variants={editedSteps ?? editableVariants(editingLesson)}
                      onChange={(next) => {
                      draft.touch();
                      setEditedSteps((prev) => (typeof next === 'function' ? next(prev ?? editableVariants(editingLesson)) : next));
                    }}
                      body={editingLesson.body}
                      lessonNo={editingLesson.lesson}
                      initialLevel="full"
                    />
                  </fieldset>
                </FormSection>

                <FormSection step={3} title="Video và âm thanh">
                  {/* Quản lý Video cho bài học đang sửa */}
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-gray-800 flex items-center gap-1.5 uppercase tracking-wide">
                        <Video className="w-4 h-4 text-marine-600" />
                        Video Bài học (liên kết YouTube hoặc URL)
                      </label>
                      {editingLesson.video_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingLesson({
                              ...editingLesson,
                              video_url: undefined,
                              video_type: undefined,
                              video_filename: undefined,
                            })
                          }
                          className="text-sm text-rose-700 hover:underline font-bold"
                        >
                          Gỡ bỏ video
                        </button>
                      )}
                    </div>

                    <div>
                      <span className="block text-sm font-semibold text-gray-600 mb-1">
                        Dán liên kết YouTube (khuyến nghị) hoặc URL video. Không tải tệp video lên hosting.
                      </span>
                      <input
                        type="url"
                        placeholder="https://www.youtube.com/watch?v=..."
                        value={editingLesson.video_url || ''}
                        onChange={(e) =>
                          setEditingLesson({
                            ...editingLesson,
                            video_url: e.target.value,
                            video_type: 'url',
                            video_filename: undefined,
                          })
                        }
                        className="w-full text-sm p-2.5 border border-gray-300 rounded-xl bg-white focus:ring-2 focus:ring-marine-500"
                      />
                    </div>

                    {editingLesson.video_url && (
                      <div className="text-sm text-ocean-800 font-semibold bg-ocean-50 p-2 rounded-lg flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-ocean-700" />
                        <span>
                          Nguồn hiện tại: {editingLesson.video_url}
                        </span>
                      </div>
                    )}
                  </div>

                  <LessonAudioInput value={editingLesson} onChange={(audio) => setEditingLesson({ ...editingLesson, ...audio })} />
                </FormSection>

                <FormSection step={4} title="Thực hành sau bài học">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Thực hành ngay sau bài học (next_step)</label>
                    <input
                      type="text"
                      value={editingLesson.next_step || ''}
                      onChange={(e) => setEditingLesson({ ...editingLesson, next_step: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-ocean-500"
                      placeholder="Gợi ý hành động thực tế..."
                    />
                  </div>
                </FormSection>

                {formError && (
                  <p role="alert" className="font-bold text-rose-800">
                    {formError}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={closeEditor}
                    className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-bold text-gray-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <BusyButton
                    busy={savingEdit}
                    className="min-h-[44px] px-6 py-2 bg-ocean-700 hover:bg-ocean-800 text-white rounded-xl text-sm font-bold shadow-sm cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    Lưu & Ghi nhận phiên bản mới (lesson_versions)
                  </BusyButton>
                </div>
              </form>
              </div>
              </div>
            </div>
          )}

          {/* Form Thêm bài học mới */}
                    {isCreateLessonOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-3 sm:p-8" role="dialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget) closeCreator(); }}>
              <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-3xl border-2 border-marine-600 p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="font-black text-xl text-gray-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-marine-700" />
                  Khởi tạo Bài học Mới
                </h4>
                <button
                  type="button"
                  onClick={closeCreator}
                  className="text-gray-600 hover:text-gray-600 text-sm font-bold min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateLesson} onChange={draft.touch} className="space-y-4">
                <FormSection step={1} title="Thông tin chung">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-bold text-gray-700 mb-1">Tiêu đề bài:</label>
                      <input
                        type="text"
                        aria-label="Tiêu đề bài mới"
                        value={newLessonTitle}
                        onChange={(e) => setNewLessonTitle(e.target.value)}
                        placeholder="Ví dụ: Cách cài đặt mã PIN bảo vệ SIM..."
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-bold focus:ring-2 focus:ring-marine-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Nhóm thẩm định (cơ quan duyệt):</label>
                      <select
                        aria-label="Nhóm thẩm định"
                        value={newLessonGroup}
                        onChange={(e) => setNewLessonGroup(Number(e.target.value))}
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-marine-500"
                      >
                        {GROUPS_META.map((g) => (
                          <option key={g.id} value={g.id}>
                            Nhóm {g.id}: {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <AreaSelect value={newLessonArea} onChange={setNewLessonArea} />
                  </div>
                </FormSection>

                <FormSection step={2} title="Hướng dẫn từng bước">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-bold text-gray-900 mb-1">Nội dung bài học theo từng bước</legend>
                    <VariantsForm variants={newLessonSteps} onChange={(next) => {
                      draft.touch();
                      setNewLessonSteps(next);
                    }} body="" initialLevel="full" />
                  </fieldset>
                </FormSection>

                <FormSection step={3} title="Video và âm thanh">
                  {/* Phần Quản lý Video bài học mới */}
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                    <label className="text-sm font-bold text-gray-800 flex items-center gap-1.5 uppercase tracking-wide">
                      <Video className="w-4 h-4 text-marine-600" />
                      Video Bài học (Upload tệp hoặc Nhập liên kết URL)
                    </label>

                    <div className="flex items-center gap-4 text-sm font-semibold">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="newVideoMode"
                          checked={newLessonVideoMode === 'url'}
                          onChange={() => setNewLessonVideoMode('url')}
                          className="text-marine-700"
                        />
                        <span>Đường dẫn URL (YouTube, Drive...)</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="newVideoMode"
                          checked={newLessonVideoMode === 'none'}
                          onChange={() => setNewLessonVideoMode('none')}
                          className="text-marine-700"
                        />
                        <span>Không dùng video</span>
                      </label>
                    </div>

                    {newLessonVideoMode === 'url' && (
                      <input
                        type="url"
                        placeholder="https://www.youtube.com/watch?v=..."
                        value={newLessonVideoUrl}
                        onChange={(e) => setNewLessonVideoUrl(e.target.value)}
                        className="w-full text-sm p-2.5 border border-gray-300 rounded-xl bg-white focus:ring-2 focus:ring-marine-500 font-mono"
                      />
                    )}

                  </div>

                  <LessonAudioInput value={newLessonAudio} onChange={setNewLessonAudio} />
                </FormSection>

                <FormSection step={4} title="Câu hỏi và thực hành">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Câu hỏi trắc nghiệm:</label>
                      <input
                        type="text"
                        aria-label="Câu hỏi trắc nghiệm"
                        value={newLessonQuestion}
                        onChange={(e) => setNewLessonQuestion(e.target.value)}
                        placeholder="Nội dung câu hỏi trắc nghiệm..."
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Các lựa chọn (ngăn cách bằng dấu phẩy):</label>
                      <input
                        type="text"
                        aria-label="Các lựa chọn, ngăn cách bằng dấu phẩy"
                        value={newLessonOptions}
                        onChange={(e) => setNewLessonOptions(e.target.value)}
                        className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Thực hành ngay sau bài học (next_step):</label>
                    <input
                      type="text"
                      aria-label="Thực hành ngay sau bài học"
                      value={newLessonNextStep}
                      onChange={(e) => setNewLessonNextStep(e.target.value)}
                      placeholder="Ví dụ: Bác hãy thử mở phần Cài đặt và kéo cỡ chữ to hơn..."
                      className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                    />
                  </div>
                </FormSection>

                {formError && (
                  <p role="alert" className="font-bold text-rose-800">
                    {formError}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={closeCreator}
                    className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <BusyButton
                    busy={savingNew}
                    className="min-h-[44px] px-6 py-2 bg-marine-700 hover:bg-marine-800 text-white rounded-xl text-sm font-bold shadow-sm cursor-pointer"
                  >
                    Lưu bài học mới
                  </BusyButton>
                </div>
              </form>
              </div>
              </div>
            </div>
          )}

          {/* Lịch sử phiên bản (Bảng lesson_versions) */}
          {showVersionHistory !== null && (
            <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="font-bold text-base text-gray-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-ocean-700" />
                  Lịch sử phiên bản bài học #{showVersionHistory} (Bảng <code>lesson_versions</code>)
                </h4>
                <button
                  type="button"
                  onClick={() => setShowVersionHistory(null)}
                  className="text-sm text-gray-500 hover:text-gray-800 font-bold"
                >
                  Đóng
                </button>
              </div>

              {lessonVersions.filter((v) => v.lesson === showVersionHistory).length === 0 ? (
                <p className="text-sm text-gray-500 italic py-2">
                  Bài học này chưa qua lần chỉnh sửa nào, đang giữ nguyên bản gốc ban đầu.
                </p>
              ) : (
                <div className="divide-y divide-gray-100 text-sm space-y-3">
                  {pagedVersions.items
                    .map((ver) => (
                      <div key={ver.id} className="pt-3 space-y-1.5">
                        <div className="flex items-center justify-between font-semibold text-gray-800 flex-wrap gap-2">
                          <span className="font-mono bg-marine-100 text-marine-900 px-2 py-0.5 rounded">
                            Bản lưu: {formatUtcPlus7(ver.saved_at)}
                          </span>
                          <span className="text-gray-500 font-mono">Người lưu: {ver.saved_by}</span>
                        </div>
                        <div className="font-bold text-gray-900">{ver.title}</div>
                        <p className="text-gray-600 line-clamp-3 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                          {ver.body}
                        </p>
                        <div className="flex items-center gap-3 text-gray-500 font-mono text-sm">
                          {ver.video_url && <span>Video: {ver.video_filename || ver.video_url}</span>}
                          {ver.audio_url && <span>Audio: {ver.audio_filename || ver.audio_url}</span>}
                          {ver.deleted_at && <span className="text-rose-700 font-bold">Xóa mềm lúc: {formatUtcPlus7(ver.deleted_at)}</span>}
                        </div>
                      </div>
                    ))}
                  <Pagination page={pagedVersions.page} pageCount={pagedVersions.pageCount} onPage={pagedVersions.setPage} label="lịch sử phiên bản" />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 4: BẢN TIN SƠN TRÀ & TỰ ĐỘNG CÀO DỮ LIỆU ================= */}
      {activeTab === 'news' && (
        <div className="space-y-6">
          <PortalSyncPanel onNewsChanged={onReloadNews} />
          {/* Header & bộ điều khiển đồng bộ RSS/Atom */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-ocean-100 text-ocean-800 text-sm font-black uppercase px-2.5 py-1 rounded font-mono flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" />
                    sontra.danang.gov.vn
                  </span>
                  <span className="bg-marine-100 text-marine-800 text-sm font-bold px-2.5 py-1 rounded font-mono">
                    Đồng bộ RSS / Atom
                  </span>
                </div>
                <h3 className="text-2xl font-black text-gray-900 mt-2">
                  Quản lý bản tin và đồng bộ nguồn RSS
                </h3>
                <p className="text-sm text-gray-600 mt-1 max-w-2xl leading-relaxed">
                  Đọc tin từ nguồn RSS/Atom đã được chủ dự án cấu hình (biến NEWS_FEED_URL trên máy chủ). Tính năng đang tắt cho đến khi có nguồn được cấp phép; hiện chỉ đăng tin thủ công.
                </p>
              </div>

              {/* Nút hành động */}
              <div className="flex flex-wrap items-center gap-2.5 max-w-full">
                <button
                  type="button"
                  onClick={() => handleTriggerSync()}
                  disabled={isSyncing}
                  className="min-h-[44px] px-5 py-2.5 bg-ocean-700 hover:bg-ocean-800 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-sm flex items-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Đang đồng bộ, vui lòng chờ…' : 'Đồng bộ từ nguồn RSS đã cấu hình'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsAddNewsOpen(true)}
                  className="min-h-[44px] px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-sm rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Thêm tin thủ công
                </button>
              </div>
            </div>

            {/* Cấu hình lịch tự động (Cron Schedule) */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 text-gray-700">
                <Clock className="w-4 h-4 text-marine-700 shrink-0" />
                <span>
                  <strong>Tiến trình Tự động (Cron / Scheduled Task):</strong> Tự động cào dữ liệu theo chu kỳ mà không cần quản trị viên bấm thủ công.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <label className="font-semibold text-gray-600">Chu kỳ chạy:</label>
                <select
                  aria-label="Chu kỳ tự đồng bộ tin"
                  value={scheduledInterval}
                  onChange={(e) => handleScheduleChange(Number(e.target.value))}
                  className="max-w-full min-h-[44px] p-1.5 px-3 bg-white border border-gray-300 rounded-lg text-sm font-bold text-gray-800 focus:ring-2 focus:ring-marine-500"
                >
                  <option value={0}>Thủ công (Tắt tự động)</option>
                  <option value={15}>Mỗi 15 phút</option>
                  <option value={60}>Mỗi 1 giờ</option>
                  <option value={360}>Mỗi 6 giờ</option>
                  <option value={1440}>Mỗi 24 giờ</option>
                </select>
                {scheduledInterval > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-ocean-500 animate-pulse" title="Cron đang kích hoạt" />
                )}
              </div>
            </div>

            {/* Thông báo kết quả đồng bộ chi tiết (Sync Result Banner) */}
            {syncStatusMsg && (
              <div
                role={syncStatusMsg.type === 'error' ? 'alert' : 'status'}
                className={`fade-up p-4 rounded-2xl border ${
                  syncStatusMsg.type === 'success'
                    ? 'bg-ocean-50 border-ocean-200 text-ocean-900'
                    : syncStatusMsg.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-marine-50 border-marine-200 text-marine-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      {syncStatusMsg.type === 'success' && <CheckCircle className="w-5 h-5 text-ocean-700 shrink-0" />}
                      {syncStatusMsg.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-700 shrink-0" />}
                      {syncStatusMsg.type === 'info' && <Clock className="w-5 h-5 text-marine-700 shrink-0" />}
                      <span>{syncStatusMsg.text}</span>
                    </div>

                    {syncStatusMsg.details && (
                      <div className="text-sm pt-1 flex flex-wrap items-center gap-4 text-ocean-800 font-mono">
                        <span>Mới thêm: <strong>+{syncStatusMsg.details.added}</strong></span>
                        <span>Cập nhật: <strong>{syncStatusMsg.details.updated}</strong></span>
                        <span>Bỏ qua/Không đổi: <strong>{syncStatusMsg.details.skipped}</strong></span>
                        <span>Nguồn: <strong>{syncStatusMsg.details.source}</strong></span>
                        <span>Thời gian: <strong>{formatUtcPlus7(syncStatusMsg.details.timestamp)}</strong></span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSyncStatusMsg(null)}
                    className="min-h-[44px] px-2 text-sm font-bold underline"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Thống kê nhanh & Thanh tìm kiếm / Bộ lọc */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <StatCard label="Tổng số bài viết" value={news.length} Icon={Newspaper} />
            <StatCard label="Đang hiển thị" value={news.filter((n) => n.hidden === 0).length} Icon={Eye} />
            <StatCard label="Từ Cổng Sơn Trà" value={news.filter((n) => n.source === 'sontra_gov').length} Icon={Globe} tone="secondary" />
            <StatCard label="Tạo thủ công" value={news.filter((n) => n.source === 'manual').length} Icon={Edit} tone="warning" />
          </div>

          {/* Thanh công cụ lọc */}
          <div className="bg-white rounded-3xl border border-gray-200 p-4 shadow-sm flex flex-col md:flex-row md:flex-wrap items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0 md:basis-full">
              <Search className="w-4 h-4 text-gray-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={newsFilterSearch}
                onChange={(e) => setNewsFilterSearch(e.target.value)}
                placeholder="Tìm bài viết theo tiêu đề hoặc tóm tắt..."
                aria-label="Tìm bài viết"
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500 focus:border-marine-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm">
              {/* Lọc nguồn */}
              <div className="flex flex-wrap items-center max-w-full bg-gray-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setNewsFilterSource('all')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterSource === 'all' ? 'bg-white shadow-xs text-gray-900' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Tất cả nguồn
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterSource('sontra_gov')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterSource === 'sontra_gov' ? 'bg-white shadow-xs text-ocean-800' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Cổng Sơn Trà
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterSource('manual')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterSource === 'manual' ? 'bg-white shadow-xs text-marine-800' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Thủ công
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterSource('feed')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterSource === 'feed' ? 'bg-white shadow-xs text-marine-800' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Nguồn RSS
                </button>
              </div>

              {/* Lọc trạng thái */}
              <div className="flex items-center bg-gray-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setNewsFilterStatus('all')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterStatus === 'all' ? 'bg-white shadow-xs text-gray-900' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Tất cả ({news.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterStatus('visible')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterStatus === 'visible' ? 'bg-white shadow-xs text-marine-800' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Đang hiện ({news.filter((n) => n.hidden === 0).length})
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterStatus('hidden')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    newsFilterStatus === 'hidden' ? 'bg-white shadow-xs text-rose-800' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Đã ẩn ({news.filter((n) => n.hidden === 1).length})
                </button>
              </div>
            </div>
          </div>

          {/* Modal Thêm bài viết thủ công */}
                    {isAddNewsOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-3 sm:p-8" role="dialog" aria-modal="true" onMouseDown={(e) => { if (e.target === e.currentTarget) setIsAddNewsOpen(false); }}>
              <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="font-bold text-base text-gray-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-marine-700" />
                  Thêm bài viết tin tức mới
                </h4>
                <button
                  type="button"
                  onClick={() => setIsAddNewsOpen(false)}
                  className="text-sm text-gray-500 hover:text-gray-800 font-bold"
                >
                  Đóng
                </button>
              </div>

              <form onSubmit={handleCreateNewsSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Tiêu đề bài viết:</label>
                  <input
                    type="text"
                    value={newNewsTitle}
                    onChange={(e) => setNewNewsTitle(e.target.value)}
                    placeholder="Nhập tiêu đề thông tin nổi bật..."
                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Tóm tắt ngắn gọn:</label>
                  <textarea
                    aria-label="Tóm tắt ngắn gọn"
                    value={newNewsSummary}
                    onChange={(e) => setNewNewsSummary(e.target.value)}
                    placeholder="Tóm tắt 2-3 câu ngắn gọn cho người dân dễ nắm bắt..."
                    rows={2}
                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                    required
                  />
                </div>

                <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Nội dung đầy đủ (hiển thị khi người dân bấm "Đọc bài viết"):</label>
                    <textarea
                      rows={6}
                      aria-label="Nội dung đầy đủ"
                      value={newNewsContent}
                      onChange={(e) => setNewNewsContent(e.target.value)}
                      placeholder="Viết nội dung bài. Xuống dòng để tách đoạn. Có thể để trống (khi đó dùng tóm tắt)."
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                    />
                  </div>

                  <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Đường dẫn bài viết gốc (URL):</label>
                  <input
                    type="url"
                    value={newNewsSourceUrl}
                    onChange={(e) => setNewNewsSourceUrl(e.target.value)}
                    placeholder="https://sontra.danang.gov.vn/..."
                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Đường dẫn hình ảnh minh họa (Image URL):</label>
                  <input
                    type="url"
                    value={newNewsImageUrl}
                    onChange={(e) => setNewNewsImageUrl(e.target.value)}
                    placeholder="https://... ảnh bài viết"
                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-marine-500"
                  />
                </div>

                {newNewsError && (
                  <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                    {newNewsError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setIsAddNewsOpen(false)}
                    className="min-h-[44px] px-4 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={newNewsSaving}
                    className="min-h-[44px] px-6 py-2 bg-marine-700 hover:bg-marine-800 disabled:opacity-60 text-white rounded-xl text-sm font-bold shadow-sm cursor-pointer"
                  >
                    {newNewsSaving ? 'Đang lưu...' : 'Lưu bài viết'}
                  </button>
                </div>
              </form>
              </div>
              </div>
            </div>
          )}

          {(newsFilterSearch.trim() || newsFilterStatus !== 'all' || newsFilterSource !== 'all') && (
            <p role="status" className="fade-up text-base font-bold text-gray-900">
              Tìm thấy {newsFiltered.length} bài viết
            </p>
          )}

          {/* Danh sách thẻ bài viết dạng Lưới Responsive */}
          {newsFiltered.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center text-gray-500 space-y-3">
              <Newspaper className="w-12 h-12 text-gray-500 mx-auto" />
              <p className="font-semibold">Không tìm thấy bài viết nào phù hợp với bộ lọc hiện tại.</p>
              <button
                type="button"
                onClick={() => {
                  setNewsFilterSearch('');
                  setNewsFilterStatus('all');
                  setNewsFilterSource('all');
                }}
                className="text-sm text-marine-700 font-bold underline"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {newsPageItems
                .map((item) => (
                  <div
                    key={item.id}
                    className={`fade-up bg-white rounded-3xl border p-5 shadow-sm transition flex flex-col justify-between space-y-4 hover:shadow-md ${
                      item.hidden === 1 ? 'border-gray-200 bg-gray-50/70 opacity-80' : 'border-gray-200'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Ảnh minh họa nếu có */}
                      {item.image_url ? (
                        <div className="h-44 w-full rounded-2xl overflow-hidden bg-gray-100 relative">
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // Fallback nếu ảnh không load được
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute top-2.5 left-2.5">
                            {item.source === 'sontra_gov' ? (
                              <span className="bg-ocean-800/90 backdrop-blur-xs text-white text-sm font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-xs">
                                <Globe className="w-3 h-3" />
                                sontra.danang.gov.vn
                              </span>
                            ) : (
                              <span className="bg-marine-800/90 backdrop-blur-xs text-white text-sm font-bold px-2.5 py-1 rounded-lg shadow-xs">
                                Biên tập thủ công
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          {item.source === 'sontra_gov' ? (
                            <span className="bg-ocean-100 text-ocean-800 text-sm font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              sontra.danang.gov.vn
                            </span>
                          ) : (
                            <span className="bg-marine-100 text-marine-800 text-sm font-bold px-2.5 py-1 rounded-lg">
                              Biên tập thủ công
                            </span>
                          )}

                          {item.hidden === 1 && (
                            <span className="text-sm bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded">
                              Đã ẩn
                            </span>
                          )}
                        </div>
                      )}

                      {/* Tiêu đề & Tóm tắt */}
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm sm:text-base leading-snug line-clamp-2">
                          {item.title}
                        </h4>
                        <p className="text-sm text-gray-600 mt-2 line-clamp-3 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="space-y-3 pt-3 border-t border-gray-100">
                      <div className="text-sm text-gray-500 font-mono space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span>Xuất bản: {formatUtcPlus7(item.published_at)}</span>
                          {item.hidden === 1 && !item.image_url && null}
                        </div>
                        {item.crawled_at && (
                          <div className="text-gray-600">Đồng bộ lúc: {formatUtcPlus7(item.crawled_at)}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {item.source_url ? (
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3.5 py-2 text-sm font-bold text-ocean-700 hover:text-ocean-800 hover:bg-ocean-50 rounded-xl flex items-center gap-1 transition"
                          >
                            Bài viết gốc
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <div />
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingNews(item)}
                          aria-label={`Sửa tin và ảnh: ${item.title}`}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-bold shrink-0 border border-marine-300 text-marine-800 hover:bg-marine-50 flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Edit className="w-4 h-4" />
                          Sửa / đổi ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleNewsVisibility(item.id)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold shrink-0 transition cursor-pointer ${
                            item.hidden === 1
                              ? 'bg-ocean-600 hover:bg-ocean-700 text-white shadow-xs'
                              : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                          }`}
                        >
                          {item.hidden === 1 ? 'Hiện lại' : 'Ẩn tin'}
                        </button>
                        </div>
                      </div>
                      {item.images_edited && (
                        <p className="text-sm text-marine-800">Ảnh do Quản trị chọn, lấy tin tự động không thay.</p>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
          <Pager page={newsCurrentPage} pageCount={newsPageCount} total={newsFiltered.length} onChange={setNewsPage} />
          {editingNews && <NewsEditModal item={editingNews} onClose={() => setEditingNews(null)} onSave={onUpdateNews} />}
        </div>
      )}
      </AdminShell>
    </div>
  );
};

/** Điều hướng trang đơn giản: ẩn khi chỉ có một trang. */
function Pager({ page, pageCount, total, onChange }: { page: number; pageCount: number; total: number; onChange: (p: number) => void }) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 pt-4" aria-label="Phân trang">
      <span className="text-sm text-gray-600">Hiển thị {from}–{to} / {total} mục</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-gray-300 text-sm font-bold disabled:opacity-40"
        >
          ← Trước
        </button>
        <span className="text-sm font-semibold text-gray-800">Trang {page} / {pageCount}</span>
        <button
          type="button"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-gray-300 text-sm font-bold disabled:opacity-40"
        >
          Sau →
        </button>
      </div>
    </nav>
  );
}
