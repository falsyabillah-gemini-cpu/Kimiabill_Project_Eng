import React, { useMemo } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { SubtitleChunk, WordTiming } from "../types";

interface Props {
  wordTimings: WordTiming[];
  fallbackChunks: SubtitleChunk[];
  fontSizeRatio: number;
}

interface WordGroup {
  start: number;
  end: number;
  words: WordTiming[];
}

export const KaraokeCaptions: React.FC<Props> = ({
  wordTimings,
  fallbackChunks,
  fontSizeRatio,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const groups: WordGroup[] = useMemo(() => {
    if (wordTimings && wordTimings.length > 0) {
      const out: WordGroup[] = [];
      let buf: WordTiming[] = [];
      let chars = 0;

      const flush = () => {
        if (buf.length === 0) return;
        out.push({
          start: buf[0].start,
          end: Math.max(buf[buf.length - 1].end, buf[0].start + 0.25),
          words: buf,
        });
        buf = [];
        chars = 0;
      };

      for (const wt of wordTimings) {
        const gap = buf.length > 0 ? wt.start - buf[buf.length - 1].end : 0;
        const prevEnds = buf.length > 0 && /[.,!?]$/.test(buf[buf.length - 1].word);
        if (
          buf.length > 0 &&
          (gap > 0.22 || buf.length >= 4 || chars + wt.word.length + 1 > 24 || prevEnds)
        ) {
          flush();
        }
        buf.push(wt);
        chars += wt.word.length + 1;
      }
      flush();
      return out;
    }

    return (fallbackChunks || []).map((ch) => {
      const words = ch.text.split(/\s+/).filter(Boolean);
      const dur = Math.max(0.25, ch.end - ch.start);
      const step = words.length > 0 ? dur / words.length : dur;
      return {
        start: ch.start,
        end: ch.end,
        words: words.map((w, idx) => ({
          start: ch.start + idx * step,
          end: ch.start + (idx + 1) * step,
          word: w,
        })),
      };
    });
  }, [wordTimings, fallbackChunks]);

  const activeGroup = groups.find((g) => t >= g.start && t <= g.end + 0.08);
  if (!activeGroup) return null;

  const enterFrame = Math.max(0, Math.round((t - activeGroup.start) * fps));
  const pop = spring({
    frame: enterFrame,
    fps,
    config: { damping: 14, stiffness: 220, mass: 0.45 },
  });

  const fontSize = Math.max(46, Math.round(1080 * Math.min(0.06, Math.max(0.048, fontSizeRatio))));

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 148,
        bottom: 460,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        transform: `scale(${0.92 + 0.08 * pop})`,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "10px 18px",
          background: "rgba(6, 11, 22, 0.56)",
          borderRadius: 22,
          padding: "12px 24px",
          boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
        }}
      >
        {activeGroup.words.map((w, idx) => {
          const isSpoken = t >= w.start && t <= w.end + 0.06;
          const isPassed = t > w.end + 0.06;
          return (
            <span
              key={`${idx}-${w.word}`}
              style={{
                fontSize,
                fontWeight: 900,
                lineHeight: 1.15,
                color: isSpoken ? "#FFD633" : isPassed ? "#FFFFFF" : "#E2E8F0",
                textShadow:
                  "0 4px 0 #090D18, -2px -2px 0 #090D18, 2px -2px 0 #090D18, -2px 2px 0 #090D18, 2px 2px 0 #090D18",
                transform: isSpoken ? "scale(1.08)" : "scale(1)",
                margin: isSpoken ? "0 4px" : "0",
                display: "inline-block",
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
