"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, AudioLines, Check, Pause, Play, Volume2 } from "lucide-react";
import type { LessonText } from "@/lib/portal";
import { playAudio, stopAudio } from "@/lib/studentStore";
import { PinyinText } from "@/components/portal/PinyinText";

interface ReadingViewProps {
  lessonTexts: LessonText[];
  onComplete: () => void;
}

export function ReadingView({ lessonTexts, onComplete }: ReadingViewProps) {
  const [idx, setIdx] = useState(0);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showColors, setShowColors] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => () => stopAudio(), []);

  const current = lessonTexts[idx];
  if (!current) {
    return <p>Bài học này chưa có bài khóa nào.</p>;
  }

  function handlePlay(key: string, audioUrl: string | null, fallbackText: string) {
    if (playingKey === key) {
      stopAudio();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    playAudio(audioUrl, fallbackText, () => setPlayingKey(null));
  }

  const sentences =
    current.sentences.length > 0
      ? current.sentences
      : [
          {
            id: current.id,
            hanzi: current.hanzi,
            pinyin: current.pinyin,
            vi: current.vi,
            audio: current.audio,
          },
        ];

  return (
    <div className="activity-layout">
      <div className="activity-main">
        <div className="segmented" role="group" aria-label="Bài khóa">
          {lessonTexts.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className={idx === i ? "selected" : ""}
              onClick={() => {
                stopAudio();
                setPlayingKey(null);
                setIdx(i);
              }}
            >
              Bài khóa {String(i + 1).padStart(2, "0")}
            </button>
          ))}
        </div>

        <div className="learning-card reading-card">
          <div className="card-topline">
            <span className="small-tag">
              HỘI THOẠI · {idx + 1}/{lessonTexts.length}
            </span>
            {current.speaker && <span className="muted-text">{current.speaker}</span>}
          </div>

          <div className="audio-panel">
            <button
              type="button"
              className="audio-play"
              onClick={() =>
                handlePlay(`full-${current.id}`, current.audio, current.hanzi)
              }
              aria-label={
                playingKey === `full-${current.id}` ? "Tạm dừng" : "Nghe cả bài khóa"
              }
            >
              {playingKey === `full-${current.id}` ? (
                <Pause size={19} fill="currentColor" />
              ) : (
                <Play size={19} fill="currentColor" />
              )}
            </button>
            <div>
              <strong>Nghe cả bài khóa</strong>
              <small>
                {current.audio ? "Audio giáo viên" : "Giọng đọc trình duyệt"}
              </small>
            </div>
            <AudioLines className="audio-wave" size={32} />
          </div>

          <div className="display-options">
            <span>Hiển thị</span>
            <button
              type="button"
              className={showPinyin ? "active" : ""}
              onClick={() => setShowPinyin((v) => !v)}
            >
              Pinyin
            </button>
            <button
              type="button"
              className={showColors ? "active" : ""}
              onClick={() => setShowColors((v) => !v)}
            >
              Màu thanh điệu
            </button>
            <button
              type="button"
              className={showTranslation ? "active" : ""}
              onClick={() => setShowTranslation((v) => !v)}
            >
              Nghĩa Việt
            </button>
          </div>

          <div className="sentence-list">
            {sentences.map((s, sIdx) => {
              const sKey = `sent-${s.id}`;
              const isPlaying = playingKey === sKey;
              return (
                <div key={s.id} className="sentence">
                  <button
                    type="button"
                    className="sentence-play"
                    onClick={() => handlePlay(sKey, s.audio, s.hanzi)}
                    aria-label={isPlaying ? "Tạm dừng" : `Nghe câu ${sIdx + 1}`}
                  >
                    {isPlaying ? <Pause size={17} /> : <Volume2 size={17} />}
                  </button>
                  <div>
                    <span className="sentence-index">
                      CÂU {String(sIdx + 1).padStart(2, "0")}
                    </span>
                    <PinyinText
                      text={s.hanzi}
                      showPinyin={showPinyin}
                      showColors={showColors}
                    />
                    {showTranslation && s.vi && (
                      <p className="translation-text">{s.vi}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-actions">
          {idx < lessonTexts.length - 1 ? (
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                stopAudio();
                setPlayingKey(null);
                setIdx(idx + 1);
              }}
            >
              Bài khóa tiếp theo <ArrowRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                stopAudio();
                onComplete();
              }}
            >
              Hoàn thành phần này <Check size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
