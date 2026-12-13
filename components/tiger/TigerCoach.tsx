"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Lightbulb,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import TigerCompanion, { MascotState } from "@/components/tiger/TigerCompanion";
import Waveform from "@/components/tiger/Waveform";
import VocabularyChecklist from "@/components/tiger/VocabularyChecklist";
import VoiceRecorder from "@/components/tiger/VoiceRecorder";
import { CompletedRecording, useAudioRecorder } from "@/hooks/useAudioRecorder";
import {
  ChatApiResponse,
  INITIAL_MET_WORDS,
  SmartHint,
  TOTAL_SCRIPT_TURNS,
  WeakWordItem,
} from "@/lib/lessonData";
import {
  buildHintPinyinMap,
  detectLessonTargetWords,
  getTigerConfigForLesson,
} from "@/lib/tigerScripts";
import { LESSONS } from "@/lib/portal";

const normalizeZh = (s: string) => s.replace(/[\s。！？，、,.!?]/g, "").trim();

const LOCAL_AUDIO_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const l of LESSONS) {
    for (const v of l.vocab) {
      if (v.audio) map[normalizeZh(v.hanzi)] = v.audio;
    }
    for (const t of l.texts) {
      if (t.audio) map[normalizeZh(t.hanzi)] = t.audio;
      for (const s of t.sentences) {
        if (s.audio) map[normalizeZh(s.hanzi)] = s.audio;
      }
    }
  }
  return map;
})();

interface TranscriptEntry {
  id: string;
  role: "ai" | "user";
  hanzi: string;
  pinyin: string;
  vi?: string;
  score?: number;
  weakWords?: WeakWordItem[];
}

interface SttResponsePayload {
  text?: string;
  pinyin?: string;
  pronunciation_score?: number;
  tone_score?: number;
  fluency_score?: number;
  grammar_correct?: boolean;
  comment?: string;
  coach_tip?: string;
  weak_words?: WeakWordItem[];
  target_words_met?: string[];
}

const FULL_SCRIPT_LINES = [
  { speaker: "AI", hz: "你好！", py: "Nǐ hǎo!", vi: "Xin chào!" },
  { speaker: "你", hz: "你好！", py: "Nǐ hǎo!", vi: "Xin chào!" },
  { speaker: "AI", hz: "你叫什么名字？", py: "Nǐ jiào shénme míngzi?", vi: "Bạn tên là gì?" },
  { speaker: "你", hz: "我叫王明。你呢？", py: "Wǒ jiào Wáng Míng. Nǐ ne?", vi: "Tôi tên là Vương Minh. Còn bạn?" },
  { speaker: "AI", hz: "我叫小智。", py: "Wǒ jiào Xiǎo Zhì.", vi: "Tôi tên là Tiểu Trí." },
  { speaker: "AI", hz: "你是老师吗？", py: "Nǐ shì lǎoshī ma?", vi: "Bạn là giáo viên à?" },
  { speaker: "你", hz: "不是，我是学生。你是学生吗？", py: "Bú shì, wǒ shì xuésheng. Nǐ shì xuésheng ma?", vi: "Không phải, tôi là học sinh. Bạn là học sinh à?" },
  { speaker: "AI", hz: "我不是学生，我是AI。", py: "Wǒ bú shì xuésheng, wǒ shì AI.", vi: "Tôi không phải học sinh, tôi là AI." },
  { speaker: "AI", hz: "你是中国人吗？", py: "Nǐ shì Zhōngguó rén ma?", vi: "Bạn là người Trung Quốc à?" },
  { speaker: "你", hz: "不是，我是越南人。", py: "Bú shì, wǒ shì Yuènán rén.", vi: "Không phải, tôi là người Việt Nam." },
  { speaker: "AI", hz: "认识你很高兴！", py: "Rènshi nǐ hěn gāoxìng!", vi: "Rất vui được làm quen với bạn!" },
  { speaker: "你", hz: "我也很高兴。再见！", py: "Wǒ yě hěn gāoxìng. Zàijiàn!", vi: "Tôi cũng rất vui. Tạm biệt!" },
  { speaker: "AI", hz: "再见！", py: "Zàijiàn!", vi: "Tạm biệt!" },
];

function getScoreBadgeLabel(score: number): string {
  if (score >= 90) return "Xuất sắc";
  if (score >= 80) return "Tốt";
  return "Khá";
}

function formatAudioClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export interface TigerCoachProps {
  lessonNo?: number;
  embedded?: boolean;
  onComplete?: (res: {
    score: number;
    wordsMet: number;
    wordsTotal: number;
    turns: number;
  }) => void;
}

