"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { BOOK_PAGES, BookKind, bookPageSrc, bookStart } from "@/lib/portal";

interface BookViewerModalProps {
  lessonNo: number;
  initialKind: BookKind;
  onClose: () => void;
}

export function BookViewerModal({
  lessonNo,
  initialKind,
  onClose,
}: BookViewerModalProps) {
  const [kind, setKind] = useState<BookKind>(initialKind);
  const [page, setPage] = useState<number>(() => bookStart(initialKind, lessonNo));
  const [zoomed, setZoomed] = useState(false);

  const maxPage = BOOK_PAGES[kind];

  function switchKind(next: BookKind) {
    setKind(next);
    setPage(bookStart(next, lessonNo));
  }

  return (
    <div className="book-modal-overlay" onClick={onClose}>
      <div className="book-modal" onClick={(e) => e.stopPropagation()}>
        <div className="book-modal-head">
          <div className="book-modal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={kind === "textbook"}
              className={kind === "textbook" ? "active" : ""}
              onClick={() => switchKind("textbook")}
            >
              Sách học (Bài {lessonNo})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kind === "workbook"}
              className={kind === "workbook" ? "active" : ""}
              onClick={() => switchKind("workbook")}
            >
              Sách bài tập (Bài {lessonNo})
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="button button-outline"
              style={{ padding: "6px 10px", fontSize: 13 }}
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? "Thu nhỏ" : "Phóng to"}
            >
              {zoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
              <span>{zoomed ? "Vừa khung" : "Phóng to"}</span>
            </button>
            <button
              type="button"
              className="button button-outline"
              style={{ padding: "6px 10px" }}
              onClick={onClose}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="book-modal-body">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bookPageSrc(kind, page)}
            alt={`${kind === "textbook" ? "Sách học" : "Sách bài tập"} trang ${page}`}
            style={{ width: zoomed ? "96%" : "640px" }}
          />
        </div>

        <div className="book-modal-foot">
          <button
            type="button"
            className="button button-outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={17} /> Trang trước
          </button>

          <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--muted)" }}>
            Trang {page} / {maxPage}
          </span>

          <button
            type="button"
            className="button button-primary"
            disabled={page >= maxPage}
            onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
          >
            Trang sau <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
