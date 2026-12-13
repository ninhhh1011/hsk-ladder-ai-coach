"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AudioLines,
  BookOpen,
  BookText,
  Cat,
  Check,
  ChevronRight,
  CirclePlay,
  Clock,
  FileText,
  Layers,
  ListChecks,
  LucideIcon,
  MessageSquare,
} from "lucide-react";
import {
  BookKind,
  Lesson,
  lessonModules,
  ModuleId,
} from "@/lib/portal";
import { studentActions, useStudent } from "@/lib/studentStore";
import { BookViewerModal } from "@/components/portal/BookViewerModal";
import { VideoView } from "@/components/portal/views/VideoView";
import { ReadingView } from "@/components/portal/views/ReadingView";
import { VocabularyView } from "@/components/portal/views/VocabularyView";
import { GrammarView } from "@/components/portal/views/GrammarView";
import { ExerciseView } from "@/components/portal/views/ExerciseView";
import { ListeningView } from "@/components/portal/views/ListeningView";
import { DialogueView } from "@/components/portal/views/DialogueView";
import TigerCoach from "@/components/tiger/TigerCoach";

interface LessonExperienceProps {
  lesson: Lesson;
  initialView?: string;
}

const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  video: CirclePlay,
  reading: BookOpen,
  vocabulary: Layers,
  grammar: FileText,
  exercise: ListChecks,
  listening: AudioLines,
  dialogue: MessageSquare,
  tiger: Cat,
};

export function LessonExperience({ lesson, initialView }: LessonExperienceProps) {
  const student = useStudent();
  const modules = lessonModules(lesson);
  const doneList = student.done[String(lesson.no)] || [];

  const [view, setView] = useState<ModuleId | "overview">(() =>
    initialView && modules.some((m) => m.id === initialView)
      ? (initialView as ModuleId)
      : "overview"
  );
  const [bookModal, setBookModal] = useState<BookKind | null>(null);

  useEffect(() => {
    studentActions.visit(lesson.no);
  }, [lesson.no]);

  function finishModule(mod: ModuleId) {
    studentActions.complete(lesson.no, mod);
    setView("overview");
  }

  const pct = Math.round((doneList.length / modules.length) * 100);
  const activeMeta = modules.find((m) => m.id === view);

  if (view === "overview") {
    return (
      <>
        <Link href="/student" className="back-link">
          <ArrowLeft size={17} /> Lớp của tôi
        </Link>

        <div className="lesson-head">
          <span className="eyebrow">HSK 1 / {lesson.title}</span>
          <h1>{lesson.title}</h1>

          <div className="lesson-progress-line">
            <div>
              <span>Tiến độ của bạn</span>
              <strong>
                {doneList.length}/{modules.length} phần
              </strong>
            </div>
            <div className="bar">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="book-quick-bar">
            <button
              type="button"
              className="book-quick-btn"
              onClick={() => setBookModal("textbook")}
            >
              <BookOpen size={16} /> Xem Sách học (Bài {lesson.no})
            </button>
            <button
              type="button"
              className="book-quick-btn"
              onClick={() => setBookModal("workbook")}
            >
              <BookText size={16} /> Xem Sách bài tập (Bài {lesson.no})
            </button>
          </div>
        </div>

        <div className="section-title">
          <div>
            <span className="section-kicker">NỘI DUNG BÀI HỌC</span>
            <h2>Chọn phần bạn muốn học</h2>
          </div>
          <span className="section-count">{modules.length} phần</span>
        </div>

        <div className="module-grid">
          {modules.map((mod, idx) => {
            const Icon = MODULE_ICONS[mod.id];
            const isPending =
              (mod.id === "listening" &&
                !!student.submissions[`${lesson.no}:listening`]) ||
              (mod.id === "dialogue" &&
                !!student.submissions[`${lesson.no}:dialogue`]) ||
              (mod.id === "exercise" &&
                !!student.submissions[`${lesson.no}:typing`]);
            const isDone = doneList.includes(mod.id);
            const tigerRes = mod.id === "tiger" ? student.tiger[lesson.no] : undefined;

            return (
              <button
                key={mod.id}
                type="button"
                className="module-card"
                onClick={() => setView(mod.id)}
              >
                <span className={`module-icon module-${mod.id}`}>
                  <Icon size={23} strokeWidth={1.8} />
                </span>
                <span className="module-copy">
                  <small>
                    PHẦN {String(idx + 1).padStart(2, "0")} · {mod.count}
                  </small>
                  <strong>{mod.title}</strong>
                  {(isPending || tigerRes || mod.description) && (
                    <span>
                      {isPending
                        ? "Đã nộp · Chờ chấm"
                        : tigerRes
                        ? `Đã luyện · ${tigerRes.score}% phát âm`
                        : mod.description}
                    </span>
                  )}
                </span>
                <span
                  className={`module-state ${
                    isPending ? "pending" : isDone ? "complete" : ""
                  }`}
                >
                  {isPending ? (
                    <Clock size={16} />
                  ) : isDone ? (
                    <Check size={16} />
                  ) : (
                    <ChevronRight size={17} />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {bookModal && (
          <BookViewerModal
            lessonNo={lesson.no}
            initialKind={bookModal}
            onClose={() => setBookModal(null)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        className="back-link"
        onClick={() => setView("overview")}
      >
        <ArrowLeft size={17} /> {lesson.title} · Tổng quan
      </button>

      {activeMeta && (
        <div className="activity-heading">
          <span className="eyebrow">
            HSK 1 / {lesson.title} / PHẦN{" "}
            {String(modules.indexOf(activeMeta) + 1).padStart(2, "0")}
          </span>
          <h1>{activeMeta.title}</h1>
          {activeMeta.description && <p>{activeMeta.description}</p>}
        </div>
      )}

      {view === "video" && lesson.videos.length > 0 && (
        <VideoView
          videos={lesson.videos}
          onComplete={() => finishModule("video")}
        />
      )}

      {view === "reading" && (
        <ReadingView
          lessonTexts={lesson.texts}
          onComplete={() => finishModule("reading")}
        />
      )}

      {view === "vocabulary" && (
        <VocabularyView
          vocabulary={lesson.vocab}
          onComplete={() => finishModule("vocabulary")}
        />
      )}

      {view === "grammar" && (
        <GrammarView
          grammar={lesson.grammar}
          notes={lesson.notes}
          onComplete={() => finishModule("grammar")}
        />
      )}

      {view === "exercise" && (
        <ExerciseView
          lessonNo={lesson.no}
          quiz={lesson.quiz}
          typing={lesson.typing}
          lessonTexts={lesson.texts}
          onComplete={() => finishModule("exercise")}
        />
      )}

      {view === "listening" && (
        <ListeningView
          lessonNo={lesson.no}
          lessonTexts={lesson.texts}
          fullAudioUrl={lesson.fullAudioUrl}
          onSubmitted={() => finishModule("listening")}
          onExit={() => setView("overview")}
        />
      )}

      {view === "dialogue" && (
        <DialogueView
          lessonNo={lesson.no}
          prompts={lesson.dialogue}
          onSubmitted={() => finishModule("dialogue")}
          onExit={() => setView("overview")}
        />
      )}

      {view === "tiger" && (
        <TigerCoach
          lessonNo={lesson.no}
          embedded
          onComplete={(res) => {
            studentActions.saveTiger(lesson.no, {
              ...res,
              at: Date.now(),
            });
            studentActions.complete(lesson.no, "tiger");
          }}
        />
      )}
    </>
  );
}
