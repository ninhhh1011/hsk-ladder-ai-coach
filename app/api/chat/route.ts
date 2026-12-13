import { NextRequest, NextResponse } from "next/server";
import { ChatApiResponse, TOTAL_SCRIPT_TURNS, WeakWordItem } from "@/lib/lessonData";
import {
  detectLessonTargetWords,
  getTigerConfigForLesson,
} from "@/lib/tigerScripts";

interface ConversationMessage {
  role: "ai" | "user";
  hanzi: string;
}

interface SttAudioAssessment {
  pronunciation_score?: number;
  tone_score?: number;
  fluency_score?: number;
  weak_words?: WeakWordItem[];
}

function getNextScriptStep(lessonNo: number, turnNumber: number, userMessage: string) {
  const { script } = getTigerConfigForLesson(lessonNo);
  if (userMessage.includes("再见") && turnNumber >= 4) {
    return script[script.length - 1];
  }
  const clampedIdx = Math.max(1, Math.min(script.length - 1, turnNumber));
  return script[clampedIdx];
}

function buildScriptedResponse(
  lessonNo: number,
  userMessage: string,
  turnNumber: number,
  existingMetWords: string[],
  audioAssessment?: SttAudioAssessment
): ChatApiResponse & { rejected?: boolean } {
  const { script } = getTigerConfigForLesson(lessonNo);
  const cleanMsg = userMessage.trim();
  const currentExpectedStep =
    script[Math.max(0, Math.min(script.length - 2, turnNumber - 1))];
  const nextStep = getNextScriptStep(lessonNo, turnNumber, cleanMsg);

  const hasChinese = /[\u4e00-\u9fff]/.test(cleanMsg);
  if (!hasChinese) {
    return {
      ai_response_hanzi: currentExpectedStep.aiHanzi,
      ai_response_pinyin: currentExpectedStep.aiPinyin,
      ai_response_vi: currentExpectedStep.aiVi,
      smart_hints: currentExpectedStep.smartHints,
      feedback: {
        score: 0,
        tone_score: 0,
        fluency_score: 0,
        comment: `Vui lòng nói hoặc nhập câu tiếng Trung (ví dụ: "${currentExpectedStep.expectedUserHanzi}").`,
        grammar_correct: false,
        coach_tip: currentExpectedStep.coachTip,
        weak_words: [],
      },
      target_words_met: existingMetWords,
      is_finished: false,
      rejected: true,
    };
  }

  const newlyMet = detectLessonTargetWords(lessonNo, cleanMsg);
  const allMet = Array.from(new Set([...existingMetWords, ...newlyMet]));

  const charCount = (cleanMsg.match(/[\u4e00-\u9fff]/g) || []).length;
  const baseScore =
    audioAssessment?.pronunciation_score ??
    Math.min(95, 89 + Math.min(6, charCount));
  const toneScore = audioAssessment?.tone_score ?? Math.max(84, baseScore - 2);
  const fluencyScore = audioAssessment?.fluency_score ?? Math.max(85, baseScore - 3);

  const weakWords =
    audioAssessment?.weak_words && audioAssessment.weak_words.length > 0
      ? audioAssessment.weak_words
      : [];

  const comment =
    weakWords.length > 0
      ? `Câu "${cleanMsg}" đúng ngữ cảnh; cần chú ý thêm phát âm từ "${weakWords[0].word}" (${weakWords[0].pinyin}).`
      : `Câu "${cleanMsg}" rõ ràng, đúng ngữ cảnh phản hồi.`;

  return {
    ai_response_hanzi: nextStep.aiHanzi,
    ai_response_pinyin: nextStep.aiPinyin,
    ai_response_vi: nextStep.aiVi,
    smart_hints: nextStep.smartHints,
    feedback: {
      score: baseScore,
      tone_score: toneScore,
      fluency_score: fluencyScore,
      comment,
      grammar_correct: true,
      coach_tip: nextStep.coachTip,
      weak_words: weakWords,
    },
    target_words_met: allMet,
    is_finished: Boolean(nextStep.isFinished) || turnNumber >= TOTAL_SCRIPT_TURNS,
  };
}

