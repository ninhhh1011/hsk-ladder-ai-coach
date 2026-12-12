"use client";

import React from "react";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { StudentShell } from "@/components/portal/StudentShell";
import { LessonExperience } from "@/components/portal/LessonExperience";
import { getLessonById, getLessonByNo } from "@/lib/portal";

export default function StudentLessonPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const id = params?.id || "";
  const lesson = getLessonById(id) || getLessonByNo(Number(id));

  if (!lesson) {
    notFound();
  }

  return (
    <StudentShell active="learn" title={lesson.title}>
      <LessonExperience
        lesson={lesson}
        initialView={searchParams.get("view") || undefined}
      />
    </StudentShell>
  );
}
