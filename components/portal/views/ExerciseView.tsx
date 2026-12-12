"use client";

import React, { useState } from "react";
import { ArrowRight, BookOpen, Check, CircleHelp, Eye, EyeOff } from "lucide-react";
import type { LessonText, QuizItem, TypingItem } from "@/lib/portal";
import { studentActions, useStudent } from "@/lib/studentStore";

interface ExerciseViewProps {
  lessonNo: number;
  quiz: QuizItem[];
  typing: TypingItem[];
  lessonTexts: LessonText[];
  onComplete: () => void;
}

export function ExerciseView({
  lessonNo,
  quiz,
  typing,
  lessonTexts,
  onComplete,
}: ExerciseViewProps) {
  const student = useStudent();
  const submitted = student.submissions[`${lessonNo}:typing`];
  const [phase, setPhase] = useState<"quiz" | "typing" | "done">(
    quiz.length > 0 ? "quiz" : typing.length > 0 ? "typing" : "done"
  );

  // Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [checked, setChecked] = useState<{ isCorrect: boolean; correctAnswer: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  // Typing state
  const [tIdx, setTIdx] = useState(0);
  const [texts, setTexts] = useState<Record<string, string>>(
    () => student.typing[lessonNo] || {}
  );
  const [showRef, setShowRef] = useState(false);
  const [refMode, setRefMode] = useState<"hanzi" | "pinyin">("hanzi");

  const currentQ = quiz[qIdx];
  const currentT = typing[tIdx];

  function handleCheckQuiz() {
    if (!chosen || !currentQ) return;
    const isCorrect = chosen === currentQ.correctAnswer;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const nextAnswers = { ...quizAnswers, [currentQ.id]: chosen };
    setCorrectCount(nextCorrect);
    setQuizAnswers(nextAnswers);
    setChecked({ isCorrect, correctAnswer: currentQ.correctAnswer });
  }

  function handleNextQuiz() {
    setChosen(null);
    setChecked(null);
    if (qIdx === quiz.length - 1) {
      studentActions.saveQuiz(lessonNo, {
        correct: correctCount,
        total: quiz.length,
        answers: quizAnswers,
      });
      setPhase(typing.length > 0 ? "typing" : "done");
    } else {
      setQIdx(qIdx + 1);
    }
  }

  const filledCount = typing.filter(
    (t) => (texts[t.id] || "").trim().length > 0
  ).length;
  const allFilled = typing.length > 0 && filledCount === typing.length;

  function handleSubmitTyping() {
    studentActions.saveTyping(lessonNo, texts);
    studentActions.submit(lessonNo, "typing", `Đã gõ ${typing.length}/${typing.length} bài khóa`);
    studentActions.complete(lessonNo, "exercise");
    setPhase("done");
  }

  if (phase === "done" || (submitted && phase === "typing")) {
    const qRes = student.quiz[lessonNo];
    return (
      <div className="focused-layout">
        <div className="result-card">
          <span className="result-icon">
            <Check size={30} />
          </span>
          <h2>Đã hoàn thành bài tập</h2>
          {qRes && (
            <p className="exercise-quiz-summary">
              Trắc nghiệm: Đúng {qRes.correct}/{qRes.total} câu
            </p>
          )}
          <p>
            Trắc nghiệm đã có điểm ngay. Bài gõ lại bài khóa đã nộp và đang chờ chấm
            (Đã nộp · Chờ chấm).
          </p>
          <div className="submission-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                setQIdx(0);
                setCorrectCount(0);
                setQuizAnswers({});
                setChosen(null);
                setChecked(null);
                studentActions.clearSubmission(lessonNo, "typing");
                setPhase(quiz.length > 0 ? "quiz" : "typing");
              }}
            >
              Làm lại bài tập
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={onComplete}
            >
              Về tổng quan bài học <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="focused-layout">
      {phase === "quiz" && currentQ && (
        <>
          <div className="study-counter">
            <span>
              CÂU HỎI {qIdx + 1} / {quiz.length}
            </span>
            <span>
              Đúng {correctCount}/{qIdx + (checked ? 1 : 0)}
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${((qIdx + 1) / quiz.length) * 100}%` }} />
          </div>

          <div className="learning-card question-card">
            <div>
              <span className="small-tag">CHỌN MỘT ĐÁP ÁN</span>
              {currentQ.source === "workbook" && (
                <span className="workbook-source-badge">Sách bài tập</span>
              )}
            </div>
            <h2 style={{ whiteSpace: "pre-line" }}>{currentQ.question}</h2>

            <div className="answer-grid">
              {currentQ.options.map((opt) => {
                const cls = [
                  "answer-option",
                  chosen === opt ? "chosen" : "",
                  checked && opt === checked.correctAnswer ? "right" : "",
                  checked && chosen === opt && opt !== checked.correctAnswer
                    ? "wrong"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={!!checked}
                    className={cls}
                    onClick={() => setChosen(opt)}
                  >
                    <span>{opt}</span>
                    {chosen === opt && <Check size={17} />}
                  </button>
                );
              })}
            </div>
          </div>

          {checked && (
            <div
              className={`answer-feedback ${
                checked.isCorrect ? "positive" : "retry"
              }`}
            >
              <strong>
                {checked.isCorrect
                  ? "Chính xác!"
                  : "Chưa đúng, cùng ghi nhớ nhé."}
              </strong>
              {!checked.isCorrect && (
                <span>Đáp án đúng: {checked.correctAnswer}</span>
              )}
            </div>
          )}

          <div className="question-actions">
            <span>
              <CircleHelp size={17} /> Chọn một đáp án để tiếp tục
            </span>
            {checked ? (
              <button
                type="button"
                className="button button-primary"
                onClick={handleNextQuiz}
              >
                {qIdx === quiz.length - 1
                  ? typing.length > 0
                    ? "Tiếp tục: gõ bài khóa"
                    : "Hoàn thành"
                  : "Câu tiếp theo"}{" "}
                <ArrowRight size={17} />
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                disabled={!chosen}
                onClick={handleCheckQuiz}
              >
                Kiểm tra <ArrowRight size={17} />
              </button>
            )}
          </div>
        </>
      )}

      {phase === "typing" && currentT && (
        <div className="typing-practice">
          <div className="study-counter">
            <span>GÕ LẠI BÀI KHÓA</span>
            <span>
              {filledCount}/{typing.length} bài đã nhập
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${(filledCount / typing.length) * 100}%` }} />
          </div>

          <div className="learning-card typing-card">
            <div className="typing-heading">
              <span className="typing-icon">
                <BookOpen size={20} />
              </span>
              <div>
                <span className="small-tag">LUYỆN NHỚ BÀI KHÓA</span>
                <h2>Gõ lại nội dung bạn nhớ</h2>
                <p>Có thể mở bài khóa gốc để xem gợi ý khi quên.</p>
              </div>
            </div>

            <div className="segmented typing-tabs" role="group" aria-label="Chọn bài khóa">
              {typing.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  className={tIdx === i ? "selected" : ""}
                  onClick={() => {
                    setTIdx(i);
                    setShowRef(false);
                  }}
                >
                  Bài khóa {String(i + 1).padStart(2, "0")}
                  {(texts[t.id] || "").trim() && <Check size={14} />}
                </button>
              ))}
            </div>

            {(() => {
              const refText =
                lessonTexts.find((lt) => lt.id === currentT.lessonTextId) ||
                lessonTexts[tIdx];
              if (!refText) return null;
              const sents =
                refText.sentences.length > 0
                  ? refText.sentences
                  : [
                      {
                        id: refText.id,
                        hanzi: refText.hanzi,
                        pinyin: refText.pinyin,
                      },
                    ];
              return (
                <div className="typing-hint">
                  <button
                    type="button"
                    className="typing-hint-toggle"
                    aria-expanded={showRef}
                    onClick={() => setShowRef((v) => !v)}
                  >
                    {showRef ? <EyeOff size={17} /> : <Eye size={17} />}
                    {showRef
                      ? "Ẩn bài khóa gốc"
                      : "Hiển thị bài khóa nếu quên"}
                  </button>

                  {showRef && (
                    <div className="typing-reference">
                      <div className="typing-reference-top">
                        <span className="small-tag">BÀI KHÓA GỐC · GỢI Ý</span>
                        <div className="typing-reference-mode" role="group">
                          <button
                            type="button"
                            className={refMode === "hanzi" ? "active" : ""}
                            onClick={() => setRefMode("hanzi")}
                          >
                            Chỉ tiếng Trung
                          </button>
                          <button
                            type="button"
                            className={refMode === "pinyin" ? "active" : ""}
                            onClick={() => setRefMode("pinyin")}
                          >
                            Thêm Pinyin
                          </button>
                        </div>
                      </div>
                      {sents.map((s) => (
                        <div key={s.id} className="typing-reference-sentence">
                          <p className="hanzi-text">{s.hanzi}</p>
                          {refMode === "pinyin" && s.pinyin && (
                            <p className="pinyin-text">{s.pinyin}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <label className="typing-label" htmlFor="lesson-answer">
              Bài khóa {String(tIdx + 1).padStart(2, "0")}
            </label>
            <textarea
              id="lesson-answer"
              lang="zh-CN"
              className="typing-input"
              value={texts[currentT.id] || ""}
              onChange={(e) => {
                const next = { ...texts, [currentT.id]: e.target.value };
                setTexts(next);
                studentActions.saveTyping(lessonNo, next);
              }}
              placeholder="Gõ lại bài khóa bằng tiếng Trung..."
              rows={6}
            />
          </div>

          <div className="study-actions">
            <button
              type="button"
              className="button button-outline"
              disabled={tIdx === 0}
              onClick={() => {
                setTIdx(tIdx - 1);
                setShowRef(false);
              }}
            >
              Bài trước
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={tIdx === typing.length - 1}
              onClick={() => {
                setTIdx(tIdx + 1);
                setShowRef(false);
              }}
            >
              Bài tiếp theo <ArrowRight size={17} />
            </button>
          </div>

          <div className="typing-submit">
            <p>
              Đã nhập {filledCount}/{typing.length} bài khóa. Bấm nộp bài để lưu và
              chờ chấm.
            </p>
            <button
              type="button"
              className="button button-primary"
              disabled={!allFilled}
              onClick={handleSubmitTyping}
            >
              Nộp bài <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