export async function POST(req: NextRequest) {
  let lessonNo = 2;
  try {
    const body = await req.json();
    lessonNo = typeof body.lessonNo === "number" ? body.lessonNo : 2;
    const userMessage: string = typeof body.message === "string" ? body.message.trim() : "";
    const history: ConversationMessage[] = Array.isArray(body.history) ? body.history : [];
    const turnNumber: number = typeof body.turnNumber === "number" ? body.turnNumber : 1;
    const existingMetWords: string[] = Array.isArray(body.metWords) ? body.metWords : [];
    const audioAssessment: SttAudioAssessment | undefined = body.audioAssessment;

    if (!userMessage) {
      return NextResponse.json(
        { error: "Vui lòng nói hoặc nhập câu tiếng Trung." },
        { status: 400 }
      );
    }

    if (!/[\u4e00-\u9fff]/.test(userMessage)) {
      const rejected = buildScriptedResponse(
        lessonNo,
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...rejected, mode: "input-rejected" });
    }

    const cfg = getTigerConfigForLesson(lessonNo);
    const { script, targetVocabulary } = cfg;
    const targetKeys = targetVocabulary.map((v) => v.hanzi);

    const currentExpectedStep =
      script[Math.max(0, Math.min(script.length - 2, turnNumber - 1))];
    const nextStep = getNextScriptStep(lessonNo, turnNumber, userMessage);

    const googleKey =
      process.env.GOOGLE_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (!googleKey) {
      const scripted = buildScriptedResponse(
        lessonNo,
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...scripted, mode: "script-fallback" });
    }

    const scriptSummary = script
      .map((s, idx) =>
        idx === 0
          ? `- Mở đầu AI: "${s.aiHanzi}" -> Học viên: "${s.expectedUserHanzi}"`
          : `- Lượt ${idx} AI: "${s.aiHanzi}" -> Học viên: "${s.expectedUserHanzi}"`
      )
      .join("\n");

    const systemPrompt = `Bạn là AI Coach "Tiểu Hổ" luyện đối thoại tiếng Trung HSK 1 (Bài ${lessonNo}) 1:1 theo kịch bản:
${scriptSummary}

Ở lượt ${turnNumber}/${TOTAL_SCRIPT_TURNS}, học viên vừa nói: "${userMessage}" (trả lời cho "${currentExpectedStep.aiHanzi}", mẫu chuẩn: "${currentExpectedStep.expectedUserHanzi}").
Thông tin chấm âm thanh từ STT (nếu có): ${JSON.stringify(audioAssessment || {})}.

YÊU CẦU:
1. Nhận xét ngắn gọn, cụ thể bằng tiếng Việt trong "feedback.comment".
2. Trong "feedback.weak_words", chỉ ra 1-2 từ trong câu học viên dễ phát âm sai hoặc vừa phát âm chưa tốt (kèm pinyin chuẩn và mô tả lỗi ngắn gọn bằng tiếng Việt; để mảng rỗng nếu điểm >= 97).

TRẢ VỀ JSON:
{
  "feedback": {
    "score": 92,
    "tone_score": 90,
    "fluency_score": 91,
    "comment": "nhận xét tiếng Việt ngắn gọn",
    "grammar_correct": true,
    "coach_tip": "mẹo tiếng Việt ngắn gọn",
    "weak_words": [
      { "word": "chữ Hán", "pinyin": "pinyin", "issue": "lỗi phát âm/thanh điệu cụ thể" }
    ]
  },
  "target_words_met": ["các từ thuộc [${targetKeys.join(", ")}] học viên đã dùng"]
}`;

    const geminiContents = [
      ...history.slice(-6).map((m) => ({
        role: m.role === "ai" ? "model" : "user",
        parts: [{ text: m.hanzi }],
      })),
      {
        role: "user",
        parts: [{ text: `Học viên vừa nói: "${userMessage}"` }],
      },
    ];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(
        googleKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: geminiContents,
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );

    if (!response.ok) {
      const scripted = buildScriptedResponse(
        lessonNo,
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...scripted, mode: "script-fallback" });
    }

    const completion = await response.json();
    const rawContent: string =
      completion.candidates?.[0]?.content?.parts?.find(
        (p: { text?: string }) => typeof p.text === "string"
      )?.text || "";

    let parsed: ChatApiResponse | null = null;
    try {
      parsed = JSON.parse(rawContent) as ChatApiResponse;
    } catch {
      const scripted = buildScriptedResponse(
        lessonNo,
        userMessage,
        turnNumber,
        existingMetWords,
        audioAssessment
      );
      return NextResponse.json({ ...scripted, mode: "script-fallback" });
    }
    const detectedFromInput = detectLessonTargetWords(lessonNo, userMessage);
    const sanitizedTargetWords = Array.from(
      new Set([
        ...existingMetWords,
        ...detectedFromInput,
        ...(Array.isArray(parsed.target_words_met)
          ? parsed.target_words_met.filter((w) => targetKeys.includes(w))
          : []),
      ])
    );

    const finalScore =
      audioAssessment?.pronunciation_score ?? parsed.feedback?.score ?? 92;
    const finalTone =
      audioAssessment?.tone_score ??
      parsed.feedback?.tone_score ??
      Math.max(84, finalScore - 2);
    const finalFluency =
      audioAssessment?.fluency_score ??
      parsed.feedback?.fluency_score ??
      Math.max(85, finalScore - 2);

    const mergedWeakWords =
      audioAssessment?.weak_words && audioAssessment.weak_words.length > 0
        ? audioAssessment.weak_words
        : Array.isArray(parsed.feedback?.weak_words) &&
          parsed.feedback.weak_words.length > 0
        ? parsed.feedback.weak_words.filter((w) => w.word && w.issue).slice(0, 2)
        : [];

    return NextResponse.json({
      ai_response_hanzi: nextStep.aiHanzi,
      ai_response_pinyin: nextStep.aiPinyin,
      ai_response_vi: nextStep.aiVi,
      smart_hints: nextStep.smartHints,
      feedback: {
        score: finalScore,
        tone_score: finalTone,
        fluency_score: finalFluency,
        comment:
          parsed.feedback?.comment ||
          `Phát âm câu "${userMessage}" rõ ràng, ngữ pháp phản hồi chính xác!`,
        grammar_correct: parsed.feedback?.grammar_correct ?? true,
        coach_tip: parsed.feedback?.coach_tip || nextStep.coachTip,
        weak_words: mergedWeakWords,
      },
      target_words_met: sanitizedTargetWords,
      is_finished: Boolean(nextStep.isFinished) || turnNumber >= TOTAL_SCRIPT_TURNS,
      mode: "gemini-3.5-flash",
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Không thể xử lý hội thoại lúc này.", detail: String(err) },
      { status: 500 }
    );
  }
}
