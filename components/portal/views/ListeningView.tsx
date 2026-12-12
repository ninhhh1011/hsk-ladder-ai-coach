"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  Loader2,
  Mic,
  Pause,
  Play,
} from "lucide-react";
import type { LessonText } from "@/lib/portal";
import {
  getBlob,
  playAudio,
  saveBlob,
  stopAudio,
  studentActions,
  useStudent,
} from "@/lib/studentStore";

interface ListeningViewProps {
  lessonNo: number;
  lessonTexts: LessonText[];
  fullAudioUrl: string | null;
  onSubmitted: () => void;
  onExit: () => void;
}

export function ListeningView({
  lessonNo,
  lessonTexts,
  fullAudioUrl,
  onSubmitted,
  onExit,
}: ListeningViewProps) {
  const student = useStudent();
  const submitted = student.submissions[`${lessonNo}:listening`];
  const [retake, setRetake] = useState(false);
  const [savedAudioUrl, setSavedAudioUrl] = useState<string | null>(null);

  const sentences = lessonTexts.flatMap((t) =>
    t.sentences.length > 0
      ? t.sentences
      : [
          {
            id: t.id,
            hanzi: t.hanzi,
            pinyin: t.pinyin,
            vi: t.vi,
            audio: t.audio,
          },
        ]
  );

  const [step, setStep] = useState(0);
  const [playingSample, setPlayingSample] = useState(false);
  const [recStatus, setRecStatus] = useState<
    "idle" | "starting" | "recording" | "ready" | "error"
  >("idle");
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [recBlob, setRecBlob] = useState<Blob | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (submitted) {
      getBlob(`shadowing-${lessonNo}`).then((blob) => {
        if (blob && active) {
          setSavedAudioUrl(URL.createObjectURL(blob));
        }
      });
    }
    return () => {
      active = false;
      stopAudio();
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [lessonNo, submitted]);

  function clearRec() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setRecUrl(null);
    setRecBlob(null);
    setRecStatus("idle");
  }

  async function startRec() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setRecStatus("error");
      return;
    }
    stopAudio();
    setPlayingSample(false);
    setRecStatus("starting");
    try {
      clearRec();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, {
          type: mr.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          const u = URL.createObjectURL(blob);
          urlRef.current = u;
          setRecUrl(u);
          setRecBlob(blob);
          setRecStatus("ready");
        } else {
          setRecStatus("idle");
        }
      };
      mr.start();
      setRecStatus("recording");
    } catch {
      setRecStatus("error");
    }
  }

  function stopRec() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  }

  if (submitted && !retake) {
    return (
      <div className="focused-layout">
        <div className="result-card">
          <span className="result-icon">
            <Check size={30} />
          </span>
          <span className="eyebrow">SHADOWING CẢ BÀI</span>
          <h2>Đã nộp · Chờ chấm</h2>
          <p>Bản ghi âm Shadowing của bạn đã được lưu lại.</p>
          {savedAudioUrl && <audio controls src={savedAudioUrl} />}
          <div className="submission-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                clearRec();
                setStep(sentences.length);
                setRetake(true);
              }}
            >
              Làm lại
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={onExit}
            >
              Về tổng quan bài học <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isWhole = step === sentences.length;
  const totalSteps = sentences.length + 1;
  const currentSent = sentences[step];

  const hanzi = isWhole
    ? sentences.map((s) => s.hanzi).join(" ")
    : currentSent?.hanzi || "";
  const pinyin = isWhole
    ? sentences
        .map((s) => s.pinyin)
        .filter(Boolean)
        .join(" ")
    : currentSent?.pinyin || "";
  const vi = isWhole
    ? sentences
        .map((s) => s.vi)
        .filter(Boolean)
        .join(" ")
    : currentSent?.vi || "";

  async function handleSubmit() {
    if (!recBlob) return;
    await saveBlob(`shadowing-${lessonNo}`, recBlob);
    studentActions.submit(lessonNo, "listening", "Shadowing cả bài");
    studentActions.complete(lessonNo, "listening");
    setRetake(false);
    onSubmitted();
  }

  return (
    <div className="focused-layout">
      <div className="study-counter">
        <span>
          {isWhole
            ? "SHADOWING CẢ BÀI"
            : `CÂU ${step + 1} / ${sentences.length}`}
        </span>
        <span>
          Bước {step + 1} / {totalSteps}
        </span>
      </div>
      <div className="bar">
        <span style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
      </div>

      <div className="learning-card listening-card">
        <span className="small-tag">
          {isWhole ? "LUYỆN CẢ BÀI KHÓA" : "NGHE & SHADOWING TỪNG CÂU"}
        </span>

        {isWhole && (
          <div className="whole-lesson-intro">
            <AudioLines size={20} />
            <div>
              <strong>Đến lượt luyện cả bài</strong>
              <p>Nghe toàn bộ hội thoại, rồi ghi âm đọc lại từ đầu đến cuối.</p>
            </div>
          </div>
        )}

        <div
          className={`listening-sentence ${isWhole ? "whole-lesson-text" : ""}`}
        >
          <p className="hanzi-text">{hanzi}</p>
          {pinyin && <p className="pinyin-text">{pinyin}</p>}
          {vi && <p className="translation-text">{vi}</p>}
        </div>

        <button
          type="button"
          className="sample-audio"
          onClick={() => {
            if (playingSample) {
              stopAudio();
              setPlayingSample(false);
              return;
            }
            setPlayingSample(true);
            playAudio(
              isWhole ? fullAudioUrl : currentSent?.audio || null,
              hanzi,
              () => setPlayingSample(false)
            );
          }}
        >
          <span>
            {playingSample ? (
              <Pause size={18} fill="currentColor" />
            ) : (
              <Play size={18} fill="currentColor" />
            )}
          </span>
          <strong>
            {playingSample
              ? "Tạm dừng"
              : isWhole
              ? "Nghe mẫu cả bài"
              : "Nghe câu mẫu"}
          </strong>
          <AudioLines size={25} />
        </button>

        <div className="record-zone">
          <strong>
            {isWhole ? "Ghi âm shadowing cả bài" : "Đến lượt bạn"}
          </strong>
          <p>
            {isWhole
              ? "Đọc lại toàn bộ bài khóa theo nhịp của bạn"
              : "Đọc lại câu trên theo giọng của mình"}
          </p>

          <button
            type="button"
            className={`record-button ${
              recStatus === "recording" ? "is-recording" : ""
            }`}
            onClick={() =>
              recStatus === "recording" ? stopRec() : void startRec()
            }
            disabled={recStatus === "starting"}
            aria-label={
              recStatus === "recording" ? "Dừng ghi âm" : "Bắt đầu ghi âm"
            }
          >
            {recStatus === "starting" ? (
              <Loader2 size={27} className="spin" />
            ) : (
              <Mic size={27} />
            )}
          </button>

          <span>
            {recStatus === "starting"
              ? "Đang xin quyền micro…"
              : recStatus === "recording"
              ? "Đang ghi âm · Nhấn để dừng"
              : recStatus === "ready"
              ? "Đã ghi âm xong"
              : recStatus === "error"
              ? "Cần cấp quyền micro để ghi âm"
              : "Nhấn để bắt đầu ghi âm"}
          </span>

          {recUrl && (
            <div className="replay-box">
              <span>Giọng đọc của bạn</span>
              <audio controls src={recUrl} />
              <button type="button" onClick={clearRec}>
                Ghi âm lại
              </button>
            </div>
          )}
        </div>
      </div>

      {isWhole ? (
        <div className="submission-actions listening-submission-actions">
          <button
            type="button"
            className="button button-outline"
            onClick={clearRec}
            disabled={recStatus === "recording" || !recUrl}
          >
            Làm lại
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={recStatus !== "ready"}
            onClick={handleSubmit}
          >
            Nộp bài <ArrowRight size={17} />
          </button>
        </div>
      ) : (
        <div className="study-actions">
          <button
            type="button"
            className="button button-outline"
            disabled={step === 0}
            onClick={() => {
              stopAudio();
              setPlayingSample(false);
              clearRec();
              setStep(step - 1);
            }}
          >
            Câu trước
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              stopAudio();
              setPlayingSample(false);
              clearRec();
              setStep(step + 1);
            }}
          >
            {step === sentences.length - 1
              ? "Shadowing cả bài"
              : "Câu tiếp theo"}{" "}
            <ArrowRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
