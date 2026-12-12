"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Clock } from "lucide-react";
import { StudentShell } from "@/components/portal/StudentShell";
import { getLessonByNo, lessonModules, LESSONS } from "@/lib/portal";
import { useStudent } from "@/lib/studentStore";

export default function StudentProgressPage() {
  const student = useStudent();

  const totalModules = LESSONS.reduce((s, l) => s + lessonModules(l).length, 0);
  const doneModules = LESSONS.reduce(
    (s, l) => s + (student.done[String(l.no)]?.length || 0),
    0
  );
  const pendingCount = Object.keys(student.submissions).length;
  const tigerScores = Object.values(student.tiger).map((t) => t.score);
  const avgScore =
    tigerScores.length > 0
      ? Math.round(tigerScores.reduce((a, b) => a + b, 0) / tigerScores.length)
      : null;

  return (
    <StudentShell active="progress" title="Tiến độ">
      <div className="student-progress">
        <div className="page-intro">
          <span className="eyebrow">HÀNH TRÌNH CỦA BẠN</span>
          <h1>Tiến độ học tập</h1>
          <p>
            Theo dõi mức độ hoàn thành 15 bài HSK 1, bài đã nộp và điểm luyện
            nói Tiểu Hổ.
          </p>
        </div>

        <div className="progress-stats">
          <div>
            <span className="stat-icon emerald">
              <BookOpen size={20} />
            </span>
            <strong>
              {doneModules}
              <span>/{totalModules}</span>
            </strong>
            <small>Phần học đã hoàn thành</small>
          </div>
          <div>
            <span className="stat-icon blue">
              <Clock size={20} />
            </span>
            <strong>{pendingCount}</strong>
            <small>Bài đang chờ chấm</small>
          </div>
          <div>
            <span className="stat-icon peach">
              <Check size={20} />
            </span>
            <strong>{avgScore !== null ? `${avgScore}%` : "—"}</strong>
            <small>Điểm trung bình Tiểu Hổ</small>
          </div>
        </div>

        <div className="section-title">
          <div>
            <span className="section-kicker">TIẾN ĐỘ TỪNG BÀI</span>
            <h2>Chi tiết 15 bài HSK 1</h2>
          </div>
          <Link href="/student/assignments" className="text-link">
            Xem bài được giao <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lesson-list">
          {LESSONS.map((lesson) => {
            const mods = lessonModules(lesson);
            const done = student.done[String(lesson.no)]?.length || 0;
            const pct = Math.round((done / mods.length) * 100);
            const lRef = getLessonByNo(lesson.no);
            const tigerRes = student.tiger[lesson.no];
            const quizRes = student.quiz[lesson.no];

            return (
              <Link
                key={lesson.id}
                href={`/student/lessons/${lRef?.id || lesson.id}`}
                className="lesson-row"
              >
                <span className="lesson-number">
                  {String(lesson.no).padStart(2, "0")}
                </span>
                <span style={{ flex: 1 }}>
                  <strong>{lesson.title}</strong>
                  <small
                    style={{
                      display: "block",
                      color: "var(--muted)",
                      marginTop: 2,
                    }}
                  >
                    Hoàn thành {done}/{mods.length} phần ({pct}%)
                    {quizRes
                      ? ` · Trắc nghiệm ${quizRes.correct}/${quizRes.total}`
                      : ""}
                    {tigerRes ? ` · Tiểu Hổ ${tigerRes.score}%` : ""}
                  </small>
                  <span
                    className="bar"
                    style={{ marginTop: 6, maxWidth: 280, height: 6 }}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </span>
                </span>
                <span className="lesson-row-end">
                  <ArrowRight size={19} />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </StudentShell>
  );
}
