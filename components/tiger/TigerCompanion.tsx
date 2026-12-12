"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Volume2, Mic, Award } from "lucide-react";

export type MascotState = "idle" | "speaking" | "listening" | "thinking";

interface TigerCompanionProps {
  state: MascotState;
  audioLevels?: number[];
  latestScore?: number | null;
  celebrationKey?: number;
  onReplayGreeting?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
}

export default function TigerCompanion({
  state,
  audioLevels,
  latestScore,
  celebrationKey = 0,
  onReplayGreeting,
}: TigerCompanionProps) {
  const [videoError, setVideoError] = useState(false);
  const [showScoreBadge, setShowScoreBadge] = useState(false);
  const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<MascotState>(state);
  const levelsRef = useRef<number[] | undefined>(audioLevels);
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    levelsRef.current = audioLevels;
  }, [audioLevels]);

  // Trigger golden celebration burst around halo whenever a new turn score arrives
  useEffect(() => {
    if (!celebrationKey || !latestScore) return;
    setShowScoreBadge(true);

    const canvas = canvasRef.current;
    const cx = (canvas?.clientWidth || 320) / 2;
    const cy = (canvas?.clientHeight || 320) * 0.48;
    const palette = ["#F15A24", "#FFB627", "#10B981", "#FF7849"];

    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.2;
      const speed = 1.1 + Math.random() * 1.8;
      particlesRef.current.push({
        x: cx + Math.cos(angle) * 96,
        y: cy + Math.sin(angle) * 96,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.35,
        size: 2.2 + Math.random() * 2.6,
        alpha: 0.95,
        decay: 0.016 + Math.random() * 0.012,
        color: palette[i % palette.length],
      });
    }

    const timer = setTimeout(() => setShowScoreBadge(false), 2400);
    return () => clearTimeout(timer);
  }, [celebrationKey, latestScore]);

  // 60FPS Harmonic AI Voice Halo & Studio Stage Pedestal Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const render = () => {
      rafId = requestAnimationFrame(render);
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      ctx.clearRect(0, 0, w, h);

      const mode = stateRef.current;
      const lvls = levelsRef.current;
      const avgMic =
        lvls && lvls.length > 0
          ? lvls.reduce((acc, v) => acc + v, 0) / lvls.length
          : 0.22;

      phase += mode === "speaking" ? 0.065 : mode === "listening" ? 0.05 : 0.018;

      const cx = w / 2;
      const cy = h * 0.47;
      const baseRadius = Math.min(w, h) * 0.355; // Orbits cleanly outside Tiểu Hổ's silhouette

      // 1) Outer Soft Ambient Halo Glow
      const outerGlow = ctx.createRadialGradient(
        cx,
        cy,
        baseRadius * 0.85,
        cx,
        cy,
        baseRadius * 1.48
      );
      if (mode === "speaking") {
        outerGlow.addColorStop(0, "rgba(241, 90, 36, 0.20)");
        outerGlow.addColorStop(0.55, "rgba(255, 166, 77, 0.11)");
        outerGlow.addColorStop(1, "rgba(251, 242, 228, 0)");
      } else if (mode === "listening") {
        const boost = Math.min(0.32, 0.14 + avgMic * 0.24);
        outerGlow.addColorStop(0, `rgba(16, 185, 129, ${boost})`);
        outerGlow.addColorStop(0.55, "rgba(52, 211, 153, 0.10)");
        outerGlow.addColorStop(1, "rgba(251, 242, 228, 0)");
      } else if (mode === "thinking") {
        outerGlow.addColorStop(0, "rgba(245, 158, 11, 0.20)");
        outerGlow.addColorStop(1, "rgba(251, 242, 228, 0)");
      } else {
        outerGlow.addColorStop(0, "rgba(232, 107, 77, 0.08)");
        outerGlow.addColorStop(1, "rgba(251, 242, 228, 0)");
      }
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // 2) Dual Liquid Harmonic Voice Ribbons (Siri / AI Orb style around Tiểu Hổ)
      const drawHarmonicRing = (
        radiusOffset: number,
        amp: number,
        freq1: number,
        freq2: number,
        strokeStyle: string,
        lineWidth: number
      ) => {
        ctx.beginPath();
        const steps = 96;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const wave =
            Math.sin(a * freq1 + phase * 1.4) * amp +
            Math.cos(a * freq2 - phase * 1.1) * (amp * 0.65);
          const r = baseRadius + radiusOffset + wave;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      if (mode === "speaking") {
        drawHarmonicRing(2, 6.5, 5, 3, "rgba(241, 90, 36, 0.45)", 2.2);
        drawHarmonicRing(8, 8.5, 4, 6, "rgba(255, 162, 66, 0.34)", 1.6);
      } else if (mode === "listening") {
        const dynAmp = 3 + avgMic * 13;
        drawHarmonicRing(2, dynAmp, 5, 4, "rgba(16, 185, 129, 0.50)", 2.2);
        drawHarmonicRing(8, dynAmp * 0.8, 3, 7, "rgba(52, 211, 153, 0.34)", 1.5);
      } else if (mode === "thinking") {
        // Sleek rotating orbital sweep arc
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(phase * 1.8);
        const grad = ctx.createLinearGradient(-baseRadius, 0, baseRadius, 0);
        grad.addColorStop(0, "rgba(245, 158, 11, 0.05)");
        grad.addColorStop(0.5, "rgba(232, 107, 77, 0.55)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0.05)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius + 4, 0, Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
      } else {
        drawHarmonicRing(2, 2.0, 3, 2, "rgba(232, 107, 77, 0.16)", 1.3);
      }

      // 3) 56-Bar 360° Radial Frequency Equalizer Crown
      const barCount = 56;
      ctx.lineCap = "round";
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
        // Taper bars near the bottom feet area (around Math.PI/2) so floor pedestal stays super clean
        const bottomMask = 1 - Math.max(0, Math.sin(angle) - 0.55) * 1.9;
        if (bottomMask <= 0.08) continue;

        let barLen = 3.5;
        if (mode === "speaking") {
          const synth =
            Math.abs(Math.sin(phase * 1.9 + i * 0.42)) * 0.65 +
            Math.abs(Math.cos(phase * 1.3 - i * 0.27)) * 0.35;
          barLen = (5 + synth * 18) * bottomMask;
          ctx.strokeStyle =
            i % 2 === 0 ? "rgba(241, 90, 36, 0.72)" : "rgba(255, 156, 64, 0.62)";
        } else if (mode === "listening") {
          const bin = lvls && lvls.length > 0 ? lvls[i % lvls.length] : 0.22;
          const ripple = Math.abs(Math.sin(phase * 1.5 + i * 0.35)) * 0.25;
          barLen = (4 + (bin * 22 + ripple * 8)) * bottomMask;
          ctx.strokeStyle =
            i % 2 === 0 ? "rgba(16, 185, 129, 0.75)" : "rgba(52, 211, 153, 0.60)";
        } else {
          barLen = (2.5 + Math.sin(phase + i * 0.3) * 1.2) * bottomMask;
          ctx.strokeStyle = "rgba(224, 185, 154, 0.42)";
        }

        const rInner = baseRadius + 10;
        const rOuter = rInner + barLen;
        ctx.lineWidth = mode === "idle" ? 1.8 : 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
        ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
        ctx.stroke();
      }

      // 4) 3D Perspective Holographic Floor Stage Pedestal under Tiểu Hổ's feet
      const floorY = h * 0.875;
      const pulse =
        mode === "speaking"
          ? Math.sin(phase * 1.6) * 5
          : mode === "listening"
          ? avgMic * 14
          : Math.sin(phase * 0.8) * 2;

      const stageColor =
        mode === "listening"
          ? "16, 185, 129"
          : mode === "thinking"
          ? "245, 158, 11"
          : "232, 107, 77";

      ctx.beginPath();
      ctx.ellipse(cx, floorY, 74 + pulse, 13 + pulse * 0.22, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${stageColor}, ${mode === "idle" ? 0.22 : 0.48})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, floorY, 96 + pulse * 1.35, 17 + pulse * 0.28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${stageColor}, ${mode === "idle" ? 0.11 : 0.26})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Ambient rising firefly particles during active speech / celebration
      if (
        (mode === "speaking" || mode === "listening") &&
        particlesRef.current.length < 18 &&
        Math.random() < 0.28
      ) {
        const a = Math.random() * Math.PI * 2;
        particlesRef.current.push({
          x: cx + Math.cos(a) * (baseRadius + 8),
          y: cy + Math.sin(a) * (baseRadius + 8),
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.45 - Math.random() * 0.55,
          size: 1.6 + Math.random() * 2.0,
          alpha: 0.75,
          decay: 0.012,
          color: mode === "listening" ? "#10B981" : "#F15A24",
        });
      }

      // Update & draw particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5) Clean warm studio core mask behind Tiểu Hổ's fur so blend-multiply stays 100% crisp
      const coreMask = ctx.createRadialGradient(
        cx,
        cy + 4,
        baseRadius * 0.72,
        cx,
        cy + 4,
        baseRadius * 0.98
      );
      coreMask.addColorStop(0, "#FBF2E4");
      coreMask.addColorStop(0.82, "#FBF2E4");
      coreMask.addColorStop(1, "rgba(251, 242, 228, 0)");
      ctx.fillStyle = coreMask;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, baseRadius * 0.98, 0, Math.PI * 2);
      ctx.fill();
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const isSpeaking = state === "speaking";
  const isListening = state === "listening";
  const isThinking = state === "thinking";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpotlight({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <div
      onClick={onReplayGreeting}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpotlight((s) => ({ ...s, active: false }))}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onReplayGreeting?.();
        }
      }}
      title="Nhấn vào Tiểu Hổ để nghe lại câu thoại"
      className={`group relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border bg-[#FBF2E4] px-4 pb-4 pt-11 shadow-inner transition-all duration-300 cursor-pointer select-none min-h-[305px] sm:min-h-[330px] ${
        isSpeaking
          ? "border-[#E86B4D]/70 ring-4 ring-[#E86B4D]/15"
          : isListening
          ? "border-[#10B981]/70 ring-4 ring-[#10B981]/15"
          : "border-[#F2DFCE] hover:border-[#E86B4D]/50"
      }`}
    >
      {/* Interactive Mouse-Tracked Glass Studio Spotlight Sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
        style={{
          opacity: spotlight.active ? 1 : 0,
          background: `radial-gradient(220px circle at ${spotlight.x}% ${spotlight.y}%, rgba(255,255,255,0.38), transparent 70%)`,
        }}
      />

      {/* 60FPS Harmonic AI Voice Halo & Pedestal Stage Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      />

      {/* Top-left Instant Score Celebration Pill */}
      {showScoreBadge && latestScore && (
        <div className="pointer-events-none absolute left-3 top-3 z-30 animate-bounce">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[#059669] shadow-md ring-1 ring-[#10B981]/30 backdrop-blur-md">
            <Award className="h-3.5 w-3.5 text-[#F15A24]" />
            <span>{latestScore}% Xuất sắc!</span>
          </span>
        </div>
      )}

      {/* Top-right Glassmorphic Live Status Pill */}
      <div className="absolute right-3 top-3 z-30">
        {isSpeaking ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#D94E28] shadow-sm ring-1 ring-[#E86B4D]/35 backdrop-blur-md">
            <Volume2 className="h-3.5 w-3.5 animate-pulse text-[#F15A24]" />
            Tiểu Hổ đang nói...
          </span>
        ) : isListening ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#047857] shadow-sm ring-1 ring-[#10B981]/35 backdrop-blur-md">
            <Mic className="h-3.5 w-3.5 animate-pulse text-[#10B981]" />
            Đang nghe giọng bạn...
          </span>
        ) : isThinking ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#B45309] shadow-sm ring-1 ring-amber-400/40 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 animate-spin text-[#D97706]" />
            AI đang chấm điểm...
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-[#7C5C48] shadow-sm ring-1 ring-[#EAD8C8] backdrop-blur-md transition group-hover:bg-[#FFF2EB] group-hover:text-[#E86B4D]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#10B981]" />
            Chạm để nghe mẫu
          </span>
        )}
      </div>

      {/* Continuously looping 3D Tiểu Hổ Video */}
      <div className="relative z-10 h-56 w-56 sm:h-60 sm:w-60 overflow-hidden rounded-2xl bg-[#FBF2E4] shadow-sm">
        {!videoError ? (
          <video
            src="/videos/tiger-speaking.mp4"
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideoError(true)}
            className="h-full w-full object-contain object-center"
          />
        ) : (
          <img
            src="/tiger-3d.jpg"
            alt="Linh vật Tiểu Hổ AI Coach"
            className="h-full w-full object-contain mix-blend-multiply"
          />
        )}
      </div>
    </div>
  );
}
