"use client";

import React, { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import {
  ArrowRight,
  ChevronDown,
  Layers,
  Pause,
  PencilRuler,
  RotateCcw,
  Table2,
  Volume2,
  X,
} from "lucide-react";
import type { Vocab } from "@/lib/portal";
import { playAudio, stopAudio } from "@/lib/studentStore";

interface VocabularyViewProps {
  vocabulary: Vocab[];
  onComplete: () => void;
}

function StrokeCell({ hanzi }: { hanzi: string }) {
  const chars = Array.from(hanzi).filter((c) => /[\u4e00-\u9fff]/.test(c));
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  function animateOne(idx: number) {
    const el = refs.current[idx];
    const ch = chars[idx];
    if (!el || !ch) return;
    el.innerHTML = "";
    try {
      HanziWriter.create(el, ch, {
        width: 40,
        height: 40,
        padding: 3,
        showOutline: true,
        strokeAnimationSpeed: 1,
        delayBetweenStrokes: 250,
      }).animateCharacter();
    } catch {
      el.textContent = ch;
    }
  }

  useEffect(() => {
    chars.forEach((_, i) => animateOne(i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hanzi]);

  return (
    <div className="vocab-table-strokes">
      {chars.map((ch, i) => (
        <div
          key={`${ch}-${i}`}
          className="vocab-table-stroke-char"
          ref={(el) => {
            refs.current[i] = el;
          }}
          onClick={() => animateOne(i)}
          role="button"
          aria-label={`Xem lại thứ tự nét viết chữ ${ch}`}
          title="Bấm để xem lại"
        />
      ))}
    </div>
  );
}

function StrokeModal({ word, onClose }: { word: Vocab; onClose: () => void }) {
  const chars = Array.from(word.hanzi).filter((c) => /[\u4e00-\u9fff]/.test(c));
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  function animateOne(idx: number) {
    const el = refs.current[idx];
    const ch = chars[idx];
    if (!el || !ch) return;
    el.innerHTML = "";
    try {
      HanziWriter.create(el, ch, {
        width: 130,
        height: 130,
        padding: 8,
        showOutline: true,
        strokeAnimationSpeed: 1,
        delayBetweenStrokes: 300,
      }).animateCharacter();
    } catch {
      el.textContent = ch;
    }
  }

  useEffect(() => {
    chars.forEach((_, i) => animateOne(i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.hanzi]);

  return (
    <div className="stroke-modal-overlay" onClick={onClose}>
      <div className="stroke-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="stroke-modal-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={18} />
        </button>
        <span className="small-tag">THỨ TỰ NÉT VIẾT</span>
        <h2 style={{ margin: "6px 0 2px" }}>{word.hanzi}</h2>
        <p className="stroke-modal-radical">
          {word.pinyin} · {word.meaning}
        </p>

        <div className="stroke-modal-chars">
          {chars.map((ch, i) => (
            <div key={`${ch}-${i}`} className="stroke-char-card">
              <div
                className="stroke-char-canvas"
                ref={(el) => {
                  refs.current[i] = el;
                }}
              />
              <button
                type="button"
                className="stroke-char-replay"
                onClick={() => animateOne(i)}
              >
                <RotateCcw size={13} /> Phát lại
              </button>
              <p className="stroke-char-detail-empty">{ch}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function VocabularyView({ vocabulary, onComplete }: VocabularyViewProps) {
  const [mode, setMode] = useState<"flashcard" | "table">("flashcard");
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [strokeWord, setStrokeWord] = useState<Vocab | null>(null);

  useEffect(() => () => stopAudio(), []);

  if (vocabulary.length === 0) {
    return <p>Bài học này chưa có từ vựng nào.</p>;
  }

  function handlePlay(id: string, audio: string | null, text: string) {
    if (playingId === id) {
      stopAudio();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
    playAudio(audio, text, () => setPlayingId(null));
  }

  const current = vocabulary[idx];

  return (
    <div className="focused-layout">
      <div className="mode-switch" role="group" aria-label="Chế độ xem từ vựng">
        <button
          type="button"
          className={mode === "flashcard" ? "selected" : ""}
          onClick={() => setMode("flashcard")}
        >
          <Layers size={15} /> Thẻ ghi nhớ
        </button>
        <button
          type="button"
          className={mode === "table" ? "selected" : ""}
          onClick={() => setMode("table")}
        >
          <Table2 size={15} /> Bảng tổng hợp
        </button>
      </div>

      {mode === "flashcard" ? (
        <>
          <div className="study-counter">
            <span>
              TỪ {String(idx + 1).padStart(2, "0")} / {vocabulary.length}
            </span>
            <span>
              {revealed ? "Đang xem nghĩa" : "Thử nhớ nghĩa trước khi lật thẻ"}
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${((idx + 1) / vocabulary.length) * 100}%` }} />
          </div>

          <div className="vocab-card">
            <button
              type="button"
              className="sound-action"
              onClick={() => handlePlay(`fc-${current.id}`, current.audio, current.hanzi)}
              aria-label={playingId === `fc-${current.id}` ? "Tạm dừng" : "Nghe phát âm"}
            >
              {playingId === `fc-${current.id}` ? (
                <Pause size={19} />
              ) : (
                <Volume2 size={19} />
              )}
            </button>

            <span className="small-tag">
              TỪ VỰNG{current.type ? ` · ${current.type}` : ""}
            </span>

            <div className="vocab-character">{current.hanzi}</div>
            <div className="vocab-pinyin">{current.pinyin}</div>
            {current.hanViet && (
              <div className="vocab-hanviet">Hán Việt: {current.hanViet}</div>
            )}

            {revealed ? (
              <div className="vocab-reveal">
                <span>NGHĨA TIẾNG VIỆT</span>
                <h2>{current.meaning}</h2>

                {current.exHanzi && (
                  <div className="example">
                    <strong>{current.exHanzi}</strong>
                    {current.exPinyin && <span>{current.exPinyin}</span>}
                    {current.exVi && <small>{current.exVi}</small>}
                  </div>
                )}

                <button
                  type="button"
                  className="button button-outline vocab-stroke-button"
                  onClick={() => setStrokeWord(current)}
                >
                  <PencilRuler size={16} /> Xem thứ tự nét viết
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="button button-soft reveal-button"
                onClick={() => setRevealed(true)}
              >
                Chạm để xem nghĩa <ChevronDown size={17} />
              </button>
            )}
          </div>

          <div className="study-actions">
            <button
              type="button"
              className="button button-outline"
              disabled={idx === 0}
              onClick={() => {
                setIdx(idx - 1);
                setRevealed(false);
              }}
            >
              Từ trước
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                if (idx < vocabulary.length - 1) {
                  setIdx(idx + 1);
                  setRevealed(false);
                } else {
                  stopAudio();
                  onComplete();
                }
              }}
            >
              {idx === vocabulary.length - 1 ? "Hoàn thành" : "Từ tiếp theo"}{" "}
              <ArrowRight size={17} />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="vocab-table-wrap">
            <table className="vocab-table">
              <thead>
                <tr>
                  <th>Tiếng Trung</th>
                  <th>Nét viết</th>
                  <th>Pinyin</th>
                  <th>Hán Việt</th>
                  <th>Nghĩa</th>
                </tr>
              </thead>
              <tbody>
                {vocabulary.map((w) => {
                  const key = `tbl-${w.id}`;
                  return (
                    <tr key={w.id}>
                      <td>
                        <span className="vocab-table-hanzi">{w.hanzi}</span>
                        <button
                          type="button"
                          className="vocab-table-audio"
                          onClick={() => handlePlay(key, w.audio, w.hanzi)}
                          aria-label={`Nghe phát âm ${w.hanzi}`}
                        >
                          {playingId === key ? (
                            <Pause size={14} />
                          ) : (
                            <Volume2 size={14} />
                          )}
                        </button>
                      </td>
                      <td>
                        <StrokeCell hanzi={w.hanzi} />
                      </td>
                      <td>{w.pinyin}</td>
                      <td>{w.hanViet || "—"}</td>
                      <td>{w.meaning || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="study-actions" style={{ marginTop: 18 }}>
            <span />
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

      {strokeWord && (
        <StrokeModal word={strokeWord} onClose={() => setStrokeWord(null)} />
      )}
    </div>
  );
}
