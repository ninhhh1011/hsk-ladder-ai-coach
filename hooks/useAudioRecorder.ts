"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface CompletedRecording {
  blob: Blob;
  url: string | null;
  durationSec: number;
  browserTranscript: string;
  usedSimulatedMic: boolean;
  hasVoiceActivity: boolean;
}

interface UseAudioRecorderOptions {
  maxDurationSec?: number;
  onRecordingComplete?: (recording: CompletedRecording) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_LEVELS = Array.from({ length: 14 }, () => 0.18);

export function useAudioRecorder({
  maxDurationSec = 15,
  onRecordingComplete,
}: UseAudioRecorderOptions = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [levels, setLevels] = useState<number[]>(DEFAULT_LEVELS);
  const [micPermission, setMicPermission] = useState<"prompt" | "granted" | "fallback">("prompt");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const chunksRef = useRef<BlobPart[]>([]);
  const transcriptRef = useRef<string>("");
  const peakLevelRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isRecordingRef = useRef(false);
  const onCompleteRef = useRef(onRecordingComplete);

  useEffect(() => {
    onCompleteRef.current = onRecordingComplete;
  }, [onRecordingComplete]);

  const cleanupStreams = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setLevels(DEFAULT_LEVELS);
  }, []);

  const stopRecording = useCallback(() => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);

    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      mediaRecorderRef.current = null;
      return;
    }

    // Simulated mic fallback completion (e.g., desktop without mic hardware)
    cleanupStreams();
    const emptyBlob = new Blob([], { type: "audio/webm" });
    onCompleteRef.current?.({
      blob: emptyBlob,
      url: null,
      durationSec: elapsed,
      browserTranscript: transcriptRef.current,
      usedSimulatedMic: true,
      hasVoiceActivity: false,
    });
  }, [cleanupStreams]);

  const startBrowserSpeechRecognition = useCallback(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const recognition = new SpeechRec();
      recognition.lang = "zh-CN";
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || "";
        }
        if (combined.trim()) {
          transcriptRef.current = combined.trim();
          setLiveTranscript(combined.trim());
        }
      };
      recognition.onerror = () => {};
      recognition.start();
      recognitionRef.current = recognition;
    } catch {
      // Optional enhancement only
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecordingRef.current) return;

    isRecordingRef.current = true;
    setIsRecording(true);
    setDurationSec(0);
    setLiveTranscript("");
    transcriptRef.current = "";
    peakLevelRef.current = 0;
    chunksRef.current = [];
    startTimeRef.current = Date.now();

    // Start 1s duration counter with auto-stop at maxDurationSec
    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setDurationSec(Math.min(maxDurationSec, elapsed));
      if (elapsed >= maxDurationSec) {
        stopRecording();
      }
    }, 250);

    startBrowserSpeechRecognition();

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("MediaDevices unavailable");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      if (!isRecordingRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      setMicPermission("granted");
      mediaStreamRef.current = stream;

      // Setup Web Audio API AudioContext & AnalyserNode
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.76;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateWaveform = () => {
        if (!isRecordingRef.current || !analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let maxBin = 0;
        for (let i = 0; i < dataArray.length; i++) {
          if (dataArray[i] > maxBin) maxBin = dataArray[i];
        }
        const normalizedPeak = maxBin / 255;
        if (normalizedPeak > peakLevelRef.current) {
          peakLevelRef.current = normalizedPeak;
        }
        const sampled = Array.from({ length: 14 }, (_, idx) => {
          const bin = dataArray[(idx + 1) % dataArray.length] || 0;
          return Math.max(0.16, Math.min(1, (bin / 255) * 1.35));
        });
        setLevels(sampled);
        rafRef.current = requestAnimationFrame(updateWaveform);
      };
      rafRef.current = requestAnimationFrame(updateWaveform);

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const audioUrl = blob.size > 0 ? URL.createObjectURL(blob) : null;
        if (audioUrl) {
          setLastAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return audioUrl;
          });
        }
        cleanupStreams();
        onCompleteRef.current?.({
          blob,
          url: audioUrl,
          durationSec: elapsed,
          browserTranscript: transcriptRef.current,
          usedSimulatedMic: false,
          hasVoiceActivity:
            peakLevelRef.current >= 0.08 || transcriptRef.current.trim().length > 0,
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start(150);
    } catch {
      // Graceful fallback when microphone permission is denied or device has no mic:
      // Animate realistic AudioContext-style wave levels so demo never crashes
      setMicPermission("fallback");
      const animateSimulatedLevels = () => {
        if (!isRecordingRef.current) return;
        const now = Date.now() / 130;
        const simulated = Array.from({ length: 14 }, (_, idx) => {
          const wave = Math.sin(now + idx * 0.65) * 0.32 + Math.cos(now * 1.4 - idx) * 0.22 + 0.5;
          return Math.max(0.2, Math.min(0.98, wave));
        });
        setLevels(simulated);
        rafRef.current = requestAnimationFrame(animateSimulatedLevels);
      };
      rafRef.current = requestAnimationFrame(animateSimulatedLevels);
    }
  }, [cleanupStreams, maxDurationSec, startBrowserSpeechRecognition, stopRecording]);

  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      cleanupStreams();
    };
  }, [cleanupStreams]);

  return {
    isRecording,
    durationSec,
    maxDurationSec,
    levels,
    micPermission,
    liveTranscript,
    lastAudioUrl,
    startRecording,
    stopRecording,
  };
}
