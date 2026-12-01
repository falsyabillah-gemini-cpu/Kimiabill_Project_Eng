import React from "react";
import { AbsoluteFill, Audio, Sequence, useVideoConfig } from "remotion";
import type { RemotionRenderProps } from "./types";
import { SceneCanvas } from "./components/SceneCanvas";
import { KaraokeCaptions } from "./components/KaraokeCaptions";

export const ShortsComposition: React.FC<RemotionRenderProps> = (props) => {
  const { fps, width } = useVideoConfig();
  const stageScale = width / 1080;

  return (
    <AbsoluteFill style={{ backgroundColor: "#060B16" }}>
      {/* Pre-mixed studio audio (Locked English TTS + SFX + subtle BGM) */}
      {props.audio_url ? <Audio src={props.audio_url} /> : null}

      {/* Virtual 1080x1920 design stage scaled proportionally for both 480p proxy and 1080p HD */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          flexShrink: 0,
          width: 1080,
          height: 1920,
          transform: `scale(${stageScale})`,
          transformOrigin: "top left",
          overflow: "hidden",
          fontFamily:
            "'Plus Jakarta Sans', 'Inter', 'Liberation Sans', 'DejaVu Sans', system-ui, sans-serif",
        }}
      >
        {props.segments.map((seg, idx) => {
          const from = Math.max(0, Math.round(seg.start_sec * fps));
          const dur = Math.max(1, Math.round(seg.duration_sec * fps));
          return (
            <Sequence key={seg.scene_id} from={from} durationInFrames={dur}>
              <SceneCanvas
                segment={seg}
                sceneIdx={idx}
                totalScenes={props.segments.length}
                title={props.title}
                discipline={props.discipline}
                sectionTag={props.section_tag}
                brandHandle={props.brand_handle || "@Bill_explains12"}
                requestedBy={props.requested_by}
                useMascot={props.use_mascot}
                mascotUrls={props.mascot_urls}
              />
            </Sequence>
          );
        })}

        <KaraokeCaptions
          wordTimings={props.word_timings}
          fallbackChunks={props.subtitles}
          fontSizeRatio={props.subtitle_font_size_ratio || 0.052}
        />
      </div>
    </AbsoluteFill>
  );
};
