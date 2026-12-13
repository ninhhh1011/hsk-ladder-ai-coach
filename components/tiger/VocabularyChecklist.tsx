"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Volume2 } from "lucide-react";
import { TARGET_VOCABULARY, TargetVocabItem } from "@/lib/lessonData";

interface VocabularyChecklistProps {
  metWords: string[];
  vocabulary?: TargetVocabItem[];
  onPlayWord?: (hanzi: string) => void;
}

export default function VocabularyChecklist({
  metWords,
  vocabulary = TARGET_VOCABULARY,
  onPlayWord,
}: VocabularyChecklistProps) {
  const [isOpen, setIsOpen] = useState(false);
  const metCount = vocabulary.filter((v) => metWords.includes(v.hanzi)).length;

  return (
    <section className="rounded-2xl border border-[#EFE2D6] bg-white p-4 sm:p-5 shadow-card">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className={`flex w-full items-center justify-between gap-2 text-left ${isOpen ? "mb-3.5" : ""}`}
      >
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
            TỪ VỰNG MỤC TIÊU (HSK 1)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isOpen ? `Dùng từ trong lúc nói để hoàn thành (${metCount}/${vocabulary.length})` : "Nhấn để xem danh sách từ vựng"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-full bg-[#FFF2EB] px-2.5 py-1 text-xs font-bold text-[#E86B4D]">
            {metCount}/{vocabulary.length}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {isOpen && (
      <ul className="space-y-2">
        {vocabulary.map((item) => {
          const isMet = metWords.includes(item.hanzi);
          return (
            <li key={item.hanzi}>
              <button
                type="button"
                onClick={() => onPlayWord?.(item.hanzi)}
                title={`Nghe phát âm: ${item.hanzi} (${item.pinyin}) - ${item.meaningVi}`}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-all ${
                  isMet
                    ? "bg-[#ECFDF5] border border-[#10B981]/25 text-[#1E293B]"
                    : "bg-[#FAF6F0]/70 border border-transparent hover:border-[#EAD8C9] hover:bg-[#FFF2EB]/60 text-[#1E293B]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      isMet
                        ? "border-[#E86B4D] bg-[#E86B4D] text-white shadow-sm"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isMet && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>

                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[15px] font-bold tracking-wide text-[#1E293B]">
                        {item.hanzi}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        ({item.pinyin})
                      </span>
                    </div>
                    <span className="block text-[11px] text-slate-400">
                      {item.meaningVi}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isMet ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                      ✓ Đã nói
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                      Chưa dùng
                    </span>
                  )}
                  <Volume2 className="h-3.5 w-3.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#E86B4D]" />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      )}
    </section>
  );
}
