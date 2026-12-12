"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, Sparkles } from "lucide-react";
import { StudentShell } from "@/components/portal/StudentShell";
import { getLessonByNo, lessonModules, LESSONS } from "@/lib/portal";
import { useStudent } from "@/lib/studentStore";

export default function StudentHomePage() {
  const student = useStudent();
  const isDefaultName = student.name.trim() === "Học viên";
  const firstName = student.name.trim().split(/\s+/)[0] || "bạn";
  const currentLesson = getLessonByNo(student.lastLesson || 1) || LESSONS[0];

  const totalModules = LESSONS.reduce((s, l) => s + lessonModules(l).length, 0);
  const completedModules = LESSONS.reduce(
    (s, l) => s + (student.done[String(l.no)]?.length || 0),
    0
  );
  const overallPct = Math.round((completedModules / totalModules) * 100);

  return (
    <StudentShell active="home" title="Trang chủ">
      <div className="page-heading">
        <div>
          <p className="eyebrow">HÀNH TRÌNH CỦA BẠN</p>
          <h1>{isDefaultName ? "Chào bạn ✳" : `Chào bạn, ${firstName} ✳`}</h1>
          <p>Hôm nay mình học thêm một chút nhé.</p>
        </div>
      </div>

      <div className="home-grid">
        <div className="home-primary">
          <section className="continue-card">
            <div className="continue-copy">
              <span className="light-label">
                <Sparkles size={14} /> TIẾP TỤC HỌC
              </span>
              <h2>{currentLesson.title}</h2>
              <p>
                Đã hoàn thành {student.done[String(currentLesson.no)]?.length || 0}/
                {lessonModules(currentLesson).length} phần trong bài này
              </p>
              <Link
                href={`/student/lessons/${currentLesson.id}`}
                className="button button-white"
              >
                Tiếp tục bài học <ArrowRight size={17} />
              </Link>
            </div>
          </section>

          <div className="section-title">
            <div>
              <span className="section-kicker">LỚP CỦA TÔI</span>
              <h2>Khóa học đang tham gia</h2>
            </div>
          </div>

          <a href="#lessons" className="course-card" style={{ marginBottom: 12 }}>
            <span className="course-art">
              中文<span>HSK1</span>
            </span>
            <span className="course-copy">
              <small>KHÓA HỌC ĐANG DIỄN RA</small>
              <strong>HSK 1 — Giáo trình New HSK 1</strong>
              <span>
                15 bài đã xuất bản · {completedModules}/{totalModules} phần (
                {overallPct}%)
              </span>
              <span className="course-progress" style={{ marginTop: 8 }}>
                <span style={{ width: `${overallPct}%` }} />
              </span>
            </span>
            <ChevronRight size={20} />
          </a>

          <div className="section-title" id="lessons">
            <div>
              <span className="section-kicker">DANH SÁCH BÀI HỌC</span>
              <h2>Học theo cách của bạn</h2>
            </div>
            <span className="section-count">15 bài</span>
          </div>

          <div className="lesson-list">
            {LESSONS.map((lesson) => {
              const mods = lessonModules(lesson);
              const done = student.done[String(lesson.no)]?.length || 0;
              const isCurrent = lesson.no === currentLesson.no;
              return (
                <Link
                  key={lesson.id}
                  href={`/student/lessons/${lesson.id}`}
                  className={`lesson-row ${isCurrent ? "featured" : ""}`}
                >
                  <span className="lesson-number">
                    {String(lesson.no).padStart(2, "0")}
                  </span>
                  <span>
                    <strong>{lesson.title}</strong>
                    <small style={{ display: "block", color: "var(--muted)", marginTop: 2 }}>
                      {done}/{mods.length} phần · {lesson.vocab.length} từ vựng ·{" "}
                      {lesson.quiz.length} câu trắc nghiệm
                    </small>
                  </span>
                  <span className="lesson-row-end">
                    <ArrowRight size={19} />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <aside className="home-side">
          <div className="section-title">
            <div>
              <span className="section-kicker">TỔNG QUAN NHANH</span>
              <h2>Bài nộp &amp; Tiểu Hổ</h2>
            </div>
            <Link href="/student/assignments" className="text-link">
              Tất cả <ArrowRight size={15} />
            </Link>
          </div>

          <div className="assignment-list">
            {Object.keys(student.submissions).length === 0 &&
            Object.keys(student.tiger).length === 0 ? (
              <div className="assignment-empty">
                <BookOpen size={24} style={{ margin: "0 auto 8px", color: "var(--emerald)" }} />
                <p>Chưa có bài nộp nào. Chọn một bài học để bắt đầu!</p>
              </div>
            ) : (
              <>
                {Object.entries(student.tiger).map(([lno, res]) => {
                  const l = getLessonByNo(Number(lno));
                  return (
                    <Link
                      key={`tiger-${lno}`}
                      href={`/student/lessons/${l?.id || lno}?view=tiger`}
                      className="assignment-row"
                    >
                      <span className="assignment-row-copy">
                        <small>{l?.title || `Bài ${lno}`} · Tiểu Hổ AI</small>
                        <strong>Luyện nói với Tiểu Hổ</strong>
                        <span>
                          Phát âm {res.score}% · {res.wordsMet}/{res.wordsTotal} từ
                        </span>
                      </span>
                      <span className="assignment-pill status-active">
                        {res.score}%
                      </span>
                    </Link>
                  );
                })}
                {Object.entries(student.submissions).map(([key, sub]) => {
                  const [lno, kind] = key.split(":");
                  const l = getLessonByNo(Number(lno));
                  const label =
                    kind === "listening"
                      ? "Nghe & Shadowing"
                      : kind === "dialogue"
                      ? "Luyện đối thoại"
                      : "Gõ lại bài khóa";
                  return (
                    <Link
                      key={key}
                      href={`/student/assignments/${lno}-${kind}`}
                      className="assignment-row"
                    >
                      <span className="assignment-row-copy">
                        <small>{l?.title || `Bài ${lno}`} · {label}</small>
                        <strong>{label}</strong>
                        <span>{sub.note || "Đã nộp, đang chờ chấm"}</span>
                      </span>
                      <span className="assignment-pill status-pending">
                        Chờ chấm
                      </span>
                    </Link>
                  );
                })}
              </>
            )}
          </div>
        </aside>
      </div>
    </StudentShell>
  );
}
