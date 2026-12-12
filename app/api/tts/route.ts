import { NextRequest, NextResponse } from "next/server";

// In-memory WAV cache so repeated dialogue lines & 1.0x/0.75x replays return in <5ms without rate limits
const ttsAudioCache = new Map<string, Uint8Array>();

function wrapPcm16InWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text: string = typeof body.text === "string" ? body.text.trim() : "";
    const speed: number = body.speed === 0.75 ? 0.75 : 1.0;

    if (!text) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const cachedWav = ttsAudioCache.get(text);
    if (cachedWav) {
      return new NextResponse(Buffer.from(cachedWav), {
        status: 200,
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    const googleKey =
      process.env.GOOGLE_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();

    if (googleKey) {
      const ttsModels = ["gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts"];

      for (const modelName of ttsModels) {
        const geminiTtsRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            googleKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text }],
                },
              ],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: "Kore",
                    },
                  },
                },
              },
            }),
          }
        );

        if (geminiTtsRes.ok) {
          const data = await geminiTtsRes.json();
          const inlineData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData as
            | { mimeType?: string; data?: string }
            | undefined;

          if (inlineData?.data) {
            const rawBuffer = Buffer.from(inlineData.data, "base64");
            const mime = (inlineData.mimeType || "").toLowerCase();

            const wavBuffer =
              mime.includes("l16") || mime.includes("pcm")
                ? wrapPcm16InWav(rawBuffer, 24000)
                : rawBuffer;

            const bytes = new Uint8Array(wavBuffer);
            if (ttsAudioCache.size > 50) {
              const firstKey = ttsAudioCache.keys().next().value;
              if (firstKey) ttsAudioCache.delete(firstKey);
            }
            ttsAudioCache.set(text, bytes);

            return new NextResponse(Buffer.from(bytes), {
              status: 200,
              headers: {
                "Content-Type": "audio/wav",
                "Cache-Control": "public, max-age=3600",
              },
            });
          }
        }
      }
    }

    return NextResponse.json({
      fallback: true,
      text,
      speed,
      estimatedDurationSec: Math.max(2, Math.round((text.length * 0.24) / speed)),
    });
  } catch {
    return NextResponse.json({
      fallback: true,
      text: "你好！",
      speed: 1.0,
      estimatedDurationSec: 2,
    });
  }
}
