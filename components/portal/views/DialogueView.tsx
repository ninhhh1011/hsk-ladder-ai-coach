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
  Square,
  Volume2,
} from "lucide-react";
import type { DialoguePrompt } from "@/lib/portal";
import {
  getBlob,
  playAudio,
  saveBlob,
  stopAudio,
  studentActions,
  useStudent,
} from "@/lib/studentStore";
import { PinyinText } from "@/components/portal/PinyinText";

interface DialogueViewProps {
  lessonNo: number;
  prompts: DialoguePrompt[];
  onSubmitted: () => void;
  onExit: () => void;
}

interface ClipEntry {
  url: string;
  blob: Blob;
  transcript: string;
}

export function DialogueView({
  lessonNo,
  prompts,
  onSubmitted,
  onExit,
}: DialogueViewProps) {
  const student = useStudent();
  const submitted = student.submissions[`${lessonNo}:dialogue`];
  const [retake, setRetake] = useState(false);
  const [savedClips, setSavedClips] = useState<Record<number, string>>({});

  const [mode, setMode] = useState<"manual" | "auto">("manual");
  const [turn, setTurn] = useState(0);
  const [status, setStatus] = useState<
    "idle" | "asking" | "waiting" | "preparing" | "recording" | "answered" | "done" | "error"
  >("idle");
  const [clips, setClips] = useState<Record<number, ClipEntry>>({});
  const [liveText, setLiveText] = useState("");
  const [countdown, setCountdown] = useState(15);
  const [notice, setNotice] = useState("");
  const [playingQ, setPlayingQ] = useState(false);

  const sessionRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const urlsRef = useRef<string[]>([]);
  const srRef = useRef<{ stop: () => void } | null>(null);
  const transcriptRef = useRef("");
  const stoppingRef = useRef(false);

  useEffect(() => {
    let active = true;
    if (submitted) {
      Promise.all(
        prompts.map(async (_, idx) => {
          const blob = await getBlob(`dialogue-${lessonNo}-${idx}`);
          return blob ? [idx, URL.createObjectURL(blob)] : null;
        })
      ).then((entries) => {
        if (!active) return;
        const map: Record<number, string> = {};
        for (const e of entries) {
          if (e) map[e[0] as number] = e[1] as string;
        }
        setSavedClips(map);
      });
    }
    return () => {
      active = false;
      sessionRef.current++;
      if (recTimerRef.current) clearTimeout(recTimerRef.current);
      if (tickRef.current) clearInterval(tickRef.current);
      stopAudio();
      srRef.current?.stop();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [lessonNo, prompts, submitted]);

  function clearTimers() {
    if (recTimerRef.current) clearTimeout(recTimerRef.current);
    if (tickRef.current) clearInterval(tickRef.current);
    recTimerRef.current = null;
    tickRef.current = null;
  }

  function stopEverything() {
    sessionRef.current++;
    clearTimers();
    stopAudio();
    setPlayingQ(false);
    srRef.current?.stop();
    srRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    setStatus("idle");
    setNotice("");
    setCountdown(15);
  }

  function resetClips() {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
    setClips({});
  }

  function askQuestion(idx: number, onEnd?: () => void) {
    stopAudio();
    setPlayingQ(true);
    playAudio(prompts[idx].audio, prompts[idx].hanzi, () => {
      setPlayingQ(false);
      onEnd?.();
    });
  }

  async function recordTurn(idx: number, sessId: number, auto: boolean) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setStatus("error");
      setNotice("Trình duyệt không hỗ trợ ghi âm.");
      return;
    }
    setStatus("preparing");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessId !== sessionRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;
      const chunks: Blob[] = [];
      stoppingRef.current = false;
      transcriptRef.current = "";
      setLiveText("");

      const maxSec = auto ? 10 : 15;
      setCountdown(maxSec);

      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (sessId !== sessionRef.current) return;
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          urlsRef.current.push(url);
          setClips((prev) => ({
            ...prev,
            [idx]: { url, blob, transcript: transcriptRef.current },
          }));
        }
        if (auto) {
          if (idx === prompts.length - 1) {
            setStatus("done");
          } else {
            setStatus("answered");
            recTimerRef.current = setTimeout(() => runAutoStep(idx + 1, sessId), 1200);
          }
        } else {
          setStatus("answered");
        }
      };

      mr.start();
      setStatus("recording");
      const startedAt = Date.now();
      tickRef.current = setInterval(() => {
        setCountdown(Math.max(0, maxSec - Math.floor((Date.now() - startedAt) / 1000)));
      }, 200);
      recTimerRef.current = setTimeout(() => finishRecord(sessId), maxSec * 1000);

      if (auto) {
        const w = window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            interimResults: boolean;
            onresult: (ev: { results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            continuous: boolean;
            interimResults: boolean;
            onresult: (ev: { results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
        };
        const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (SR) {
          try {
            const sr = new SR();
            sr.lang = "zh-CN";
            sr.continuous = false;
            sr.interimResults = true;
            sr.onresult = (ev) => {
              const last = ev.results[ev.results.length - 1];
              const txt = last?.[0]?.transcript?.trim() || "";
              if (sessId === sessionRef.current) {
                transcriptRef.current = txt;
                setLiveText(txt);
                if (last?.isFinal && txt) finishRecord(sessId);
              }
            };
            sr.onerror = () => {};
            srRef.current = sr;
            sr.start();
          } catch {}
        }
      }
    } catch {
      if (sessId === sessionRef.current) {
        setStatus("error");
        setNotice("Không thể mở micro. Hãy kiểm tra quyền truy cập rồi thử lại.");
      }
    }
  }

  function finishRecord(sessId = sessionRef.current) {
    if (sessId !== sessionRef.current || stoppingRef.current) return;
    stoppingRef.current = true;
    clearTimers();
    srRef.current?.stop();
    srRef.current = null;
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    } else {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    }
  }

  function runAutoStep(idx: number, sessId: number) {
    if (sessId !== sessionRef.current) return;
    setTurn(idx);
    setLiveText("");
    transcriptRef.current = "";
    setCountdown(10);
    setStatus("asking");
    setNotice("");
    askQuestion(idx, () => {
      if (sessId !== sessionRef.current) return;
      setStatus("waiting");
      recTimerRef.current = setTimeout(() => void recordTurn(idx, sessId, true), 500);
    });
  }

  async function startAuto() {
    stopEverything();
    resetClips();
    const sessId = sessionRef.current;
    setStatus("preparing");
    setTurn(0);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((tr) => tr.stop());
      if (sessId === sessionRef.current) runAutoStep(0, sessId);
    } catch {
      if (sessId === sessionRef.current) {
        setStatus("error");
        setNotice("Hãy cấp quyền micro để dùng chế độ tự động.");
      }
    }
  }

  async function handleSubmit() {
    for (let i = 0; i < prompts.length; i++) {
      const c = clips[i];
      if (c) await saveBlob(`dialogue-${lessonNo}-${i}`, c.blob);
    }
    studentActions.submit(
      lessonNo,
      "dialogue",
      `Đã ghi âm ${prompts.length}/${prompts.length} lượt đối thoại`
    );
    studentActions.complete(lessonNo, "dialogue");
    setRetake(false);
    onSubmitted();
  }

  if (submitted && !retake) {
    return (
      <div className="focused-layout dialogue-flow">
        <div className="result-card">
          <span className="result-icon">
            <Check size={30} />
          </span>
          <span className="eyebrow">BÀI ĐỐI THOẠI</span>
          <h2>Đã nộp · Chờ chấm</h2>
          <p>Bạn đã hoàn thành {prompts.length} lượt ghi âm đối thoại.</p>
          {Object.keys(savedClips).length > 0 && (
            <div className="dialogue-clips">
              {prompts.map((p, i) => (
                <div key={p.id}>
                  <strong>Lượt {i + 1}</strong>
                  {savedClips[i] ? (
                    <audio controls src={savedClips[i]} />
                  ) : (
                    <small>Đã lưu bản ghi</small>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="submission-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                resetClips();
                setTurn(0);
                setStatus("idle");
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

  const currentClip = clips[turn];
  const allRecorded = prompts.every((_, i) => !!clips[i]);

  return (
    <div className="focused-layout dialogue-flow">
      {status !== "done" && (
        <div className="mode-switch" role="group" aria-label="Chế độ đối thoại">
          <button
            type="button"
            className={mode === "manual" ? "selected" : ""}
            onClick={() => {
              stopEverything();
              resetClips();
              setMode("manual");
              setTurn(0);
              setLiveText("");
            }}
          >
            Tự luyện
          </button>
          <button
            type="button"
            className={mode === "auto" ? "selected" : ""}
            onClick={() => {
              stopEverything();
              resetClips();
              setMode("auto");
              setTurn(0);
              setLiveText("");
            }}
          >
            <AudioLines size={16} /> Tự động chạy
          </button>
        </div>
      )}

      {status !== "done" && mode === "auto" && (
        <div className="auto-intro">
          <strong>Hỏi → chờ 0,5 giây → ghi âm → nhận diện</strong>
          <p>Mỗi lượt ghi âm tối đa 10 giây.</p>
        </div>
      )}

      {status === "done" ? (
        <div className="result-card">
          <span className="result-icon">
            <Check size={30} />
          </span>
          <h2>Kiểm tra trước khi nộp</h2>
          <p>
            Bạn đã ghi âm {Object.keys(clips).length}/{prompts.length} lượt. Nghe
            lại từng câu, sau đó nộp bài.
          </p>
          <div className="dialogue-clips">
            {prompts.map((p, i) => (
              <div key={p.id}>
                <strong>Lượt {i + 1}</strong>
                {clips[i] ? (
                  <>
                    <audio controls src={clips[i].url} />
                    {clips[i].transcript && (
                      <small>Nhận diện: {clips[i].transcript}</small>
                    )}
                  </>
                ) : (
                  <small>Chưa có bản ghi</small>
                )}
              </div>
            ))}
          </div>
          <div className="submission-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                stopEverything();
                resetClips();
                setTurn(0);
                setLiveText("");
              }}
            >
              Làm lại
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={!allRecorded}
              onClick={handleSubmit}
            >
              Nộp bài <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="study-counter">
            <span>
              LƯỢT HỘI THOẠI {turn + 1} / {prompts.length}
            </span>
            <span>
              {mode === "auto" ? "Chế độ tự động" : "Nghe và trả lời"}
            </span>
          </div>
          <div className="bar">
            <span
              style={{ width: `${((turn + 1) / prompts.length) * 100}%` }}
            />
          </div>

          <div className="learning-card dialogue-card">
            <span className="small-tag">LUYỆN ĐỐI THOẠI</span>
            <div className="dialogue-bubble">
              <span className="speaker-avatar">問</span>
              <div>
                <small>CÂU HỎI</small>
                <PinyinText text={prompts[turn].hanzi} />
                {prompts[turn].vi && (
                  <p className="translation-text">{prompts[turn].vi}</p>
                )}
                <button
                  type="button"
                  disabled={status === "recording" || status === "asking"}
                  onClick={() => {
                    if (playingQ) {
                      stopAudio();
                      setPlayingQ(false);
                    } else {
                      askQuestion(turn);
                    }
                  }}
                >
                  {playingQ ? <Pause size={16} /> : <Volume2 size={16} />}{" "}
                  {playingQ ? "Tạm dừng" : "Nghe câu hỏi"}
                </button>
              </div>
            </div>

            <div className="dialogue-reply">
              <span className="speaker-avatar mine">B</span>
              <div>
                <strong>Câu trả lời của bạn</strong>
                <p>
                  {status === "asking"
                    ? "Đang phát câu hỏi…"
                    : status === "waiting"
                    ? "Sẽ ghi âm sau 0,5 giây…"
                    : status === "recording"
                    ? `Đang ghi âm · còn ${countdown} giây`
                    : status === "preparing"
                    ? "Đang chuẩn bị micro…"
                    : "Trả lời bằng tiếng Trung."}
                </p>

                {mode === "manual" && (
                  <button
                    type="button"
                    className={`dialogue-record ${
                      status === "recording" ? "is-recording" : ""
                    }`}
                    disabled={status === "preparing" || status === "asking"}
                    onClick={() =>
                      status === "recording"
                        ? finishRecord()
                        : void recordTurn(turn, sessionRef.current, false)
                    }
                  >
                    {status === "preparing" ? (
                      <Loader2 size={18} className="spin" />
                    ) : (
                      <Mic size={18} />
                    )}{" "}
                    {status === "recording"
                      ? "Dừng ghi âm"
                      : status === "preparing"
                      ? "Đang xin quyền micro…"
                      : currentClip
                      ? "Ghi âm lại"
                      : "Bắt đầu ghi âm"}
                  </button>
                )}

                {mode === "auto" && status === "recording" && (
                  <button
                    type="button"
                    className="dialogue-record is-recording"
                    onClick={() => finishRecord()}
                  >
                    <Square size={16} /> Kết thúc câu trả lời
                  </button>
                )}

                {(liveText || currentClip?.transcript) && (
                  <p className="recognized-text">
                    Nhận diện: {liveText || currentClip?.transcript}
                  </p>
                )}

                {currentClip && <audio controls src={currentClip.url} />}
              </div>
            </div>
          </div>

          {notice && (
            <p className="auto-message" role={status === "error" ? "alert" : "status"}>
              {notice}
            </p>
          )}

          {mode === "auto" ? (
            <div className="study-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={stopEverything}
                disabled={status === "idle" || status === "error"}
              >
                Dừng chế độ tự động
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => void startAuto()}
                disabled={
                  status === "asking" ||
                  status === "waiting" ||
                  status === "recording" ||
                  status === "preparing"
                }
              >
                {status === "preparing" ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <Play size={16} />
                )}{" "}
                {status === "preparing"
                  ? "Đang xin quyền micro…"
                  : status === "error"
                  ? "Thử lại"
                  : status === "idle"
                  ? "Bắt đầu"
                  : "Chạy lại"}
              </button>
            </div>
          ) : (
            <div className="study-actions">
              <button
                type="button"
                className="button button-outline"
                disabled={status === "asking" || status === "recording"}
                onClick={() => {
                  setTurn(0);
                  setStatus("asking");
                  askQuestion(0, () => setStatus("idle"));
                }}
              >
                <Play size={16} /> Bắt đầu
              </button>
              <button
                type="button"
                className="button button-outline"
                disabled={turn === 0 || status === "recording"}
                onClick={() => {
                  setTurn(turn - 1);
                  setStatus("idle");
                }}
              >
                Lượt trước
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={!currentClip || status === "recording"}
                onClick={() => {
                  if (turn === prompts.length - 1) {
                    setStatus("done");
                  } else {
                    const next = turn + 1;
                    setTurn(next);
                    setStatus("asking");
                    askQuestion(next, () => setStatus("idle"));
                  }
                }}
              >
                {turn === prompts.length - 1
                  ? "Kiểm tra bài làm"
                  : "Lượt tiếp theo"}{" "}
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
