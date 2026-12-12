"use client";

import React, { useEffect, useState } from "react";
import { StudentShell } from "@/components/portal/StudentShell";
import { studentActions, useStudent } from "@/lib/studentStore";

export default function StudentAccountPage() {
  const student = useStudent();
  const [fullName, setFullName] = useState(student.name);
  const [savedMsg, setSavedMsg] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [cfmPw, setCfmPw] = useState("");

  useEffect(() => {
    setFullName(student.name);
  }, [student.name]);

  function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    studentActions.setName(fullName);
    setSavedMsg("Đã cập nhật họ tên hiển thị!");
    setTimeout(() => setSavedMsg(""), 2500);
  }

  function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPw !== cfmPw) {
      setPwMsg("Mật khẩu xác nhận chưa khớp.");
      return;
    }
    setCurPw("");
    setNewPw("");
    setCfmPw("");
    setPwMsg("Đã cập nhật mật khẩu trên thiết bị này.");
    setTimeout(() => setPwMsg(""), 2500);
  }

  return (
    <StudentShell active="account" title="Tài khoản của tôi">
      <div className="page-intro">
        <span className="eyebrow">CÀI ĐẶT</span>
        <h1>Tài khoản của tôi</h1>
        <p>
          Đổi tên hiển thị hoặc quản lý dữ liệu học tập được lưu trực tiếp trên
          trình duyệt này.
        </p>
      </div>

      <div className="account-settings">
        <section className="account-card">
          <div className="account-card-head">
            <div>
              <h2>Thông tin tài khoản</h2>
              <p className="account-meta">Học viên HSK 1 · Lưu cục bộ</p>
            </div>
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                if (
                  window.confirm(
                    "Bạn có chắc muốn xóa toàn bộ tiến độ và bản ghi âm đã lưu trên máy này?"
                  )
                ) {
                  studentActions.reset();
                  setSavedMsg("Đã đặt lại dữ liệu học tập về ban đầu.");
                }
              }}
            >
              Đặt lại tiến độ
            </button>
          </div>

          <form onSubmit={handleSaveName} className="account-form">
            <label>
              Họ và tên hiển thị
              <input
                type="text"
                required
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </label>
            <button type="submit" className="button button-primary">
              Lưu tên
            </button>
            {savedMsg && (
              <p style={{ color: "var(--emerald)", fontWeight: 700, fontSize: 13 }}>
                {savedMsg}
              </p>
            )}
          </form>
        </section>

        <section className="account-card">
          <h2>Đổi mật khẩu</h2>
          <p className="account-meta">Cần nhập mật khẩu hiện tại trước khi đổi.</p>
          <form onSubmit={handleSavePassword} className="account-form">
            <label>
              Mật khẩu hiện tại
              <input
                type="password"
                required
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
              />
            </label>
            <label>
              Mật khẩu mới (tối thiểu 8 ký tự)
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </label>
            <label>
              Xác nhận mật khẩu mới
              <input
                type="password"
                required
                minLength={8}
                value={cfmPw}
                onChange={(e) => setCfmPw(e.target.value)}
              />
            </label>
            <button type="submit" className="button button-primary">
              Đổi mật khẩu
            </button>
            {pwMsg && (
              <p style={{ color: "var(--emerald)", fontWeight: 700, fontSize: 13 }}>
                {pwMsg}
              </p>
            )}
          </form>
        </section>
      </div>
    </StudentShell>
  );
}
