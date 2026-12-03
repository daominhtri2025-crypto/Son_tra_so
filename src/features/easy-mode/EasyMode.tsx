/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * B5 — Chế độ dễ dùng (/de): mỗi màn hình một bước, chữ lớn, hai nút lớn "Nghe lại" và "Xong bước này",
 * tự đọc to từng bước, khung "Nhờ giúp" (số để tự bấm, nút Nhờ gọi lại) luôn ở cuối màn hình. Dùng chung cách lưu tiến độ với trang học
 * thường (khách lưu trên máy, học viên lưu trên máy chủ).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AnswerResult, Lesson, LearnerProgress, LessonStep } from '../../types';
import { guessPlatform, Platform, StepView } from '../learn/LessonSteps';
import { Persona } from '../../shared/persona';
import { navigate, PATHS } from '../../shared/navigation';
import { canSpeak, hasVietnameseVoice, speak, stopSpeaking } from '../../shared/a11y/speech';
import { useSupportInfo } from '../../shared/support';
import { describePhone } from '../../shared/phone/phoneFormat';
import { CopyButton, PhoneInline } from '../../shared/phone/PhoneNumber';
import { EasyLessonList } from './EasyLessonList';
import { ArrowLeft, Check, CheckCircle2, PhoneIncoming, Volume2, XCircle } from 'lucide-react';

interface EasyModeProps {
  path: string;
  lessons: Lesson[];
  progress: LearnerProgress[];
  learnerId: string;
  persona: Persona | null;
  onMarkProgress: (lessonNo: number, change: { read?: number; done?: number }) => void;
  onSubmitAnswer: (lessonNo: number, choice: number) => Promise<AnswerResult | null>;
}

const LESSON_PATH = /^\/de\/bai\/(\d+)$/;

export const EasyMode: React.FC<EasyModeProps> = ({ path, lessons, progress, learnerId, persona, onMarkProgress, onSubmitAnswer }) => {
  const match = LESSON_PATH.exec(path);
  const lesson = match ? lessons.find((l) => l.lesson === Number(match[1]) && l.hidden !== 1 && !l.deleted_at) : undefined;
  const { phone: helpPhone } = useSupportInfo();

  useEffect(() => stopSpeaking, []);

  return (
    <div className={`mx-auto pb-44 text-lg ${lesson ? 'max-w-3xl' : 'max-w-5xl'}`}>
      {lesson ? (
        <EasyLesson key={lesson.lesson} lesson={lesson} onMarkProgress={onMarkProgress} onSubmitAnswer={onSubmitAnswer} />
      ) : (
        <EasyLessonList lessons={lessons} progress={progress} learnerId={learnerId} persona={persona} />
      )}
      <HelpBar phone={helpPhone} />
    </div>
  );
};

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

type Stage = { kind: 'step'; index: number } | { kind: 'quiz' } | { kind: 'finished' };

