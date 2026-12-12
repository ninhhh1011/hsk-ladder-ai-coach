"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { StudentShell } from "@/components/portal/StudentShell";
import { getLessonByNo } from "@/lib/portal";
import { getBlob, useStudent } from "@/lib/studentStore";

export default function StudentAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id || "";
  const [noStr, kind] = rawId.split("-");
  const lessonNo = Number(noStr);
  const lesson = getLessonByNo(lessonNo);
  const student = useStudent();

  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      const urls: Record<string, string> = {};
      if (kind === "listening") {
        const b = await getBlob(`shadowing-${lessonNo}`);
        if (b) urls["shadowing"] = URL.createObjectURL(b);
      } else if (kind === "dialogue" && lesson) {
        for (let i = 0; i < lesson.dialogue.length; i++) {
          const b = await getBlob(`dialogue-${lessonNo}-${i}`);
          if (b) urls[String(i)] = URL.createObjectURL(b);
        }
      }
      if (active) setAudioUrls(urls);
    };
    void load();
    return () => {
      active = false;
    };
  }, [kind, lesson, lessonNo]);

  if (!lesson || !["dialogue", "listening", "typing", "tiger"].includes(kind)) {
    notFound();
  }

  const sub = student.submissions[`${lessonNo}:${kind}`];
  const quizRes = student.quiz[lessonNo];
  const tigerRes = student.tiger[lessonNo];
  const typingTexts = student.typing[lessonNo] || {};

  const viewParam =
    kind === "typing" ? "exercise" : kind === "listening" ? "listening" : kind;
  const titleMap: Record<string, string> = {
    dialogue: "Luyện đối thoại",
    listening: "Nghe & Shadowing",
    typing: "Bài tập & Gõ bài khóa",
    tiger: "Luyện nói với Tiểu Hổ",
  };

  return (
    <StudentShell active="assignments" title={titleMap[kind]}>
      <Link href="/student/assignments" className="back-link">
        <ArrowLeft size={17} /> Bài được giao
      </Link>

      <div className="page-intro">
        <span className="eyebrow">{lesson.title}</span>
        <h1>{titleMap[kind]}</h1>
      </div>

      <div className="learning-card" style={{ maxWidth: 760 }}>
        {kind === "tiger" && (
          <>
            <div className="assignment-status-banner">
              {tigerRes
                ? `Đã hoàn thành · Phát âm trung bình ${tigerRes.score}% · ${tigerRes.wordsMet}/${tigerRes.wordsTotal} từ mục tiêu`
                : "Chưa luyện nói với Tiểu Hổ ở bài này."}
            </div>
            <div style={{ marginTop: 18 }}>
              <Link
                href={`/student/lessons/${lesson.id}?view=tiger`}
                className="button button-primary"
              >
                {tigerRes ? "Luyện lại với Tiểu Hổ" : "Bắt đầu luyện nói"}{" "}
                <ArrowRight size={17} />
              </Link>
            </div>
          </>
        )}

        {kind === "typing" && (
          <>
            <div className="assignment-status-banner">
              {sub
                ? "Trạng thái: Đã nộp · Chờ chấm"
                : quizRes
                ? `Trắc nghiệm: ${quizRes.correct}/${quizRes.total} câu đúng · Chưa nộp bài gõ`
                : "Chưa làm bài tập này."}
            </div>

            {quizRes && (
              <p style={{ marginTop: 14, fontWeight: 700 }}>
                Điểm trắc nghiệm: {quizRes.correct}/{quizRes.total} câu đúng
              </p>
            )}

            {Object.keys(typingTexts).length > 0 && (
              <div style={{ marginTop: 16, display: "grid", gap: 10 }}>
                {lesson.typing.map((t, i) => (
                  <div key={t.id} className="extended-note-ex">
                    <small>Bài khóa {i + 1}</small>
                    <strong>{typingTexts[t.id] || "Chưa nhập"}</strong>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <Link
                href={`/student/lessons/${lesson.id}?view=exercise`}
                className="button button-primary"
              >
                Mở phần Bài tập <ArrowRight size={17} />
              </Link>
            </div>
          </>
        )}

        {kind === "listening" && (
          <>
            <div className="assignment-status-banner">
              {sub ? "Trạng thái: Đã nộp · Chờ chấm" : "Chưa nộp bài Shadowing."}
            </div>
            {audioUrls["shadowing"] && (
              <div style={{ marginTop: 16 }}>
                <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                  Bản ghi âm Shadowing của bạn:
                </p>
                <audio controls src={audioUrls["shadowing"]} />
              </div>
            )}
            <div style={{ marginTop: 18 }}>
              <Link
                href={`/student/lessons/${lesson.id}?view=listening`}
                className="button button-primary"
              >
                Mở phần Nghe &amp; Shadowing <ArrowRight size={17} />
              </Link>
            </div>
          </>
        )}

        {kind === "dialogue" && (
          <>
            <div className="assignment-status-banner">
              {sub ? "Trạng thái: Đã nộp · Chờ chấm" : "Chưa nộp bài Đối thoại."}
            </div>
            {Object.keys(audioUrls).length > 0 && (
              <div className="dialogue-clips" style={{ marginTop: 16 }}>
                {lesson.dialogue.map((p, i) => (
                  <div key={p.id}>
                    <strong>Lượt {i + 1}</strong>
                    {audioUrls[String(i)] ? (
                      <audio controls src={audioUrls[String(i)]} />
                    ) : (
                      <small>Chưa có bản ghi</small>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 18 }}>
              <Link
                href={`/student/lessons/${lesson.id}?view=${viewParam}`}
                className="button button-primary"
              >
                Mở phần Luyện đối thoại <ArrowRight size={17} />
              </Link>
            </div>
          </>
        )}
      </div>
    </StudentShell>
  );
}
