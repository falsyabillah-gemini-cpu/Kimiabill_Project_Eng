import React from "react";
import { Composition } from "remotion";
import { ShortsComposition } from "./ShortsComposition";
import type { RemotionRenderProps } from "./types";

const DEFAULT_PROPS: RemotionRenderProps = {
  title: "Bill Explains Sci-Tech",
  discipline: "gadgets",
  section_tag: "EVERYDAY_TECH",
  section_tagline: "EVERYDAY SCI & TECH",
  brand_handle: "@Bill_explains12",
  brand_spoken_name: "Bill Explains",
  requested_by: null,
  use_mascot: false,
  mascot_urls: {},
  audio_url: "",
  total_duration_sec: 30,
  segments: [],
  subtitles: [],
  word_timings: [],
  subtitle_font_size_ratio: 0.052,
  render_width: 1080,
  render_height: 1920,
  render_fps: 30,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="BillExplainsShorts"
      component={ShortsComposition as unknown as React.ComponentType<Record<string, unknown>>}
      durationInFrames={900}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }) => {
        const fps = Number(props.render_fps || 30);
        const width = Number(props.render_width || 1080);
        const height = Number(props.render_height || 1920);
        const durSec = Math.max(1, Number(props.total_duration_sec || 30));
        return {
          fps,
          width,
          height,
          durationInFrames: Math.max(15, Math.ceil(durSec * fps)),
        };
      }}
    />
  );
};
