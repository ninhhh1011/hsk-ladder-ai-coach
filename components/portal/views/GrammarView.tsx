"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Pause, Sparkles, Volume2 } from "lucide-react";
import type { GrammarPoint, NoteItem } from "@/lib/portal";
import { playAudio, stopAudio } from "@/lib/studentStore";

interface GrammarViewProps {
  grammar: GrammarPoint[];
  notes: NoteItem[];
  onComplete: () => void;
}

export function GrammarView({ grammar, notes, onComplete }: GrammarViewProps) {
  const [idx, setIdx] = useState(0);
  const [tab, setTab] = useState<"grammar" | "notes">("grammar");
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => () => stopAudio(), []);

  function togglePlay(key: string, text: string) {
    if (playingKey === key) {
      stopAudio();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    playAudio(null, text, () => setPlayingKey(null));
  }

  const current = grammar[idx];

  return (
    <div className="focused-layout">
      {notes.length > 0 && (
        <div className="mode-switch" role="group" aria-label="Chế độ ngữ pháp">
          <button
            type="button"
            className={tab === "grammar" ? "selected" : ""}
            onClick={() => setTab("grammar")}
          >
            Ngữ pháp trọng tâm ({grammar.length})
          </button>
          <button
            type="button"
            className={tab === "notes" ? "selected" : ""}
            onClick={() => setTab("notes")}
          >
            <Sparkles size={15} /> Kiến thức mở rộng ({notes.length})
          </button>
        </div>
      )}

      {tab === "grammar" ? (
        grammar.length === 0 ? (
          <p>Bài học này chưa có điểm ngữ pháp nào.</p>
        ) : (
          <>
            <div className="study-counter">
              <span>
                ĐIỂM NGỮ PHÁP {idx + 1} / {grammar.length}
              </span>
              <span>Học theo từng cấu trúc</span>
            </div>
            <div className="bar">
              <span style={{ width: `${((idx + 1) / grammar.length) * 100}%` }} />
            </div>

            <div className="learning-card grammar-card">
              <span className="small-tag">
                CẤU TRÚC {String(idx + 1).padStart(2, "0")}
              </span>
              <div className="grammar-formula">{current.structure}</div>
              <p>{current.explanation}</p>

              <div className="grammar-example">
                <div className="row-between">
                  <span>VÍ DỤ TRONG BÀI</span>
                  <button
                    type="button"
                    onClick={() => togglePlay(`gram-${idx}`, current.example_hanzi)}
                    aria-label={
                      playingKey === `gram-${idx}` ? "Tạm dừng" : "Nghe ví dụ"
                    }
                  >
                    {playingKey === `gram-${idx}` ? (
                      <Pause size={18} />
                    ) : (
                      <Volume2 size={18} />
                    )}
                  </button>
                </div>
                <strong className="hanzi-text">{current.example_hanzi}</strong>
                <span className="pinyin-text">{current.example_pinyin}</span>
                <span>{current.example_translation}</span>
              </div>
            </div>

            <div className="study-actions">
              <button
                type="button"
                className="button button-outline"
                disabled={idx === 0}
                onClick={() => setIdx(idx - 1)}
              >
                Điểm trước
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  if (idx < grammar.length - 1) {
                    setIdx(idx + 1);
                  } else if (notes.length > 0) {
                    setTab("notes");
                  } else {
                    stopAudio();
                    onComplete();
                  }
                }}
              >
                {idx < grammar.length - 1
                  ? "Điểm tiếp theo"
                  : notes.length > 0
                  ? "Xem kiến thức mở rộng"
                  : "Hoàn thành"}{" "}
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        )
      ) : (
        <>
          <div className="extended-notes-section" style={{ marginTop: 0 }}>
            {notes.map((n, i) => (
              <div key={i} className="extended-note-card">
                <span className="small-tag">{n.badge}</span>
                <h3>{n.title}</h3>
                <p>{n.content}</p>
                {n.examples.length > 0 && (
                  <div className="extended-note-examples">
                    {n.examples.map((ex, eIdx) => (
                      <div key={eIdx} className="extended-note-ex">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <strong>{ex.hanzi}</strong>
                          <button
                            type="button"
                            className="vocab-table-audio"
                            onClick={() => togglePlay(`note-${i}-${eIdx}`, ex.hanzi)}
                            aria-label="Nghe ví dụ"
                          >
                            {playingKey === `note-${i}-${eIdx}` ? (
                              <Pause size={14} />
                            ) : (
                              <Volume2 size={14} />
                            )}
                          </button>
                        </div>
                        <span>{ex.pinyin}</span>
                        <small>{ex.vi}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="study-actions" style={{ marginTop: 20 }}>
            <button
              type="button"
              className="button button-outline"
              onClick={() => setTab("grammar")}
            >
              Về ngữ pháp trọng tâm
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                stopAudio();
                onComplete();
              }}
            >
              Hoàn thành phần này <ArrowRight size={17} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
