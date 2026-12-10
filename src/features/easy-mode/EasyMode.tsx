/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B5 — Chế độ dễ dùng (/de): chữ lớn, cả bài trên một trang cuộn với các bước đánh số có hình, câu hỏi thực hành,
 * nút "Đã hiểu, hoàn thành bài học" ở cuối, khung "Nhờ giúp" (số để tự bấm, nút Nhờ gọi lại) luôn ở cuối màn hình.
 * Âm thanh chỉ phát từ tệp ghi âm / tải lên. Dùng chung cách lưu tiến độ với trang học thường.
 */

import React, { useEffect, useState } from 'react';
import { AnswerResult, Lesson, LearnerProgress } from '../../types';
import { LessonContent } from '../learn/LessonSteps';
import { navigate, PATHS } from '../../shared/navigation';
import { useSupportInfo } from '../../shared/support';
import { describePhone } from '../../shared/phone/phoneFormat';
import { CopyButton, PhoneInline } from '../../shared/phone/PhoneNumber';
import { EasyLessonList } from './EasyLessonList';
import { openAssistant } from '../chat/chatModel';
import { ArrowLeft, Check, CheckCircle2, MessageCircleQuestion, PhoneIncoming, XCircle } from 'lucide-react';
import { inLearningOrder } from '../learn/lessonCatalog';

interface EasyModeProps {
  path: string;
  lessons: Lesson[];
  progress: LearnerProgress[];
  learnerId: string;
  onMarkProgress: (lessonNo: number, change: { read?: number; done?: number }) => void;
  onSubmitAnswer: (lessonNo: number, choice: number) => Promise<AnswerResult | null>;
}

const LESSON_PATH = /^\/de\/bai\/(\d+)$/;

export const EasyMode: React.FC<EasyModeProps> = ({ path, lessons, progress, learnerId, onMarkProgress, onSubmitAnswer }) => {
  const match = LESSON_PATH.exec(path);
  const lesson = match ? lessons.find((l) => l.lesson === Number(match[1]) && l.hidden !== 1 && !l.deleted_at) : undefined;
  const { phone: helpPhone } = useSupportInfo();

  return (
    <div className={`mx-auto pb-44 text-lg ${lesson ? 'max-w-3xl' : 'max-w-5xl'}`}>
      {lesson ? (
        <EasyLesson
          key={lesson.lesson}
          lesson={lesson}
          done={progress.some((p) => p.learner === learnerId && p.lesson === lesson.lesson && p.done === 1)}
          onMarkProgress={onMarkProgress}
          onSubmitAnswer={onSubmitAnswer}
          nextLesson={nextAfter(lessons, lesson.lesson)}
        />
      ) : (
        <EasyLessonList lessons={lessons} progress={progress} learnerId={learnerId} />
      )}
      <HelpBar phone={helpPhone} />
    </div>
  );
};

/** Bài đứng sau theo thứ tự học, chỉ trong số bài đang hiện. */
function nextAfter(lessons: Lesson[], lessonNo: number): Lesson | undefined {
  const ordered = inLearningOrder(lessons.filter((l) => l.hidden !== 1 && !l.deleted_at));
  return ordered[ordered.findIndex((l) => l.lesson === lessonNo) + 1];
}

/** Thanh cố định cuối màn hình: số để tự bấm trên điện thoại, hoặc nhờ tình nguyện viên gọi lại. */
const HelpBar: React.FC<{ phone: string }> = ({ phone }) => {
  const { copyValue } = describePhone(phone);
  return (
    <aside aria-label="Nhờ người giúp" className="fixed bottom-0 inset-x-0 z-30 bg-white border-t-4 border-rose-700 p-2 sm:p-3">
      <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2">
        <p className="w-full text-center text-base sm:text-lg text-gray-900">
          <strong className="font-black text-rose-800">Nhờ giúp:</strong> bấm <PhoneInline phone={phone} compact />
        </p>
        <CopyButton value={copyValue} className="flex-1 sm:flex-none" />
        <button
          type="button"
          onClick={() => navigate(PATHS.callback)}
          className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400"
        >
          <PhoneIncoming className="w-4 h-4" aria-hidden="true" /> Nhờ gọi lại
        </button>
        <button
          type="button"
          onClick={openAssistant}
          className="w-full sm:w-auto min-h-[48px] px-4 rounded-xl bg-ocean-800 hover:bg-ocean-900 text-white text-sm font-bold inline-flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-amber-400"
        >
          <MessageCircleQuestion className="w-5 h-5" aria-hidden="true" /> Hỏi trợ lý Sơn Trà Số
        </button>
      </div>
    </aside>
  );
};

const BigButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'secondary' }> = ({
  tone = 'primary',
  className = '',
  ...props
}) => (
  <button
    type="button"
    {...props}
    className={`w-full min-h-[72px] rounded-2xl px-5 text-xl font-black flex items-center justify-center gap-3 focus:outline-none focus:ring-4 focus:ring-amber-400 ${
      tone === 'primary' ? 'bg-ocean-800 hover:bg-ocean-900 text-white' : 'bg-white border-4 border-ocean-800 text-ocean-900 hover:bg-ocean-50'
    } ${className}`}
  />
);

const EasyLesson: React.FC<{
  lesson: Lesson;
  done: boolean;
  onMarkProgress: EasyModeProps['onMarkProgress'];
  onSubmitAnswer: EasyModeProps['onSubmitAnswer'];
  nextLesson?: Lesson;
}> = ({ lesson, done, onMarkProgress, onSubmitAnswer, nextLesson }) => {
  const [answer, setAnswer] = useState<AnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const hasQuiz = lesson.quiz.options.length > 1;

  useEffect(() => {
    window.scrollTo(0, 0);
    onMarkProgress(lesson.lesson, { read: 1 });
    // Chỉ ghi nhận "đã đọc" một lần khi mở bài.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.lesson]);

  const choose = async (choice: number) => {
    setBusy(true);
    const result = await onSubmitAnswer(lesson.lesson, choice).catch(() => null);
    setBusy(false);
    setFailed(!result);
    if (result) setAnswer(result);
  };

  return (
    <article className="space-y-6">
      <button
        type="button"
        onClick={() => navigate(PATHS.easy)}
        className="min-h-[56px] px-4 rounded-2xl border-4 border-gray-800 text-gray-900 font-bold flex items-center gap-2 bg-white"
      >
        <ArrowLeft className="w-6 h-6" aria-hidden="true" /> Danh sách bài
      </button>

      <h2 className="text-2xl sm:text-3xl font-black text-gray-900">{lesson.title}</h2>

      <LessonContent lesson={lesson} fixedLevel="easy" large />

      {hasQuiz && (
        <section aria-labelledby="easy-quiz" className="bg-white rounded-3xl border-4 border-gray-300 p-5 space-y-4">
          <h3 id="easy-quiz" className="text-2xl font-black text-gray-900">
            Câu hỏi thực hành
          </h3>
          <p className="text-2xl font-bold text-gray-900">{lesson.quiz.question}</p>
          {!answer &&
            lesson.quiz.options.map((option, i) => (
              <BigButton key={i} tone="secondary" disabled={busy} onClick={() => choose(i)} className="!justify-start text-left py-3">
                <span className="w-10 h-10 rounded-full bg-ocean-800 text-white flex items-center justify-center shrink-0">{i + 1}</span>
                {option}
              </BigButton>
            ))}
          {failed && !answer && (
            <p role="alert" className="text-xl font-bold text-rose-800">Chưa gửi được câu trả lời. Bác kiểm tra mạng rồi chọn lại.</p>
          )}
          {answer && (
            <div role="status" className={`p-4 rounded-2xl border-4 ${answer.correct ? 'border-ocean-800 bg-ocean-50' : 'border-rose-700 bg-rose-50'}`}>
              <p className="text-2xl font-black flex items-center gap-2 text-gray-900">
                {answer.correct ? <CheckCircle2 className="w-8 h-8 shrink-0 text-ocean-800" /> : <XCircle className="w-8 h-8 shrink-0 text-rose-700" />}
                {answer.correct ? 'Đúng rồi!' : `Đáp án đúng: ${lesson.quiz.options[answer.correctChoice]}`}
              </p>
              {answer.explanation && <p className="text-xl text-gray-900 mt-2">{answer.explanation}</p>}
              {!answer.correct && (
                <button type="button" onClick={() => setAnswer(null)} className="mt-2 min-h-[44px] text-lg font-bold underline text-ocean-900">
                  Chọn lại
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {done ? (
        <div className="space-y-4">
          <p role="status" className="text-2xl font-black text-ocean-900 flex items-center gap-3">
            <CheckCircle2 className="pop w-10 h-10 shrink-0" aria-hidden="true" /> Bác đã học xong bài này. Giỏi lắm!
          </p>
          {nextLesson && (
            <BigButton onClick={() => navigate(`${PATHS.easy}/bai/${nextLesson.lesson}`)} className="py-3">
              Học bài kế tiếp: {nextLesson.title}
            </BigButton>
          )}
          <BigButton tone={nextLesson ? 'secondary' : 'primary'} onClick={() => navigate(PATHS.easy)}>
            <Check className="w-7 h-7" aria-hidden="true" /> Học bài khác
          </BigButton>
        </div>
      ) : (
        <BigButton onClick={() => onMarkProgress(lesson.lesson, { read: 1, done: 1 })}>
          <Check className="w-7 h-7 shrink-0" aria-hidden="true" /> Đã hiểu, hoàn thành bài học
        </BigButton>
      )}
    </article>
  );
};
