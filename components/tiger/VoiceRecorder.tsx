"use client";

import React, { useRef, useState } from "react";
import { Mic, Square, MessageSquareText, Send, Loader2 } from "lucide-react";
import Waveform from "./Waveform";

interface VoiceRecorderProps {
  isRecording: boolean;
  isProcessing: boolean;
  durationSec: number;
  maxDurationSec: number;
  levels: number[];
  liveTranscript?: string;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onSubmitTextFallback?: (text: string) => void;
  onScrollToHints?: () => void;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export default function VoiceRecorder({
  isRecording,
  isProcessing,
  durationSec,
  maxDurationSec,
  levels,
  liveTranscript,
  onStartRecording,
  onStopRecording,
  onSubmitTextFallback,
  onScrollToHints,
}: VoiceRecorderProps) {
  const pointerDownTimeRef = useRef<number>(0);
  const holdModeRef = useRef<boolean>(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [manualText, setManualText] = useState("");

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isProcessing) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);

    if (!isRecording) {
      pointerDownTimeRef.current = Date.now();
      holdModeRef.current = true;
      onStartRecording();
    } else {
      // Second tap in click-to-record mode stops recording
      holdModeRef.current = false;
      onStopRecording();
    }
  };

  const handlePointerUp = () => {
    if (!isRecording || !holdModeRef.current) return;
    const heldMs = Date.now() - pointerDownTimeRef.current;
    // If user held >= 350ms, treat as "Hold to Speak" and release to send.
    // If quick click < 350ms, keep recording in "Click to Record" mode until clicked again!
    if (heldMs >= 350) {
      holdModeRef.current = false;
      onStopRecording();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim() || isProcessing) return;
    onSubmitTextFallback?.(manualText.trim());
    setManualText("");
    setShowTextInput(false);
  };

  return (
    <div className="mt-4 rounded-2xl border border-[#F0E2D6] bg-gradient-to-b from-[#FFFDFB] to-[#FFF6EE] px-4 py-3 shadow-sm">
      {/* Live browser transcript preview while holding mic */}
      {isRecording && liveTranscript && (
        <div className="mb-2.5 flex items-center justify-center">
          <span className="rounded-full bg-[#FFF2EB] px-3.5 py-1 text-xs font-medium text-[#E86B4D] ring-1 ring-[#E86B4D]/25">
            Đang nhận diện: &ldquo;{liveTranscript}&rdquo;
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Timer 0:00 / 0:15 */}
        <div className="flex items-center">
          <div
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
              isRecording
                ? "bg-[#FDE8E1] text-[#D94E28] ring-1 ring-[#E86B4D]/35"
                : "bg-[#FAF6F0] text-slate-600 ring-1 ring-[#E8DDD2]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isRecording ? "animate-ping bg-[#F15A24]" : isProcessing ? "animate-pulse bg-amber-500" : "bg-slate-400"
              }`}
            />
            <span>
              {formatSeconds(durationSec)} / {formatSeconds(maxDurationSec)}
            </span>
          </div>
        </div>

        {/* Center: Left Waveform + Compact Coral Mic Button + Right Waveform */}
        <div className="flex items-center justify-center gap-2.5 sm:gap-3.5">
          <Waveform
            variant="recorder"
            bars={6}
            active={isRecording}
            levels={levels}
            className="hidden sm:inline-flex"
          />

          <div className="relative">
            {isRecording && (
              <span className="pointer-events-none absolute -inset-1.5 rounded-full bg-[#F15A24]/25 animate-ping" />
            )}
            <div className="rounded-full bg-[#FDE4DA] p-1 shadow-inner">
              <button
                type="button"
                disabled={isProcessing}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                className={`relative flex items-center justify-center gap-2.5 rounded-full px-5 py-2.5 text-white shadow-coral transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-[#E86B4D]/30 ${
                  isProcessing
                    ? "cursor-wait bg-slate-400 shadow-none"
                    : isRecording
                    ? "scale-[1.03] bg-gradient-to-r from-[#F15A24] to-[#D9461F]"
                    : "bg-gradient-to-r from-[#E86B4D] to-[#F15A24] hover:brightness-105 active:scale-[0.98]"
                }`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : isRecording ? (
                    <Square className="h-3.5 w-3.5 fill-white text-white" />
                  ) : (
                    <Mic className="h-4 w-4 text-white" />
                  )}
                </span>

                <span className="whitespace-nowrap text-sm font-bold tracking-wide">
                  {isProcessing
                    ? "Đang phân tích..."
                    : isRecording
                    ? "Thả hoặc nhấn để gửi"
                    : "Nhấn giữ để nói"}
                </span>
              </button>
            </div>
          </div>

          <Waveform
            variant="recorder"
            bars={6}
            active={isRecording}
            levels={levels}
            className="hidden sm:inline-flex"
          />
        </div>

        {/* Right: Compact keyboard fallback toggle */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowTextInput((v) => !v)}
            title="Nhập chữ tiếng Trung nếu không tiện bật micro"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showTextInput
                ? "border-[#E86B4D] bg-[#FFF2EB] text-[#E86B4D]"
                : "border-[#E8DDD2] bg-white text-slate-600 hover:border-[#E86B4D]/50 hover:text-[#1E293B]"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>Gõ chữ</span>
          </button>
        </div>
      </div>

      {/* Optional keyboard input fallback bar */}
      {showTextInput && (
        <form onSubmit={handleManualSubmit} className="mt-3 flex items-center gap-2 border-t border-[#EFE2D6] pt-3">
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Nhập câu tiếng Trung (VD: 我姓阮，我是老师。)..."
            className="flex-1 rounded-xl border border-[#E5D5C6] bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#E86B4D] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!manualText.trim() || isProcessing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E86B4D] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#F15A24] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Gửi
          </button>
        </form>
      )}
    </div>
  );
}
