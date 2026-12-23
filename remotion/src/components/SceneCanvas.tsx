import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { MascotUrls, TimelineSegment } from "../types";
import { ClosingSubscribePill, HookTitleBanner, MascotPairOverlay, TopHud } from "./BrandHud";
import { ScientificMechanismCard } from "./ScientificMechanisms";

interface SceneCanvasProps {
  segment: TimelineSegment;
  sceneIdx: number;
  totalScenes: number;
  title: string;
  discipline: string;
  sectionTag: string;
  brandHandle?: string;
  requestedBy?: string | null;
  useMascot: boolean;
  mascotUrls: MascotUrls;
}

const LabGridBackdrop: React.FC<{ discipline: string }> = ({ discipline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const d = (discipline || "").toLowerCase();
  const accent =
    d === "engineering" || d === "fisika"
      ? "#3884FF"
      : d === "biotech" || d === "biologi"
        ? "#24C47C"
        : d === "energy" || d === "medisinal"
          ? "#FF842A"
          : d === "materials" || d === "matematika"
            ? "#8B5CF6"
            : "#38D9FF";

  const driftY = (t * 28) % 80;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 35%, #122447 0%, #0A1328 58%, #050914 100%)",
      }}
    >
      {/* Subtle laboratory scientific grid */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, opacity: 0.24 }}
      >
        <defs>
          <pattern
            id="labgrid"
            width="80"
            height="80"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(0, ${driftY})`}
          >
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke={accent} strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#labgrid)" />
      </svg>

      {/* Ambient scientific nodes floating softly in backdrop */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const bx = 140 + ((i * 193) % 800);
        const by = 260 + ((i * 271) % 1300) + Math.sin(t * 1.4 + i) * 35;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: bx,
              top: by,
              width: 14 + (i % 3) * 8,
              height: 14 + (i % 3) * 8,
              borderRadius: "50%",
              background: accent,
              opacity: 0.22,
              boxShadow: `0 0 22px ${accent}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const SceneCanvas: React.FC<SceneCanvasProps> = ({
  segment,
  sceneIdx,
  totalScenes,
  title,
  discipline,
  sectionTag,
  brandHandle = "@Bill_explains12",
  requestedBy,
  useMascot,
  mascotUrls,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const isFirst = sceneIdx === 0;
  const isLast = sceneIdx === totalScenes - 1;
  const isRemotionFull = segment.visual_mode === "remotion_full_science" || !segment.footage_url;

  // Dynamic Ken-Burns scale + directional pan so real clips & photo stills always feel alive
  const motionScale =
    segment.motion === "slow_zoom_out"
      ? interpolate(frame, [0, Math.max(1, durationInFrames)], [1.16, 1.02])
      : segment.motion === "static"
        ? interpolate(frame, [0, Math.max(1, durationInFrames)], [1.04, 1.11])
        : interpolate(frame, [0, Math.max(1, durationInFrames)], [1.02, 1.15]);

  const panX =
    sceneIdx % 3 === 1
      ? interpolate(frame, [0, Math.max(1, durationInFrames)], [-18, 18])
      : sceneIdx % 3 === 2
        ? interpolate(frame, [0, Math.max(1, durationInFrames)], [18, -18])
        : 0;
  const panY =
    sceneIdx % 2 === 0
      ? interpolate(frame, [0, Math.max(1, durationInFrames)], [10, -10])
      : interpolate(frame, [0, Math.max(1, durationInFrames)], [-8, 8]);

  // Crisp 5-frame cut/snap pattern-interrupt transition between scenes
  const wipeProgress =
    sceneIdx > 0
      ? interpolate(frame, [0, 5], [0, 1], { extrapolateRight: "clamp" })
      : 1;
  const cutSnapScale =
    sceneIdx > 0
      ? interpolate(frame, [0, 6], [1.05, 1.0], { extrapolateRight: "clamp" })
      : 1.0;

  const startFromFrames = Math.max(0, Math.round((segment.footage_start_offset || 0) * fps));

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        opacity: wipeProgress,
        transform: `scale(${cutSnapScale})`,
      }}
    >
      {/* Layer 1: Either Real Footage OR Full Remotion Scientific Simulation Backdrop */}
      {isRemotionFull ? (
        <LabGridBackdrop discipline={discipline} />
      ) : (
        <AbsoluteFill style={{ backgroundColor: "#060B16" }}>
          <OffthreadVideo
            src={segment.footage_url}
            startFrom={startFromFrames}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${motionScale}) translate(${panX}px, ${panY}px)`,
            }}
          />
          {/* Top & Bottom subtle readability vignettes */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(6,11,22,0.58) 0%, rgba(6,11,22,0.06) 22%, rgba(6,11,22,0.08) 62%, rgba(6,11,22,0.72) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      {/* Layer 2: Clean TopHud (null by default for creator-first look) */}
      <TopHud
        sectionTag={sectionTag}
        discipline={discipline}
        sceneIdx={sceneIdx}
        totalScenes={totalScenes}
        brandHandle={brandHandle}
        requestedBy={requestedBy}
      />

      {/* Layer 3: Max 1 primary visual element per frame (either 0-3s Hook banner OR Middle-Scene Mechanism card) */}
      {isFirst && !segment.mechanism && (
        <HookTitleBanner
          title={title}
          sectionTag={sectionTag}
          discipline={discipline}
          requestedBy={requestedBy}
        />
      )}

      {!isFirst && !isLast && segment.mechanism ? (
        <ScientificMechanismCard
          mechanism={segment.mechanism}
          discipline={discipline}
          variant={isRemotionFull ? "full_canvas" : "overlay"}
        />
      ) : !isFirst && !isLast && isRemotionFull && segment.overlay_badge ? (
        <ScientificMechanismCard
          mechanism={{
            kind: "minimal_formula_badge",
            title: "SCIENCE CONCEPT",
            actor_a: segment.overlay_badge,
            actor_b: "",
            result: segment.overlay_badge,
            caption: "",
          }}
          discipline={discipline}
          variant="full_canvas"
        />
      ) : null}

      {/* Layer 4: Mascots ONLY if explicitly enabled AND frame has no mechanism/hook card */}
      {useMascot && !isFirst && !segment.mechanism && (
        <MascotPairOverlay
          poseType={isLast ? "celebrate" : "explain"}
          side={sceneIdx % 2 === 1 ? "left" : "right"}
          mascotUrls={mascotUrls}
        />
      )}

      {/* Layer 5: Minimal subtle Closing Pill on final ~1.35s */}
      {isLast && (
        <ClosingSubscribePill
          durationSec={segment.duration_sec}
          requestedBy={requestedBy}
        />
      )}
    </AbsoluteFill>
  );
};
