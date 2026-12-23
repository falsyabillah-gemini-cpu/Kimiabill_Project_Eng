import React from "react";
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MascotUrls } from "../types";

interface TopHudProps {
  sectionTag: string;
  discipline: string;
  sceneIdx: number;
  totalScenes: number;
  brandHandle?: string;
  requestedBy?: string | null;
}

export const TopHud: React.FC<TopHudProps> = () => {
  // Clean creator-first frameless look: zero generic AI top-left / top-right corner badges
  return null;
};

export const HookTitleBanner: React.FC<{
  title: string;
  sectionTag: string;
  discipline: string;
  requestedBy?: string | null;
}> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // Clean 0-3.2s kinetic typography inside safe zone (clear of top, right icon rail, and bottom UI)
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 170 } });
  const fadeOut = t > 2.7 ? interpolate(t, [2.7, 3.2], [1, 0], { extrapolateRight: "clamp" }) : 1;
  if (fadeOut <= 0.02 || !title) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 148,
        top: 760,
        opacity: enter * fadeOut,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
        background: "rgba(9, 14, 26, 0.80)",
        borderLeft: "8px solid #FFD633",
        borderRadius: 14,
        padding: "16px 22px",
        boxShadow: "0 12px 28px rgba(0, 0, 0, 0.52)",
        textAlign: "left",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          color: "#FFFFFF",
          fontSize: 38,
          fontWeight: 900,
          lineHeight: 1.18,
          letterSpacing: -0.3,
        }}
      >
        {title}
      </div>
    </div>
  );
};

export const ClosingSubscribePill: React.FC<{
  durationSec: number;
  requestedBy?: string | null;
}> = ({ durationSec, requestedBy }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // Appears only in final ~1.35s safely above subtitles (bottom >= 585, clear of right icon rail)
  if (t < Math.max(0.5, durationSec - 1.35)) return null;
  const pop = spring({
    frame: Math.max(0, Math.round((t - Math.max(0.5, durationSec - 1.35)) * fps)),
    fps,
    config: { damping: 12, stiffness: 190 },
  });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 585,
        left: 110,
        right: 165,
        transform: `scale(${0.90 + 0.10 * pop})`,
        background: "rgba(238, 66, 92, 0.94)",
        border: "3px solid #FFFFFF",
        borderRadius: 14,
        padding: "10px 18px",
        textAlign: "center",
        color: "#FFFFFF",
        fontSize: 22,
        fontWeight: 900,
        boxShadow: "0 12px 26px rgba(0,0,0,0.48)",
        pointerEvents: "none",
      }}
    >
      {requestedBy ? "🔔 SUBSCRIBE • YOUR REQUEST NEXT!" : "🔔 SUBSCRIBE • BILL EXPLAINS"}
    </div>
  );
};

export const MascotPairOverlay: React.FC<{
  poseType: "curious" | "explain" | "celebrate";
  side?: "both" | "left" | "right";
  mascotUrls: MascotUrls;
}> = ({ poseType, side = "both", mascotUrls }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bob = Math.sin((frame / fps) * 3.5) * 6;

  const leftUrl =
    poseType === "curious"
      ? mascotUrls.male_curious
      : poseType === "celebrate"
        ? mascotUrls.male_celebrate
        : mascotUrls.male_explain;
  const rightUrl =
    poseType === "curious"
      ? mascotUrls.female_curious
      : poseType === "celebrate"
        ? mascotUrls.female_celebrate
        : mascotUrls.female_explain;

  return (
    <>
      {(side === "both" || side === "left") && leftUrl ? (
        <Img
          src={leftUrl}
          style={{
            position: "absolute",
            left: 22,
            bottom: 155 + bob,
            height: 175,
            objectFit: "contain",
            pointerEvents: "none",
            filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.45))",
          }}
        />
      ) : null}
      {(side === "both" || side === "right") && rightUrl ? (
        <Img
          src={rightUrl}
          style={{
            position: "absolute",
            right: 22,
            bottom: 155 - bob,
            height: 175,
            objectFit: "contain",
            pointerEvents: "none",
            filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.45))",
          }}
        />
      ) : null}
    </>
  );
};
