"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Home, ListChecks, Target } from "lucide-react";
import { useStudent } from "@/lib/studentStore";
import { SiteStatsPill } from "@/components/portal/SiteStatsPill";

export type StudentNavTab = "home" | "learn" | "assignments" | "progress" | "account";

interface StudentShellProps {
  active: StudentNavTab;
  title: string;
  children: React.ReactNode;
}

export function StudentShell({ active, title, children }: StudentShellProps) {
  const student = useStudent();
  const initial = student.name.trim().charAt(0).toUpperCase() || "H";

  const brandMark = (
    <span
      className="brand-mark"
      style={{ overflow: "hidden", flexShrink: 0, background: "transparent" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-hsk-ladder.jpg"
        alt="HSK LADDER"
        style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
      />
    </span>
  );

  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <Link href="/student" className="brand" aria-label="Về trang chủ">
          {brandMark}
          <span>
            HSK LADDER
            <small>Không gian học tập</small>
          </span>
        </Link>

        <div className="side-group-label">KHÁM PHÁ</div>

        <Link
          href="/student"
          className={`side-nav-item ${active === "home" ? "active" : ""}`}
        >
          <Home size={19} strokeWidth={1.8} />
          <span>Trang chủ</span>
          {active === "home" && <span className="side-active-dot" />}
        </Link>

        <Link
          href="/student#lessons"
          className={`side-nav-item ${active === "learn" ? "active" : ""}`}
        >
          <BookOpen size={19} strokeWidth={1.8} />
          <span>Bài học</span>
          {active === "learn" && <span className="side-active-dot" />}
        </Link>

        <Link
          href="/student/assignments"
          className={`side-nav-item ${active === "assignments" ? "active" : ""}`}
        >
          <ListChecks size={19} strokeWidth={1.8} />
          <span>Bài được giao</span>
          {active === "assignments" && <span className="side-active-dot" />}
        </Link>

        <Link
          href="/student/progress"
          className={`side-nav-item ${active === "progress" ? "active" : ""}`}
        >
          <Target size={19} strokeWidth={1.8} />
          <span>Tiến độ</span>
          {active === "progress" && <span className="side-active-dot" />}
        </Link>

        <div className="sidebar-bottom">
          <Link
            href="/student/account"
            className="sidebar-account-link"
            aria-label="Tài khoản của tôi"
          >
            <span className="avatar">{initial}</span>
            <span>
              <strong>{student.name}</strong>
              <small>Học viên</small>
            </span>
          </Link>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <Link href="/student" className="mobile-brand">
            {brandMark}
            <strong>HSK LADDER</strong>
          </Link>

          <span className="topbar-breadcrumb">
            Không gian học tập <ChevronRight size={14} /> <strong>{title}</strong>
          </span>

          <div className="topbar-right">
            <SiteStatsPill />
            <Link
              href="/student/account"
              className="top-avatar"
              aria-label="Tài khoản của tôi"
            >
              {initial}
            </Link>
          </div>
        </header>

        <main className="content" id="main-content">
          {children}
        </main>

        <nav className="mobile-nav" aria-label="Điều hướng chính">
          <Link href="/student" className={active === "home" ? "active" : ""}>
            <Home size={21} />
            <span>Trang chủ</span>
          </Link>
          <Link href="/student#lessons" className={active === "learn" ? "active" : ""}>
            <BookOpen size={21} />
            <span>Bài học</span>
          </Link>
          <Link
            href="/student/assignments"
            className={active === "assignments" ? "active" : ""}
          >
            <ListChecks size={21} />
            <span>Bài giao</span>
          </Link>
          <Link href="/student/progress" className={active === "progress" ? "active" : ""}>
            <Target size={21} />
            <span>Tiến độ</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
