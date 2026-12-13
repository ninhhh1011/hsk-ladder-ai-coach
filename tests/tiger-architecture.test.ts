import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as sttPost } from "@/app/api/stt/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as ttsPost } from "@/app/api/tts/route";
import {
  detectLessonTargetWords,
  getTigerConfigForLesson,
} from "@/lib/tigerScripts";

function makeJsonReq(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeSttFormReq(opts: {
  audioBytes?: Uint8Array;
  browserTranscript?: string;
  suggestedHint?: string;
  lessonNo?: number;
  turnIndex?: number;
}): NextRequest {
  const form = new FormData();
  const bytes = opts.audioBytes ?? new Uint8Array(600);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "audio/webm" });
  form.append("audio", blob, "turn.webm");
  form.append("browserTranscript", opts.browserTranscript ?? "");
  form.append("suggestedHint", opts.suggestedHint ?? "你好！");
  form.append("lessonNo", String(opts.lessonNo ?? 2));
  form.append("turnIndex", String(opts.turnIndex ?? 0));
  return new NextRequest("http://localhost/api/stt", {
    method: "POST",
    body: form,
  });
}

describe("Tiểu Hổ Architecture — Problem-Driven Tests", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe("1. /api/stt — Never fabricate speech or grades on silence / errors / non-Chinese", () => {
    it("returns silent=true and empty text when audio is sent without transcript and no API key", async () => {
      const res = await sttPost(
        makeSttFormReq({
          audioBytes: new Uint8Array(1200),
          browserTranscript: "",
          suggestedHint: "你好！",
        })
      );
      const data = await res.json();
      expect(data.silent).toBe(true);
      expect(data.text).toBe("");
      expect(data.pronunciation_score).toBeUndefined();
    });

    it("does NOT fabricate a 92% sample answer when Gemini fails with HTTP 500", async () => {
      process.env.GOOGLE_API_KEY = "test-key";
      global.fetch = vi.fn().mockResolvedValue(
        new Response("Internal Server Error", { status: 500 })
      );

      const res = await sttPost(
        makeSttFormReq({
          audioBytes: new Uint8Array(1200),
          browserTranscript: "",
        })
      );
      const data = await res.json();
      expect(data.silent).toBe(true);
      expect(data.text).toBe("");
      expect(data.mode).not.toBe("script-recovery");
    });

    it("does NOT fabricate a 92% sample answer when Gemini throws / times out", async () => {
      process.env.GOOGLE_API_KEY = "test-key";
      global.fetch = vi.fn().mockRejectedValue(new Error("AbortError: timeout"));

      const res = await sttPost(
        makeSttFormReq({
          audioBytes: new Uint8Array(1200),
          browserTranscript: "",
        })
      );
      const data = await res.json();
      expect(data.silent).toBe(true);
      expect(data.text).toBe("");
      expect(data.mode).not.toBe("script-recovery");
    });

    it("rejects non-Chinese transcription (e.g. English/Vietnamese) instead of grading as HSK 1", async () => {
      process.env.GOOGLE_API_KEY = "test-key";
      global.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        text: "hello there",
                        pinyin: "hello there",
                        pronunciation_score: 85,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const res = await sttPost(makeSttFormReq({ audioBytes: new Uint8Array(1200) }));
      const data = await res.json();
      expect(data.silent).toBe(true);
      expect(data.text).toBe("");
    });

    it("does NOT inject fake heuristic weak_words when Gemini returns empty weak_words", async () => {
      process.env.GOOGLE_API_KEY = "test-key";
      global.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        text: "我是学生",
                        pinyin: "Wǒ shì xuésheng",
                        pronunciation_score: 90,
                        tone_score: 89,
                        fluency_score: 91,
                        grammar_correct: true,
                        comment: "Phát âm tốt.",
                        coach_tip: "Tiếp tục phát huy.",
                        weak_words: [],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const res = await sttPost(makeSttFormReq({ audioBytes: new Uint8Array(1200) }));
      const data = await res.json();
      expect(data.text).toBe("我是学生");
      expect(data.weak_words).toEqual([]);
    });
  });

  describe("2. /api/chat — Honest validation, no fake weak_words, no silent pass on empty/non-Chinese", () => {
    it("rejects empty message with 400 instead of pretending user said '你好！'", async () => {
      const res = await chatPost(
        makeJsonReq("http://localhost/api/chat", {
          lessonNo: 2,
          message: "   ",
          turnNumber: 1,
          metWords: [],
        })
      );
      expect(res.status).toBe(400);
    });

    it("does NOT give a passing score (>= 70) or advance turn on non-Chinese gibberish", async () => {
      const res = await chatPost(
        makeJsonReq("http://localhost/api/chat", {
          lessonNo: 2,
          message: "asdfghjkl",
          turnNumber: 1,
          metWords: [],
        })
      );
      const data = await res.json();
      expect(data.feedback.grammar_correct).toBe(false);
      expect(data.feedback.score).toBeLessThan(50);
      expect(data.rejected).toBe(true);
    });

    it("does NOT fabricate fake weak_words for typed Chinese text without audioAssessment", async () => {
      const res = await chatPost(
        makeJsonReq("http://localhost/api/chat", {
          lessonNo: 2,
          message: "不是，我是学生。",
          turnNumber: 3,
          metWords: [],
        })
      );
      const data = await res.json();
      expect(data.feedback.weak_words).toEqual([]);
    });

    it("does NOT falsely throw 92% script-recovery when JSON parsing fails in /api/chat", async () => {
      process.env.GOOGLE_API_KEY = "test-key";
      global.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "not valid json" }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const res = await chatPost(
        makeJsonReq("http://localhost/api/chat", {
          lessonNo: 2,
          message: "你好！",
          turnNumber: 1,
          metWords: [],
        })
      );
      const data = await res.json();
      // Should still evaluate the user's actual message "你好！", not ignore it or crash
      expect(data.mode).not.toBe("script-recovery");
      expect(data.target_words_met).toContain("你好");
    });
  });

  describe("3. /api/tts — Input validation and fallback fidelity", () => {
    it("returns 400 when text is empty", async () => {
      const res = await ttsPost(
        makeJsonReq("http://localhost/api/tts", { text: "  " })
      );
      expect(res.status).toBe(400);
    });
  });

  describe("4. Lesson Scripts & Target Vocabulary — All 15 lessons valid", () => {
    it("all 15 lessons have complete script steps and smartHints", () => {
      for (let no = 1; no <= 15; no++) {
        const cfg = getTigerConfigForLesson(no);
        expect(cfg.script.length).toBeGreaterThanOrEqual(4);
        expect(cfg.targetVocabulary.length).toBeGreaterThanOrEqual(4);
        for (const step of cfg.script) {
          expect(step.aiHanzi.trim().length).toBeGreaterThan(0);
          expect(step.aiPinyin.trim().length).toBeGreaterThan(0);
          expect(step.aiVi.trim().length).toBeGreaterThan(0);
          expect(step.smartHints.length).toBeGreaterThanOrEqual(1);
        }
      }
    });

    it("detectLessonTargetWords only detects words actually spoken by the user", () => {
      const met = detectLessonTargetWords(2, "我是学生");
      expect(met).toContain("学生");
      expect(met).not.toContain("老师");
    });
  });
});