const EasyLesson: React.FC<{
  lesson: Lesson;
  onMarkProgress: EasyModeProps['onMarkProgress'];
  onSubmitAnswer: EasyModeProps['onSubmitAnswer'];
}> = ({ lesson, onMarkProgress, onSubmitAnswer }) => {
  // Bài đã biên tập "bản dễ" thì dùng các bước có ảnh; bài cũ thì tách đoạn văn thành từng bước.
  const steps = useMemo<LessonStep[]>(
    () =>
      lesson.variants?.easy?.steps.length
        ? lesson.variants.easy.steps
        : lesson.body
            .split(/\n\s*\n/)
            .map((text) => ({ text: text.trim() }))
            .filter((step) => step.text),
    [lesson]
  );
  const [platform] = useState<Platform>(guessPlatform);
  const [stage, setStage] = useState<Stage>({ kind: 'step', index: 0 });
  const [answer, setAnswer] = useState<AnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const hasQuiz = lesson.quiz.options.length > 1;
  const voiceMissing = canSpeak() && !hasVietnameseVoice();

  const currentText =
    stage.kind === 'step'
      ? [steps[stage.index]?.text ?? '', platform === 'ios' ? steps[stage.index]?.ios_note : null].filter(Boolean).join('. Trên iPhone: ')
      : stage.kind === 'quiz' ? lesson.quiz.question : 'Bác đã học xong bài này. Giỏi lắm!';

  useEffect(() => {
    onMarkProgress(lesson.lesson, { read: 1 });
    // Chỉ ghi nhận "đã đọc" một lần khi mở bài.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.lesson]);

  // Tự đọc to mỗi khi sang bước mới (lần bấm nút trước đó là thao tác của người dùng nên trình duyệt cho phép).
  useEffect(() => {
    speak(currentText);
  }, [currentText]);

  const next = () => {
    if (stage.kind === 'step' && stage.index < steps.length - 1) setStage({ kind: 'step', index: stage.index + 1 });
    else if (stage.kind === 'step' && hasQuiz) setStage({ kind: 'quiz' });
    else finish();
  };

  const finish = () => {
    onMarkProgress(lesson.lesson, { read: 1, done: 1 });
    setStage({ kind: 'finished' });
  };

  const choose = async (choice: number) => {
    setBusy(true);
    const result = await onSubmitAnswer(lesson.lesson, choice);
    setBusy(false);
    if (!result) return;
    setAnswer(result);
    speak(result.correct ? 'Đúng rồi!' : `Chưa đúng. Đáp án đúng là: ${lesson.quiz.options[result.correctChoice]}. ${result.explanation}`);
  };

  const totalSteps = steps.length + (hasQuiz ? 1 : 0);
  const stepNo = stage.kind === 'step' ? stage.index + 1 : totalSteps;

  return (
    <article className="space-y-6" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(PATHS.easy)}
          className="min-h-[56px] px-4 rounded-2xl border-4 border-gray-800 text-gray-900 font-bold flex items-center gap-2 bg-white"
        >
          <ArrowLeft className="w-6 h-6" aria-hidden="true" /> Danh sách bài
        </button>
        {stage.kind !== 'finished' && (
          <span className="text-xl font-black text-gray-900">
            Bước {stepNo}/{totalSteps}
          </span>
        )}
      </div>

      <h2 className="text-2xl sm:text-3xl font-black text-gray-900">{lesson.title}</h2>

      <div className="bg-white rounded-3xl border-4 border-gray-300 p-6 min-h-[200px]">
        {stage.kind === 'step' && steps[stage.index] && <StepView step={steps[stage.index]} index={stage.index} platform={platform} large />}

        {stage.kind === 'quiz' && (
          <div className="space-y-4">
            <p className="text-2xl font-bold text-gray-900">{lesson.quiz.question}</p>
            {!answer &&
              lesson.quiz.options.map((option, i) => (
                <BigButton key={i} tone="secondary" disabled={busy} onClick={() => choose(i)} className="justify-start text-left">
                  <span className="w-10 h-10 rounded-full bg-ocean-800 text-white flex items-center justify-center shrink-0">{i + 1}</span>
                  {option}
                </BigButton>
              ))}
            {answer && (
              <div className={`p-4 rounded-2xl border-4 ${answer.correct ? 'border-ocean-800 bg-ocean-50' : 'border-rose-700 bg-rose-50'}`}>
                <p className="text-2xl font-black flex items-center gap-2 text-gray-900">
                  {answer.correct ? <CheckCircle2 className="w-8 h-8 text-ocean-800" /> : <XCircle className="w-8 h-8 text-rose-700" />}
                  {answer.correct ? 'Đúng rồi!' : `Đáp án đúng: ${lesson.quiz.options[answer.correctChoice]}`}
                </p>
                {answer.explanation && <p className="text-xl text-gray-900 mt-2">{answer.explanation}</p>}
              </div>
            )}
          </div>
        )}

        {stage.kind === 'finished' && (
          <p className="text-2xl font-black text-ocean-900 flex items-center gap-3">
            <CheckCircle2 className="w-10 h-10" aria-hidden="true" /> {currentText}
          </p>
        )}
      </div>

      {voiceMissing && (
        <p className="text-base text-gray-800">
          Máy này chưa có giọng đọc tiếng Việt.{lesson.audio_url ? ' Bác bấm nút phát âm thanh bên dưới để nghe bài.' : ''}
        </p>
      )}
      {lesson.audio_url && stage.kind === 'step' && stage.index === 0 && (
        <audio controls src={lesson.audio_url} className="w-full" aria-label="Âm thanh bài giảng" />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BigButton tone="secondary" onClick={() => speak(currentText)} disabled={!canSpeak()}>
          <Volume2 className="w-7 h-7" aria-hidden="true" /> Nghe lại
        </BigButton>
        {stage.kind === 'finished' ? (
          <BigButton onClick={() => navigate(PATHS.easy)}>
            <Check className="w-7 h-7" aria-hidden="true" /> Học bài khác
          </BigButton>
        ) : stage.kind === 'quiz' ? (
          <BigButton onClick={finish} disabled={!answer}>
            <Check className="w-7 h-7" aria-hidden="true" /> Xong bài này
          </BigButton>
        ) : (
          <BigButton onClick={next}>
            <Check className="w-7 h-7" aria-hidden="true" /> Xong bước này
          </BigButton>
        )}
      </div>

      {stage.kind === 'step' && stage.index > 0 && (
        <button
          type="button"
          onClick={() => setStage({ kind: 'step', index: stage.index - 1 })}
          className="text-lg font-bold text-ocean-900 underline min-h-[44px]"
        >
          Quay lại bước trước
        </button>
      )}
    </article>
  );
};
