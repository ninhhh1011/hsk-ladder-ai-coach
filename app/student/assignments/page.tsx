"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  Cat,
  Check,
  ChevronRight,
  Clock,
  ListChecks,
  MessageSquare,
} from "lucide-react";
import { StudentShell } from "@/components/portal/StudentShell";
import { LESSONS } from "@/lib/portal";
import { useStudent } from "@/lib/studentStore";

type FilterKind = "all" | "todo" | "pending" | "graded";

export default function StudentAssignmentsPage() {
  const student = useStudent();
  const [filter, setFilter] = useState<FilterKind>("all");

  const items = useMemo(() => {
    const list: {
      id: string;
      lessonNo: number;
      lessonId: string;
      lessonTitle: string;
      kind: "dialogue" | "listening" | "typing" | "tiger";
      title: string;
      status: "todo" | "pending" | "graded";
      detail: string;
    }[] = [];

    for (const l of LESSONS) {
      const dSub = student.submissions[`${l.no}:dialogue`];
      list.push({
        id: `${l.no}-dialogue`,
        lessonNo: l.no,
        lessonId: l.id,
        lessonTitle: l.title,
        kind: "dialogue",
        title: "Luyện đối thoại",
        status: dSub ? "pending" : "todo",
        detail: dSub ? "Đã nộp, đang chờ chấm" : "4 lượt trả lời bằng giọng nói",
      });

      const lSub = student.submissions[`${l.no}:listening`];
      list.push({
        id: `${l.no}-listening`,
        lessonNo: l.no,
        lessonId: l.id,
        lessonTitle: l.title,
        kind: "listening",
        title: "Nghe & Shadowing",
        status: lSub ? "pending" : "todo",
        detail: lSub ? "Đã nộp, đang chờ chấm" : "Nghe và ghi âm đọc lại cả bài",
      });

      const tSub = student.submissions[`${l.no}:typing`];
      const qRes = student.quiz[l.no];
      list.push({
        id: `${l.no}-typing`,
        lessonNo: l.no,
        lessonId: l.id,
        lessonTitle: l.title,
        kind: "typing",
        title: "Bài tập & Gõ bài khóa",
        status: tSub ? "pending" : qRes ? "graded" : "todo",
        detail: tSub
          ? "Đã nộp bài gõ, chờ chấm"
          : qRes
          ? `Trắc nghiệm: ${qRes.correct}/${qRes.total} câu đúng`
          : `${l.quiz.length} trắc nghiệm + ${l.typing.length} bài gõ`,
      });

      const tigerRes = student.tiger[l.no];
      list.push({
        id: `${l.no}-tiger`,
        lessonNo: l.no,
        lessonId: l.id,
        lessonTitle: l.title,
        kind: "tiger",
        title: "Luyện nói với Tiểu Hổ",
        status: tigerRes ? "graded" : "todo",
        detail: tigerRes
          ? `Phát âm: ${tigerRes.score}% · ${tigerRes.wordsMet}/${tigerRes.wordsTotal} từ mục tiêu`
          : "Đối thoại 1:1 cùng AI Coach Tiểu Hổ",
      });
    }
    return list;
  }, [student]);

  const todoCount = items.filter((i) => i.status === "todo").length;
  const pendingCount = items.filter((i) => i.status === "pending").length;
  const gradedCount = items.filter((i) => i.status === "graded").length;
  const visible =
    filter === "all" ? items : items.filter((i) => i.status === filter);

  return (
    <StudentShell active="assignments" title="Bài được giao">
      <div className="assignment-page">
        <div className="page-intro">
          <span className="eyebrow">THEO DÕI HẠN NỘP</span>
          <h1>Bài được giao</h1>
          <p>Theo dõi việc cần làm, bài đã nộp và kết quả chấm.</p>
        </div>

        <div className="assignment-summary">
          <div>
            <span className="assignment-summary-icon">
              <ListChecks size={21} />
            </span>
            <strong>{todoCount}</strong>
            <small>Cần hoàn thành</small>
          </div>
          <div>
            <span className="assignment-summary-icon amber">
              <Clock size={21} />
            </span>
            <strong>{pendingCount}</strong>
            <small>Đang chờ chấm</small>
          </div>
          <div>
            <span className="assignment-summary-icon green">
              <Check size={21} />
            </span>
            <strong>{gradedCount}</strong>
            <small>Đã có kết quả</small>
          </div>
        </div>

        <div className="assignment-filters" role="group" aria-label="Lọc bài được giao">
          {(
            [
              ["all", "Tất cả"],
              ["todo", "Cần làm"],
              ["pending", "Chờ chấm"],
              ["graded", "Đã có kết quả"],
            ] as [FilterKind, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={filter === k ? "active" : ""}
              onClick={() => setFilter(k)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="assignment-list">
          {visible.map((item) => {
            const Icon =
              item.kind === "dialogue"
                ? MessageSquare
                : item.kind === "listening"
                ? AudioLines
                : item.kind === "tiger"
                ? Cat
                : BookOpen;

            return (
              <Link
                key={item.id}
                href={`/student/assignments/${item.id}`}
                className="assignment-row"
              >
                <span className="assignment-icon">
                  <Icon size={21} />
                </span>
                <span className="assignment-row-copy">
                  <small>
                    {item.title} · {item.lessonTitle}
                  </small>
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </span>
                <span
                  className={`assignment-pill ${
                    item.status === "pending"
                      ? "status-pending"
                      : item.status === "graded"
                      ? "status-active"
                      : ""
                  }`}
                >
                  {item.status === "pending"
                    ? "Chờ chấm"
                    : item.status === "graded"
                    ? "Đã có kết quả"
                    : "Chưa làm"}
                </span>
                <ChevronRight size={18} className="assignment-row-arrow" />
              </Link>
            );
          })}
        </div>
      </div>
    </StudentShell>
  );
}
