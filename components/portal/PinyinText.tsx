"use client";

import React, { useMemo } from "react";
import { pinyin } from "pinyin-pro";

interface PinyinTextProps {
  text: string;
  showPinyin?: boolean;
  showColors?: boolean;
  className?: string;
}

export function PinyinText({
  text,
  showPinyin = true,
  showColors = true,
  className = "",
}: PinyinTextProps) {
  const tokens = useMemo(() => {
    if (!text) return [];
    try {
      return pinyin(text, { type: "all" });
    } catch {
      return [];
    }
  }, [text]);

  if (!text) return null;
  if (tokens.length === 0) {
    return <p className={`pinyin-reader ${className}`}>{text}</p>;
  }

  return (
    <p className={`pinyin-reader ${className}`}>
      {tokens.map((tok, idx) => {
        if (tok.origin === "\n") {
          return <br key={idx} />;
        }
        if (!tok.isZh) {
          return <span key={idx}>{tok.origin}</span>;
        }
        if (!showPinyin) {
          return <span key={idx}>{tok.origin}</span>;
        }
        const toneClass = showColors ? `tone-${tok.num ?? 0}` : undefined;
        return (
          <ruby key={idx}>
            {tok.origin}
            <rt className={toneClass}>{tok.pinyin}</rt>
          </ruby>
        );
      })}
    </p>
  );
}
