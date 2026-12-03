export interface MechanismVisual {
  kind: string;
  title: string;
  actor_a: string;
  actor_b: string;
  result: string;
  caption?: string;
  preset_id?: string | null;
  accent_color?: string | null;
  condition_badge?: string;
  mechanism_note?: string;
}

export interface TimelineSegment {
  scene_id: string;
  start_sec: number;
  end_sec: number;
  duration_sec: number;
  footage_url: string;
  footage_start_offset: number;
  footage_source: string;
  visual_mode: "footage_with_overlay" | "remotion_full_science";
  narration: string;
  overlay_badge?: string | null;
  mechanism?: MechanismVisual | null;
  motion: string;
}

export interface WordTiming {
  start: number;
  end: number;
  word: string;
}

export interface SubtitleChunk {
  start: number;
  end: number;
  text: string;
}

export interface MascotUrls {
  male_curious?: string;
  female_curious?: string;
  male_explain?: string;
  female_explain?: string;
  male_celebrate?: string;
  female_celebrate?: string;
}

export interface RemotionRenderProps {
  title: string;
  discipline: string;
  section_tag: string;
  section_tagline?: string;
  brand_handle?: string;
  brand_spoken_name?: string;
  requested_by?: string | null;
  use_mascot: boolean;
  mascot_urls: MascotUrls;
  audio_url: string;
  total_duration_sec: number;
  segments: TimelineSegment[];
  subtitles: SubtitleChunk[];
  word_timings: WordTiming[];
  subtitle_font_size_ratio: number;
  render_width?: number;
  render_height?: number;
  render_fps?: number;
}