export default function TigerCoach({
  lessonNo = 2,
  embedded = false,
  onComplete,
}: TigerCoachProps = {}) {
  const lessonCfg = React.useMemo(() => getTigerConfigForLesson(lessonNo), [lessonNo]);
  const firstStep = lessonCfg.script[0];
  const initialAiMessage = React.useMemo(
    () => ({
      hanzi: firstStep.aiHanzi,
      pinyin: firstStep.aiPinyin,
      vi: firstStep.aiVi,
      durationSec: 2,
    }),
    [firstStep]
  );
  const initialSmartHints = firstStep.smartHints;
  const initialStudentTurn = React.useMemo(
    () => ({
      hanzi: `Hãy bấm giữ micro bên dưới để nói “${firstStep.expectedUserHanzi}”`,
      pinyin: `${firstStep.expectedUserPinyin} — ${firstStep.expectedUserVi}`,
      score: 95,
      toneScore: 93,
      fluencyScore: 91,
      grammarCorrect: true,
      comment: "Tiểu Hổ vừa mở lời! Hãy nhấn giữ micro và đáp lại nhé.",
      coachTip: firstStep.coachTip,
      weakWords: [] as WeakWordItem[],
      hasSpoken: false,
    }),
    [firstStep]
  );
  const targetVocab = lessonCfg.targetVocabulary;
  const pinyinLookup = React.useMemo(() => buildHintPinyinMap(lessonNo), [lessonNo]);
  const fullScriptLines = React.useMemo(
    () =>
      lessonCfg.script.flatMap((s) =>
        s.isFinished
          ? [{ speaker: "AI", hz: s.aiHanzi, py: s.aiPinyin, vi: s.aiVi }]
          : [
              { speaker: "AI", hz: s.aiHanzi, py: s.aiPinyin, vi: s.aiVi },
              {
                speaker: "Bạn",
                hz: s.expectedUserHanzi,
                py: s.expectedUserPinyin,
                vi: s.expectedUserVi,
              },
            ]
      ),
    [lessonCfg]
  );

  // Starts at Turn 0/5 with AI speaking the first scripted line
  const [completedTurns, setCompletedTurns] = useState<number>(0);
  const [aiMessage, setAiMessage] = useState(initialAiMessage);
  const [studentTurn, setStudentTurn] = useState(initialStudentTurn);
  const [smartHints, setSmartHints] = useState<SmartHint[]>(initialSmartHints);
  const [metWords, setMetWords] = useState<string[]>(INITIAL_MET_WORDS);
  const [selectedHintHz, setSelectedHintHz] = useState<string>(initialSmartHints[0].hz);

  const [transcriptHistory, setTranscriptHistory] = useState<TranscriptEntry[]>([
    {
      id: "init-ai-0",
      role: "ai",
      hanzi: initialAiMessage.hanzi,
      pinyin: initialAiMessage.pinyin,
      vi: initialAiMessage.vi,
    },
  ]);

  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1.0 | 0.75>(1.0);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [aiAudioElapsed, setAiAudioElapsed] = useState(initialAiMessage.durationSec);
  const [isProcessingTurn, setIsProcessingTurn] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const previousTurnSnapshotRef = useRef({
    completedTurns: 0,
    aiMessage: initialAiMessage,
    studentTurn: initialStudentTurn,
    smartHints: initialSmartHints,
    metWords: INITIAL_MET_WORDS,
  });

  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const speechTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speechSafetyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintsSectionRef = useRef<HTMLDivElement | null>(null);
  const ttsBlobCacheRef = useRef<Map<string, string>>(new Map());
  const ttsInFlightRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
  }, []);

  useEffect(() => {
    if (!toastNotice) return;
    const t = setTimeout(() => setToastNotice(null), 3200);
    return () => clearTimeout(t);
  }, [toastNotice]);

  const stopAllAudio = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (speechTimerRef.current) {
      clearInterval(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (speechSafetyTimeoutRef.current) {
      clearTimeout(speechSafetyTimeoutRef.current);
      speechSafetyTimeoutRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsAiSpeaking(false);
  }, []);

  useEffect(() => {
    return () => stopAllAudio();
  }, [stopAllAudio]);

  const resolveTtsAudioUrl = useCallback((text: string): Promise<string | null> => {
    const clean = text.trim();
    if (!clean) return Promise.resolve(null);
    const localUrl = LOCAL_AUDIO_MAP[normalizeZh(clean)];
    if (localUrl) return Promise.resolve(localUrl);
    const cached = ttsBlobCacheRef.current.get(clean);
    if (cached) return Promise.resolve(cached);
    const existing = ttsInFlightRef.current.get(clean);
    if (existing) return existing;

    const p = (async () => {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, speed: 1.0 }),
        });
        const contentType = res.headers.get("Content-Type") || "";
        if (res.ok && contentType.includes("audio/")) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          ttsBlobCacheRef.current.set(clean, url);
          return url;
        }
      } catch {}
      return null;
    })().finally(() => {
      ttsInFlightRef.current.delete(clean);
    });

    ttsInFlightRef.current.set(clean, p);
    return p;
  }, []);

  const prefetchChineseTts = useCallback(
    (text: string) => {
      void resolveTtsAudioUrl(text);
    },
    [resolveTtsAudioUrl]
  );

  // Prefetch smart hints & current AI line whenever they update
  useEffect(() => {
    prefetchChineseTts(aiMessage.hanzi);
    smartHints.forEach((h) => prefetchChineseTts(h.hz));
  }, [aiMessage.hanzi, prefetchChineseTts, smartHints]);

  const playChineseTts = useCallback(
    async (text: string, speed: 1.0 | 0.75 = playbackSpeed, animateMascot = true) => {
      stopAllAudio();

      const estimatedSec = Math.max(2, Math.round((text.length * 0.24) / speed));

      if (isMuted) {
        if (animateMascot) {
          setIsAiSpeaking(true);
          speechSafetyTimeoutRef.current = setTimeout(() => {
            setIsAiSpeaking(false);
          }, 1600);
        }
        return;
      }

      if (animateMascot) {
        setAiAudioElapsed(0);
      }

      try {
        const audioUrl = await resolveTtsAudioUrl(text);
        if (audioUrl) {
          const audio = new Audio(audioUrl);
          audio.playbackRate = speed;
          audioPlayerRef.current = audio;

          audio.onplay = () => {
            if (animateMascot) setIsAiSpeaking(true);
          };
          audio.ontimeupdate = () => {
            if (animateMascot) {
              setAiAudioElapsed(Math.max(1, Math.round(audio.currentTime)));
            }
          };
          audio.onended = () => {
            if (animateMascot) {
              setAiAudioElapsed(Math.max(1, Math.round(audio.duration || estimatedSec)));
              setIsAiSpeaking(false);
            }
          };
          audio.onerror = () => {
            setIsAiSpeaking(false);
          };

          if (animateMascot) setIsAiSpeaking(true);
          await audio.play();
          return;
        }
      } catch {
        // Fallback to Web Speech API
      }

      if (animateMascot) {
        setIsAiSpeaking(true);
      }

      let tick = 0;
      if (animateMascot) {
        speechTimerRef.current = setInterval(() => {
          tick += 1;
          setAiAudioElapsed(Math.min(estimatedSec, tick));
        }, 1000);
      }

      const finishFallbackSpeech = () => {
        if (speechTimerRef.current) {
          clearInterval(speechTimerRef.current);
          speechTimerRef.current = null;
        }
        if (speechSafetyTimeoutRef.current) {
          clearTimeout(speechSafetyTimeoutRef.current);
          speechSafetyTimeoutRef.current = null;
        }
        if (animateMascot) {
          setAiAudioElapsed(estimatedSec);
          setIsAiSpeaking(false);
        }
      };

      speechSafetyTimeoutRef.current = setTimeout(
        finishFallbackSpeech,
        estimatedSec * 1000 + 700
      );

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = "zh-CN";
          utterance.rate = speed === 0.75 ? 0.75 : 0.96;
          const voices = window.speechSynthesis.getVoices();
          const zhVoice = voices.find(
            (v) => v.lang.toLowerCase().includes("zh") || v.lang.toLowerCase().includes("cmn")
          );
          if (zhVoice) utterance.voice = zhVoice;
          utterance.onend = finishFallbackSpeech;
          utterance.onerror = finishFallbackSpeech;
          window.speechSynthesis.speak(utterance);
        } catch {
          // Safety timeout completes visual animation
        }
      }
    },
    [isMuted, playbackSpeed, resolveTtsAudioUrl, stopAllAudio]
  );

  // Auto-greet with the first scripted line; browsers block autoplay until a user gesture
  const greetedRef = useRef(false);
  const [showStartGate, setShowStartGate] = useState(false);
  const startLesson = useCallback(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    setShowStartGate(false);
    void playChineseTts(initialAiMessage.hanzi, 1.0, true);
  }, [initialAiMessage.hanzi, playChineseTts]);
  useEffect(() => {
    // Autoplay is only allowed after a user gesture; otherwise show a start screen
    if (navigator.userActivation?.hasBeenActive) {
      startLesson();
    } else {
      setShowStartGate(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResetFullLesson = useCallback(() => {
    stopAllAudio();
    setCompletedTurns(0);
    setAiMessage(initialAiMessage);
    setStudentTurn(initialStudentTurn);
    setSmartHints(initialSmartHints);
    setMetWords(INITIAL_MET_WORDS);
    setSelectedHintHz(initialSmartHints[0].hz);
    setAiAudioElapsed(initialAiMessage.durationSec);
    setTranscriptHistory([
      {
        id: `init-ai-${Date.now()}`,
        role: "ai",
        hanzi: initialAiMessage.hanzi,
        pinyin: initialAiMessage.pinyin,
        vi: initialAiMessage.vi,
      },
    ]);
    setShowSummaryModal(false);
    showToast("Đã bắt đầu lại kịch bản hội thoại từ đầu cùng Tiểu Hổ!");
    void playChineseTts(initialAiMessage.hanzi, playbackSpeed, true);
  }, [initialAiMessage, initialSmartHints, initialStudentTurn, playChineseTts, playbackSpeed, showToast, stopAllAudio]);

  const submitStudentUtterance = useCallback(
    async (
      spokenText: string,
      knownPinyin?: string,
      audioAssessment?: Omit<SttResponsePayload, "text" | "pinyin">
    ) => {
      const cleanText = spokenText.trim();
      if (!cleanText || isProcessingTurn) return;

      if (completedTurns >= TOTAL_SCRIPT_TURNS && cleanText.startsWith("你好")) {
        handleResetFullLesson();
        return;
      }

      stopAllAudio();
      setIsProcessingTurn(true);

      previousTurnSnapshotRef.current = {
        completedTurns,
        aiMessage,
        studentTurn,
        smartHints,
        metWords,
      };

      const nextTurnNumber = Math.min(TOTAL_SCRIPT_TURNS, completedTurns + 1);
      const nextStep =
        cleanText.includes("再见") && nextTurnNumber >= 4
          ? lessonCfg.script[lessonCfg.script.length - 1]
          : lessonCfg.script[
              Math.max(1, Math.min(lessonCfg.script.length - 1, nextTurnNumber))
            ];

      try {
        let data: ChatApiResponse;
        if (audioAssessment?.comment) {
          // Single-pass: STT already evaluated audio, scores, comment & weak_words
          data = {
            ai_response_hanzi: nextStep.aiHanzi,
            ai_response_pinyin: nextStep.aiPinyin,
            ai_response_vi: nextStep.aiVi,
            smart_hints: nextStep.smartHints,
            feedback: {
              score: audioAssessment.pronunciation_score ?? 91,
              tone_score: audioAssessment.tone_score ?? 89,
              fluency_score: audioAssessment.fluency_score ?? 90,
              comment: audioAssessment.comment,
              grammar_correct: audioAssessment.grammar_correct ?? true,
              coach_tip: audioAssessment.coach_tip || nextStep.coachTip,
              weak_words: audioAssessment.weak_words || [],
            },
            target_words_met: audioAssessment.target_words_met || [],
            is_finished: Boolean(nextStep.isFinished) || nextTurnNumber >= TOTAL_SCRIPT_TURNS,
          };
        } else {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lessonNo,
              message: cleanText,
              turnNumber: nextTurnNumber,
              metWords,
              audioAssessment,
              history: transcriptHistory.map((item) => ({
                role: item.role,
                hanzi: item.hanzi,
              })),
            }),
          });
          const chatData = (await res.json()) as ChatApiResponse & { rejected?: boolean };
          if (chatData.rejected) {
            setIsProcessingTurn(false);
            showToast(
              chatData.feedback?.comment ||
                "Vui lòng nói hoặc nhập câu tiếng Trung để tiếp tục nhé!"
            );
            return;
          }
          data = chatData;
        }

        const resolvedPinyin =
          knownPinyin ||
          pinyinLookup[cleanText] ||
          smartHints.find((h) => h.hz === cleanText)?.py ||
          "Phiên âm tiếng Trung HSK 1";

        const score = data.feedback?.score ?? 92;
        const toneScore = data.feedback?.tone_score ?? Math.max(85, score - 2);
        const fluencyScore = data.feedback?.fluency_score ?? Math.max(85, score - 3);
        const comment =
          data.feedback?.comment ||
          "Phát âm thanh điệu rõ ràng, đúng ngữ cảnh hội thoại HSK 1.";
        const coachTip =
          data.feedback?.coach_tip ||
          "Chú ý nhịp nghỉ tự nhiên giữa hai vế câu tiếng Trung.";
        const turnWeakWords = Array.isArray(data.feedback?.weak_words)
          ? data.feedback.weak_words
          : [];

        const mergedWords = Array.from(
          new Set([
            ...metWords,
            ...detectLessonTargetWords(lessonNo, cleanText),
            ...(data.target_words_met || []),
          ])
        );

        const nextAiDuration = Math.max(
          2,
          Math.round((data.ai_response_hanzi.length * 0.24) / playbackSpeed)
        );

        setStudentTurn({
          hanzi: cleanText,
          pinyin: resolvedPinyin,
          score,
          toneScore,
          fluencyScore,
          grammarCorrect: data.feedback?.grammar_correct ?? true,
          comment,
          coachTip,
          weakWords: turnWeakWords,
          hasSpoken: true,
        });

        setAiMessage({
          hanzi: data.ai_response_hanzi,
          pinyin: data.ai_response_pinyin,
          vi: data.ai_response_vi,
          durationSec: nextAiDuration,
        });
        setAiAudioElapsed(nextAiDuration);

        if (Array.isArray(data.smart_hints) && data.smart_hints.length > 0) {
          setSmartHints(data.smart_hints);
          setSelectedHintHz(data.smart_hints[0].hz);
        }

        setMetWords(mergedWords);
        setCompletedTurns(nextTurnNumber);

        setTranscriptHistory((prev) => [
          ...prev,
          {
            id: `user-${Date.now()}`,
            role: "user",
            hanzi: cleanText,
            pinyin: resolvedPinyin,
            score,
            weakWords: turnWeakWords,
          },
          {
            id: `ai-${Date.now() + 1}`,
            role: "ai",
            hanzi: data.ai_response_hanzi,
            pinyin: data.ai_response_pinyin,
            vi: data.ai_response_vi,
          },
        ]);

        setIsProcessingTurn(false);
        void playChineseTts(data.ai_response_hanzi, playbackSpeed, true);

        if (data.is_finished) {
          showToast("🎉 Bạn đã hoàn thành trọn vẹn bài hội thoại cùng Tiểu Hổ!");
        }
      } catch {
        setIsProcessingTurn(false);
        showToast("Kết nối tạm gián đoạn, bạn hãy thử nói lại lượt này nhé!");
      }
    },
    [
      aiMessage,
      completedTurns,
      handleResetFullLesson,
      isProcessingTurn,
      metWords,
      playChineseTts,
      playbackSpeed,
      showToast,
      smartHints,
      stopAllAudio,
      studentTurn,
      transcriptHistory,
    ]
  );

  const handleRecordingComplete = useCallback(
    async (recording: CompletedRecording) => {
      // Reject silent or no-speech recordings immediately instead of grading sample hints
      if (!recording.hasVoiceActivity && !recording.browserTranscript.trim()) {
        setToastNotice(
          recording.usedSimulatedMic
            ? "Không tìm thấy micro. Vui lòng cấp quyền micro hoặc bấm 'Gõ chữ' để trả lời."
            : "Tiểu Hổ chưa nghe thấy giọng bạn. Hãy giữ micro và nói to rõ hơn nhé!"
        );
        return;
      }

      setIsProcessingTurn(true);
      // Prefetch next AI response audio in parallel while STT analyzes student speech
      const nextTurnIdx = Math.min(
        lessonCfg.script.length - 1,
        Math.max(1, completedTurns + 1)
      );
      prefetchChineseTts(lessonCfg.script[nextTurnIdx]?.aiHanzi || "");

      try {
        const formData = new FormData();
        formData.append("audio", recording.blob, "student-turn.webm");
        formData.append("browserTranscript", recording.browserTranscript || "");
        formData.append("suggestedHint", selectedHintHz || smartHints[0]?.hz || "");
        formData.append("turnIndex", String(completedTurns));
        formData.append("lessonNo", String(lessonNo));

        const sttRes = await fetch("/api/stt", {
          method: "POST",
          body: formData,
        });
        const sttData = (await sttRes.json()) as SttResponsePayload & { silent?: boolean; error?: string };
        const recognizedText = sttData.text?.trim() || "";

        setIsProcessingTurn(false);
        if (sttData.silent || !recognizedText) {
          setToastNotice(
            sttData.error || "Tiểu Hổ chưa nghe rõ giọng bạn. Hãy bấm giữ micro và nói lại nhé!"
          );
          return;
        }

        await submitStudentUtterance(recognizedText, sttData.pinyin, {
          pronunciation_score: sttData.pronunciation_score,
          tone_score: sttData.tone_score,
          fluency_score: sttData.fluency_score,
          grammar_correct: sttData.grammar_correct,
          comment: sttData.comment,
          coach_tip: sttData.coach_tip,
          weak_words: sttData.weak_words,
          target_words_met: sttData.target_words_met,
        });
      } catch {
        setIsProcessingTurn(false);
        setToastNotice("Chưa nhận diện được giọng nói. Vui lòng thử lại hoặc dùng nút 'Gõ chữ'.");
      }
    },
    [
      completedTurns,
      lessonCfg.script,
      lessonNo,
      prefetchChineseTts,
      selectedHintHz,
      smartHints,
      submitStudentUtterance,
    ]
  );

  const {
    isRecording,
    durationSec,
    maxDurationSec,
    levels,
    liveTranscript,
    lastAudioUrl,
    startRecording,
    stopRecording,
  } = useAudioRecorder({
    maxDurationSec: 15,
    onRecordingComplete: handleRecordingComplete,
  });

  const handleStartRecording = useCallback(() => {
    stopAllAudio();
    void startRecording();
  }, [startRecording, stopAllAudio]);

  const handleRetryCurrentTurn = () => {
    stopAllAudio();
    const snap = previousTurnSnapshotRef.current;
    setCompletedTurns(snap.completedTurns);
    setAiMessage(snap.aiMessage);
    setStudentTurn(snap.studentTurn);
    setSmartHints(snap.smartHints);
    setMetWords(snap.metWords);
    setSelectedHintHz(snap.smartHints[0]?.hz || "你好！");
    setAiAudioElapsed(snap.aiMessage.durationSec);
    showToast("Đã quay lại lượt thoại vừa rồi để bạn luyện nói lại!");
    void playChineseTts(snap.aiMessage.hanzi, playbackSpeed, true);
  };

  const handleReplayStudentAudio = () => {
    if (!studentTurn.hasSpoken) {
      void playChineseTts(smartHints[0]?.hz || "你好！", 1.0, false);
      return;
    }
    if (lastAudioUrl) {
      stopAllAudio();
      const audio = new Audio(lastAudioUrl);
      audio.play().catch(() => {
        void playChineseTts(studentTurn.hanzi, 1.0, false);
      });
    } else {
      void playChineseTts(studentTurn.hanzi, 1.0, false);
    }
  };

  const mascotState: MascotState = isRecording
    ? "listening"
    : isProcessingTurn
    ? "thinking"
    : isAiSpeaking
    ? "speaking"
    : "idle";

  const progressPercent = Math.min(
    100,
    Math.round((completedTurns / TOTAL_SCRIPT_TURNS) * 100)
  );

  // Aggregate average pronunciation score & deduplicated weak words across all user turns in session
  const spokenUserEntries = transcriptHistory.filter(
    (entry) => entry.role === "user" && typeof entry.score === "number"
  );
  const averagePronunciationScore =
    spokenUserEntries.length > 0
      ? Math.round(
          spokenUserEntries.reduce((sum, e) => sum + (e.score || 0), 0) /
            spokenUserEntries.length
        )
      : studentTurn.score;

  const sessionWeakWordsMap = new Map<string, WeakWordItem>();
  spokenUserEntries.forEach((entry) => {
    entry.weakWords?.forEach((w) => {
      if (w.word && !sessionWeakWordsMap.has(w.word)) {
        sessionWeakWordsMap.set(w.word, w);
      }
    });
  });
  const sessionWeakWords = Array.from(sessionWeakWordsMap.values());

  return (
    <div className={embedded ? "text-[#1E293B] flex flex-col" : "min-h-screen bg-[#FAF6F0] text-[#1E293B] flex flex-col"}>
      {/* Top SaaS Navigation Header */}
      {!embedded && (
      <header className="sticky top-0 z-30 border-b border-[#EDE0D3] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left: Brand Logo + Breadcrumb */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E86B4D] to-[#F15A24] text-white shadow-sm">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7 3v18" />
                  <path d="M17 3v18" />
                  <path d="M7 7h10" />
                  <path d="M7 12h10" />
                  <path d="M7 17h10" />
                </svg>
              </div>
              <span className="text-base font-extrabold tracking-tight text-[#1E293B] sm:text-lg">
                HSK <span className="text-[#E86B4D]">LADDER</span>
              </span>
            </div>

            <div className="hidden h-5 w-px bg-[#E8DDD2] md:block" />

            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 sm:text-[13px]"
            >
              <span className="hidden sm:inline text-slate-400">Lớp học</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="hidden sm:inline text-slate-500">HSK 1</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#1E293B]">
                Bài 2: Làm quen &amp; Hỏi nghề nghiệp
              </span>
              <span className="mx-1 text-slate-300">•</span>
              <button
                type="button"
                onClick={handleResetFullLesson}
                className="inline-flex items-center gap-1 font-semibold text-[#E86B4D] transition hover:text-[#F15A24]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại đầu bài</span>
              </button>
            </nav>
          </div>

          {/* Center: Smooth Progress Bar */}
          <div className="order-3 w-full lg:order-2 lg:w-[290px]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#1E293B]">
              <span>
                Tiến độ: {completedTurns} / {TOTAL_SCRIPT_TURNS} lượt nói ({progressPercent}%)
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3E6DA]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E86B4D] to-[#10B981] transition-all duration-500 ease-out"
                style={{ width: `${Math.max(6, progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Right: Utility Icons + User Profile */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            <button
              type="button"
              onClick={() => {
                if (!isMuted) stopAllAudio();
                setIsMuted((m) => !m);
                showToast(isMuted ? "Đã bật âm thanh Tiểu Hổ" : "Đã tắt tiếng âm thanh");
              }}
              title={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                isMuted
                  ? "border-[#E86B4D]/40 bg-[#FFF2EB] text-[#E86B4D]"
                  : "border-[#EDE0D3] bg-[#FAF6F0] text-slate-600 hover:border-[#E86B4D]/40 hover:text-[#E86B4D]"
              }`}
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() =>
                showToast("Micro sẵn sàng • Nhấn giữ nút cam bên dưới hoặc chạm thẻ gợi ý để nói")
              }
              title="Kiểm tra Micro"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EDE0D3] bg-[#FAF6F0] text-slate-600 transition hover:border-[#E86B4D]/40 hover:text-[#E86B4D]"
            >
              <Mic className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              title="Xem toàn bộ kịch bản hội thoại"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EDE0D3] bg-[#FAF6F0] text-slate-600 transition hover:border-[#E86B4D]/40 hover:text-[#E86B4D]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <div className="ml-1 flex items-center gap-2.5 rounded-full border border-[#EDE0D3] bg-[#FFFDFB] py-1 pl-1.5 pr-3 shadow-sm">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#E86B4D] to-[#F15A24] text-xs font-bold text-white">
                NN
              </div>
              <span className="hidden text-xs font-semibold text-[#1E293B] sm:inline">
                Ninh Nguyễn
              </span>
            </div>
          </div>
        </div>
      </header>
      )}

      {/* Toast Notification */}
      {showStartGate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#FAF6F0]/95 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-[#EFE1D4] bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto h-44 w-44 overflow-hidden rounded-3xl bg-[#FBF2E4] shadow-sm">
              <video
                src="/videos/tiger-speaking.mp4"
                autoPlay
                loop
                muted
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-[#1E293B]">Luyện nói cùng Tiểu Hổ</h2>
            <p className="mt-1 text-xs text-slate-500">HSK 1 • {lessonCfg.topicSubtitle}</p>
            <button
              type="button"
              onClick={startLesson}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E86B4D] to-[#F15A24] px-4 py-3.5 text-sm font-bold text-white shadow-coral transition hover:brightness-105 active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-white" />
              Bắt đầu
            </button>
          </div>
        </div>
      )}

      {toastNotice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#1E293B] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <Sparkles className="h-4 w-4 text-[#E86B4D]" />
          <span>{toastNotice}</span>
        </div>
      )}

      {/* Main Content Layout */}
      <div
        className={
          embedded
            ? "grid w-full grid-cols-1 items-start gap-5 lg:grid-cols-12"
            : "mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12"
        }
      >
        {/* LEFT COLUMN */}
        <section className="min-w-0 lg:col-span-8 flex flex-col overflow-hidden rounded-3xl border border-[#EFE1D4] bg-white shadow-card">
          {/* Card Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3E2D5] bg-gradient-to-r from-[#FDE7DC] via-[#FFF2EB] to-[#FFF7F2] px-6 py-4">
            <div className="flex items-center gap-3.5">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-[#FBF2E4] shadow-sm">
                <video
                  src="/videos/tiger-speaking.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-base font-extrabold text-[#1E293B] sm:text-lg">
                    Tiểu Hổ 🐯
                  </h1>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#059669] ring-1 ring-[#10B981]/25">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                    Đang kết nối
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#7A5B47] sm:text-[13px]">
                  Chủ đề: {lessonCfg.topicSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#C85233] ring-1 ring-[#E86B4D]/25 transition hover:bg-white"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Xem kịch bản đầy đủ
            </button>
          </div>

          {/* Card Body */}
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            {/* Upper Area: Real WebGL 3D Mascot + Dialogue Bubbles */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              {/* Real 3D WebGL Mascot Card */}
              <div className="md:col-span-5">
                <TigerCompanion
                  state={mascotState}
                  audioLevels={levels}
                  latestScore={studentTurn.hasSpoken ? studentTurn.score : null}
                  celebrationKey={completedTurns}
                  onReplayGreeting={() =>
                    void playChineseTts(aiMessage.hanzi, playbackSpeed, true)
                  }
                />
              </div>

              {/* Right Side of Mascot: AI Speech Box + Student Previous Turn Evaluation */}
              <div className="min-w-0 md:col-span-7 flex flex-col gap-4">
                {/* AI Companion Speech Box */}
                <div className="relative rounded-2xl border border-[#EAB59F] bg-[#FFFDFB] p-4 sm:p-5 shadow-sm">
                  <span
                    aria-hidden="true"
                    className="hidden md:block absolute -left-2.5 top-10 h-4 w-4 rotate-45 border-b border-l border-[#EAB59F] bg-[#FFFDFB]"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E293B]">
                      小虎 • Tiểu Hổ:
                    </span>
                    <span className="rounded-md bg-[#FFF2EB] px-2 py-0.5 text-[11px] font-semibold text-[#E86B4D]">
                      Bước {completedTurns + 1}/{TOTAL_SCRIPT_TURNS + 1}
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-bold leading-snug tracking-wide text-[#1E293B] sm:text-[21px]">
                    {aiMessage.hanzi}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500 sm:text-[13px]">
                    {aiMessage.pinyin}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 sm:text-[13px]">
                    {aiMessage.vi}
                  </p>

                  {/* Mini Audio Player Bar with Speed Selector 1.0x / 0.75x */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center gap-2.5 rounded-full bg-[#FDECE3] px-3 py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isAiSpeaking) {
                            stopAllAudio();
                          } else {
                            void playChineseTts(aiMessage.hanzi, playbackSpeed, true);
                          }
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E86B4D] text-white shadow-sm transition hover:bg-[#F15A24]"
                        aria-label={isAiSpeaking ? "Tạm dừng" : "Phát âm thanh Tiểu Hổ"}
                      >
                        {isAiSpeaking ? (
                          <Pause className="h-3 w-3 fill-white" />
                        ) : (
                          <Play className="h-3 w-3 translate-x-[0.5px] fill-white" />
                        )}
                      </button>

                      <Waveform
                        variant="mini"
                        bars={10}
                        active={isAiSpeaking}
                        colorClass="bg-[#E86B4D]"
                      />

                      <span className="text-xs font-semibold tabular-nums text-[#B44A2C]">
                        {formatAudioClock(isAiSpeaking ? aiAudioElapsed : aiMessage.durationSec)}
                      </span>
                    </div>

                    {/* Speed toggle 1.0x / 0.75x */}
                    <div className="inline-flex items-center rounded-full border border-[#EFE1D4] bg-[#FAF6F0] p-0.5 text-xs font-semibold">
                      {([1.0, 0.75] as const).map((spd) => {
                        const active = playbackSpeed === spd;
                        return (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => {
                              setPlaybackSpeed(spd);
                              void playChineseTts(aiMessage.hanzi, spd, true);
                            }}
                            className={`rounded-full px-2.5 py-1 transition ${
                              active
                                ? "bg-[#E86B4D] text-white shadow-sm"
                                : "text-slate-500 hover:text-[#1E293B]"
                            }`}
                          >
                            {spd === 1.0 ? "1.0x" : "0.75x"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Student Turn Result & AI Evaluation Card (only shown after user speaks) */}
                {studentTurn.hasSpoken && (
                <div className="rounded-2xl border border-[#EFE2D3] bg-[#FDF7EE] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E293B]">
                      Bạn đã nói (Audio):
                    </span>
                    <button
                      type="button"
                      onClick={handleReplayStudentAudio}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#E86B4D] ring-1 ring-[#EAD8C8] transition hover:bg-[#FFF2EB]"
                    >
                      <Volume2 className="h-3 w-3" />
                      Nghe lại
                    </button>
                  </div>

                  <p className="mt-1.5 text-base font-bold text-[#1E293B] sm:text-lg">
                    {studentTurn.hanzi}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-[13px]">
                    {studentTurn.pinyin}
                  </p>

                  <div className="mt-3 space-y-1.5 border-t border-[#EFE3D5] pt-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#059669]">
                      <span>
                        ✓ Phát âm: {studentTurn.score}% ({getScoreBadgeLabel(studentTurn.score)})
                      </span>
                      <span className="text-slate-400">•</span>
                      <span>
                        {studentTurn.grammarCorrect
                          ? "Ngữ pháp chuẩn xác"
                          : "Cần lưu ý trật tự từ"}
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-slate-700">
                      <span className="mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[#E86B4D]" />
                      <span>{studentTurn.comment}</span>
                    </div>
                  </div>
                </div>
                )}
              </div>
            </div>

            {/* Middle Area: Smart Hints (Collapsible) */}
            <div ref={hintsSectionRef} className="mt-4">
              <button
                type="button"
                onClick={() => setShowHints((v) => !v)}
                aria-expanded={showHints}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EADCD0] bg-[#FAF6F0]/70 px-3.5 py-2.5 text-left transition hover:border-[#E86B4D]/50 hover:bg-[#FFF9F5]"
              >
                <span className="text-xs font-bold tracking-wide text-[#1E293B] sm:text-[13px]">
                  Gợi ý trả lời ({smartHints.length})
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <span>{showHints ? "Thu gọn" : "Xem & nghe mẫu"}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${showHints ? "rotate-180" : ""}`}
                  />
                </span>
              </button>

              {showHints && (
              <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                {smartHints.map((hint, idx) => {
                  const isSelected = selectedHintHz === hint.hz;
                  return (
                    <div
                      key={`${hint.hz}-${idx}`}
                      onClick={() => {
                        setSelectedHintHz(hint.hz);
                        void playChineseTts(hint.hz, playbackSpeed, false);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedHintHz(hint.hz);
                          void playChineseTts(hint.hz, playbackSpeed, false);
                        }
                      }}
                      className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#E86B4D] bg-[#FFF8F4] shadow-sm"
                          : "border-[#EADCD0] bg-white hover:border-[#E86B4D]/60 hover:bg-[#FFF9F5]"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold leading-snug text-[#1E293B] group-hover:text-[#D94E28]">
                            {hint.hz}
                          </p>
                          <button
                            type="button"
                            title="Nghe phát âm mẫu câu này"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedHintHz(hint.hz);
                              void playChineseTts(hint.hz, playbackSpeed, false);
                            }}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF2EB] text-[#E86B4D] transition hover:bg-[#E86B4D] hover:text-white"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-[#C86446]">
                          {hint.py}
                        </p>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {hint.vi}
                      </p>
                    </div>
                  );
                })}
              </div>
              )}
            </div>

            {/* Bottom Recording Bar */}
            <VoiceRecorder
              isRecording={isRecording}
              isProcessing={isProcessingTurn}
              durationSec={durationSec}
              maxDurationSec={maxDurationSec}
              levels={levels}
              liveTranscript={liveTranscript}
              onStartRecording={handleStartRecording}
              onStopRecording={stopRecording}
              onSubmitTextFallback={(txt) => void submitStudentUtterance(txt)}
              onScrollToHints={() => {
                setShowHints(true);
                setTimeout(() => {
                  hintsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }, 40);
              }}
            />
          </div>
        </section>

        {/* RIGHT COLUMN */}
        <aside className="min-w-0 lg:col-span-4 flex flex-col gap-5">
          {/* Card 1: TỪ VỰNG MỤC TIÊU (HSK 1) */}
          <VocabularyChecklist
            metWords={metWords}
            vocabulary={targetVocab}
            onPlayWord={(hanzi) => void playChineseTts(hanzi, 0.75, false)}
          />

          {/* Card 2: BÁO CÁO PHÁT ÂM (AI COACH) - Collapsible */}
          <section className="rounded-2xl border border-[#EFE2D6] bg-white p-4 sm:p-5 shadow-card">
            <button
              type="button"
              onClick={() => setShowReport((v) => !v)}
              aria-expanded={showReport}
              className={`flex w-full items-center justify-between gap-2 text-left ${showReport ? "mb-4" : ""}`}
            >
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                  BÁO CÁO PHÁT ÂM
                </h2>
                {!showReport && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Nhấn để xem chi tiết phát âm
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                  <TrendingUp className="h-3 w-3" />
                  {studentTurn.hasSpoken ? `${studentTurn.score}%` : "Chuẩn HSK 1"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${showReport ? "rotate-180" : ""}`}
                />
              </div>
            </button>

            {showReport && (
            <>

            <div className="space-y-3.5">
              <div>
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-xs font-semibold text-[#1E293B]">
                      Overall Pronunciation
                    </span>
                    <span className="ml-1.5 text-[11px] text-slate-400">
                      ({getScoreBadgeLabel(studentTurn.score)})
                    </span>
                  </div>
                  <span className="text-base font-extrabold text-[#10B981]">
                    {studentTurn.score}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-500"
                    style={{ width: `${studentTurn.score}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">
                    Thanh điệu
                  </span>
                  <span className="text-sm font-extrabold text-[#10B981]">
                    {studentTurn.toneScore}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#10B981]/85 transition-all duration-500"
                    style={{ width: `${studentTurn.toneScore}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">
                    Độ lưu loát
                  </span>
                  <span className="text-sm font-extrabold text-[#E86B4D]">
                    {studentTurn.fluencyScore}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#E86B4D] transition-all duration-500"
                    style={{ width: `${studentTurn.fluencyScore}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Weak pronunciation words in current turn */}
            {studentTurn.hasSpoken && studentTurn.weakWords.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200/90 bg-amber-50/75 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                  <span>Từ phát âm chưa tốt:</span>
                </div>
                <ul className="mt-2 space-y-2">
                  {studentTurn.weakWords.map((item, idx) => (
                    <li
                      key={`${item.word}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-2 text-xs ring-1 ring-amber-200/70"
                    >
                      <div>
                        <span className="font-bold text-[#1E293B]">{item.word}</span>
                        {item.pinyin && (
                          <span className="ml-1 font-medium text-[#C85233]">
                            ({item.pinyin})
                          </span>
                        )}
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                          {item.issue}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void playChineseTts(item.word, 0.75, false)}
                        title={`Nghe mẫu chậm từ ${item.word}`}
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF2EB] text-[#E86B4D] transition hover:bg-[#E86B4D] hover:text-white"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-[#F3E2D4] bg-[#FFF2EB] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#C85233]">
                <Lightbulb className="h-3.5 w-3.5 text-[#F15A24]" />
                <span>Gợi ý Tiểu Hổ:</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5C4332]">
                {studentTurn.coachTip}
              </p>
            </div>
            </>
            )}
          </section>

          {/* Action Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                setShowSummaryModal(true);
                onComplete?.({
                  score: averagePronunciationScore,
                  wordsMet: metWords.length,
                  wordsTotal: targetVocab.length,
                  turns: completedTurns,
                });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E86B4D] to-[#F15A24] px-4 py-3.5 text-sm font-bold text-white shadow-coral transition hover:brightness-105 active:scale-[0.99]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Hoàn thành &amp; Xem kết quả</span>
            </button>

            <button
              type="button"
              onClick={handleRetryCurrentTurn}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2D2C3] bg-white px-4 py-3 text-sm font-semibold text-[#1E293B] transition hover:border-[#E86B4D] hover:bg-[#FFF2EB]/50 hover:text-[#E86B4D]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Luyện lại lượt này</span>
            </button>
          </div>
        </aside>
      </div>

      {/* MODAL 1: Lesson Summary */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#EFE1D4] bg-[#FAF6F0] p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowSummaryModal(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 hover:text-[#1E293B]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E86B4D] to-[#F15A24] text-white shadow-coral">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                  BÁO CÁO TỔNG KẾT • HSK 1
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-[#1E293B]">
                  Kết quả luyện nói cùng Tiểu Hổ
                </h3>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-[#EFE2D6] bg-white p-3.5 text-center">
                <div className="text-2xl font-extrabold text-[#10B981]">
                  {averagePronunciationScore}%
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Phát âm trung bình
                </div>
              </div>
              <div className="rounded-2xl border border-[#EFE2D6] bg-white p-3.5 text-center">
                <div className="text-2xl font-extrabold text-[#E86B4D]">
                  {metWords.length}/{targetVocab.length}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Từ vựng mục tiêu
                </div>
              </div>
              <div className="rounded-2xl border border-[#EFE2D6] bg-white p-3.5 text-center">
                <div className="text-2xl font-extrabold text-[#1E293B]">
                  {completedTurns}/{TOTAL_SCRIPT_TURNS}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Lượt hội thoại
                </div>
              </div>
            </div>

            {/* Session-wide Words Needing Pronunciation Improvement */}
            <div className="mt-5 rounded-2xl border border-[#EFE2D6] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#C85233]">
                  Từ phát âm chưa tốt cần lưu ý
                </h4>
                {sessionWeakWords.length > 0 && (
                  <span className="rounded-full bg-[#FFF2EB] px-2.5 py-0.5 text-[11px] font-bold text-[#E86B4D]">
                    {sessionWeakWords.length} từ
                  </span>
                )}
              </div>

              {spokenUserEntries.length === 0 ? (
                <p className="mt-2.5 text-xs text-slate-500">
                  Chưa có dữ liệu ghi âm — hãy nói ít nhất 1 lượt để hệ thống phân tích từng từ cho bạn.
                </p>
              ) : sessionWeakWords.length === 0 ? (
                <p className="mt-2.5 text-xs font-medium text-[#059669]">
                  ✓ Tất cả các từ bạn đã nói trong buổi học đều đạt thanh điệu và âm tiết chuẩn!
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {sessionWeakWords.map((item) => (
                    <li
                      key={item.word}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#F5DFD3] bg-[#FFF9F5] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-sm font-extrabold text-[#1E293B]">
                            {item.word}
                          </span>
                          {item.pinyin && (
                            <span className="text-xs font-semibold text-[#E86B4D]">
                              ({item.pinyin})
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">{item.issue}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void playChineseTts(item.word, 0.75, false)}
                        title={`Nghe phát âm chuẩn từ ${item.word}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF2EB] text-[#E86B4D] transition hover:bg-[#E86B4D] hover:text-white"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 rounded-2xl border border-[#EFE2D6] bg-white p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lịch sử hội thoại trong buổi học
              </h4>
              <div className="mt-3 max-h-52 space-y-2.5 overflow-y-auto pr-1">
                {transcriptHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-xl p-3 text-xs ${
                      entry.role === "ai"
                        ? "bg-[#FFF2EB] text-[#1E293B]"
                        : "bg-[#ECFDF5] text-[#1E293B]"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {entry.role === "ai" ? "🐯 Tiểu Hổ" : "🎙️ Bạn"}
                      </span>
                      {entry.score && (
                        <span className="text-[#059669]">Phát âm: {entry.score}%</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold">{entry.hanzi}</p>
                    <p className="text-[11px] text-slate-500">{entry.pinyin}</p>
                    {entry.weakWords && entry.weakWords.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {entry.weakWords.map((w, idx) => (
                          <span
                            key={`${w.word}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                          >
                            ⚠ Cần chú ý: {w.word} ({w.pinyin})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleResetFullLesson}
                className="flex-1 rounded-xl border border-[#E2D2C3] bg-white px-4 py-3 text-xs font-bold text-[#1E293B] transition hover:border-[#E86B4D] hover:text-[#E86B4D]"
              >
                Luyện lại từ đầu
              </button>
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#E86B4D] to-[#F15A24] px-4 py-3 text-xs font-bold text-white shadow-coral transition hover:brightness-105"
              >
                Đóng báo cáo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Full Verbatim 13-line Script Reference */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#EFE1D4] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF6F0] text-slate-500 hover:text-[#1E293B]"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-base font-extrabold text-[#1E293B]">
              Kịch bản hội thoại • Bài {lessonNo} (HSK 1)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Chạm vào bất kỳ dòng nào để nghe phát âm mẫu tiếng Trung:
            </p>

            <div className="mt-4 space-y-2 text-xs">
              {fullScriptLines.map((line, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => void playChineseTts(line.hz, 0.75, false)}
                  className="flex w-full items-start justify-between rounded-xl border border-[#F1E4D8] bg-[#FAF6F0]/60 p-3 text-left transition hover:border-[#E86B4D] hover:bg-[#FFF2EB]/60"
                >
                  <div>
                    <span
                      className={`font-extrabold ${
                        line.speaker === "AI" ? "text-[#E86B4D]" : "text-[#059669]"
                      }`}
                    >
                      {line.speaker}：
                    </span>
                    <span className="font-bold text-[#1E293B]">{line.hz}</span>
                    <div className="mt-0.5 text-[11px] text-slate-500">{line.py}</div>
                    <div className="text-[11px] text-slate-600">{line.vi}</div>
                  </div>
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E86B4D]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
