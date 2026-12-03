"""Agent 4 Remotion Hybrid Renderer Bridge for Bill_Explains (@Bill_explains12).

Bridges Python's RenderPlan (TTS audio, real B-roll footage, selective fallback flags,
scientifically grounded MechanismVisual specs, and WordBoundary timings) into the
React/Remotion 9:16 video engine in `remotion/`, with deterministic FFmpeg audio
mixing and automatic fallback to the Pillow hybrid renderer if Node/Chromium is
unavailable (`REMOTION_STRICT=true` disables fallback for strict tests).
"""
from __future__ import annotations

import json
import mimetypes
import os
import subprocess
import threading
from functools import partial
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Optional

from src.brand_config import get_brand_handle, get_brand_spoken_name
from src.state import RenderPlan
from src.tools.mechanistic_animator import render_hybrid_science_video
from src.tools.video_renderer import _build_contact_sheet, _mix_audio

BASE_DIR = Path(__file__).resolve().parent.parent.parent
REMOTION_DIR = BASE_DIR / "remotion"
REMOTION_RENDER_SCRIPT = REMOTION_DIR / "scripts" / "render.mjs"


class _RangeMediaHandler(BaseHTTPRequestHandler):
    """Lightweight read-only media server supporting HTTP Range (206) requests for Chromium/Remotion."""

    def __init__(self, *args, media_map: dict[str, Path], **kwargs):
        self.media_map = media_map
        super().__init__(*args, **kwargs)

    def log_message(self, format: str, *args) -> None:
        return  # Keep logs clean

    def do_HEAD(self) -> None:
        self._serve(send_body=False)

    def do_GET(self) -> None:
        self._serve(send_body=True)

    def _serve(self, send_body: bool) -> None:
        clean_path = self.path.split("?", 1)[0].lstrip("/")
        target = self.media_map.get(clean_path)
        if not target or not target.exists() or not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Media not found")
            return

        file_size = target.stat().st_size
        ctype, _ = mimetypes.guess_type(str(target))
        ctype = ctype or "application/octet-stream"

        range_hdr = self.headers.get("Range")
        start = 0
        end = max(0, file_size - 1)
        status = HTTPStatus.OK

        if range_hdr and range_hdr.startswith("bytes="):
            spec = range_hdr.replace("bytes=", "", 1).split(",", 1)[0].strip()
            if "-" in spec:
                s_part, e_part = spec.split("-", 1)
                if s_part:
                    start = max(0, int(s_part))
                if e_part:
                    end = min(file_size - 1, int(e_part))
                elif s_part:
                    end = max(start, file_size - 1)
                if start <= end < file_size:
                    status = HTTPStatus.PARTIAL_CONTENT

        length = max(0, end - start + 1) if file_size > 0 else 0
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if status == HTTPStatus.PARTIAL_CONTENT:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        if send_body and length > 0:
            try:
                with open(target, "rb") as fh:
                    fh.seek(start)
                    remaining = length
                    while remaining > 0:
                        chunk = fh.read(min(65536, remaining))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                return


def is_remotion_available() -> bool:
    """Return True when the Remotion studio dependencies and render script exist."""
    if os.environ.get("DISABLE_REMOTION_RENDERER", "").lower() == "true":
        return False
    return (
        REMOTION_RENDER_SCRIPT.exists()
        and (REMOTION_DIR / "node_modules" / "@remotion" / "renderer").exists()
    )


def _mascot_file_map(mascots_dir: Path, use_mascot: bool) -> dict[str, Path]:
    if not use_mascot or not mascots_dir.exists():
        return {}
    mapping: dict[str, Path] = {}
    for key in (
        "male_curious",
        "female_curious",
        "male_explain",
        "female_explain",
        "male_celebrate",
        "female_celebrate",
    ):
        p = mascots_dir / f"{key}.png"
        if p.exists():
            mapping[key] = p
    return mapping


def render_remotion_hybrid_science_video(
    plan: RenderPlan,
    work_dir: Path,
    output_mp4: Path,
    bgm_path: Optional[str] = None,
    mascots_dir: Optional[Path] = None,
    use_mascot: bool = True,
) -> tuple[str, str]:
    """Render 9:16 video via Remotion when available, falling back cleanly to Pillow hybrid renderer."""
    work_dir.mkdir(parents=True, exist_ok=True)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    strict_remotion = os.environ.get("REMOTION_STRICT", "").lower() == "true"

    if plan.renderer_engine == "pillow_hybrid" or not is_remotion_available():
        if strict_remotion and not is_remotion_available():
            raise RuntimeError("Remotion dependencies not installed under remotion/node_modules")
        return render_hybrid_science_video(
            plan=plan,
            work_dir=work_dir,
            output_mp4=output_mp4,
            bgm_path=bgm_path,
            mascots_dir=mascots_dir,
            use_mascot=use_mascot,
        )

    is_final = plan.resolution_mode == "final_1080p"
    width, height, fps, crf = (1080, 1920, 30, 20) if is_final else (480, 854, 15, 24)
    seg_dir = work_dir / f"remotion_{plan.resolution_mode}_v{plan.version}"
    seg_dir.mkdir(parents=True, exist_ok=True)

    mixed_wav = seg_dir / "mixed_audio.wav"
    _mix_audio(plan, bgm_path=bgm_path, out_audio_wav=mixed_wav)

    media_map: dict[str, Path] = {}
    url_base = ""

    def reg_file(tag: str, p: Path) -> str:
        ext = p.suffix or ".bin"
        key = f"media/{tag}{ext}"
        media_map[key] = p.resolve()
        return key

    audio_rel = reg_file("mixed_audio", mixed_wav)

    mascots_path = mascots_dir or (BASE_DIR / "assets" / "mascots")
    mascot_rels: dict[str, str] = {}
    for m_key, m_file in _mascot_file_map(mascots_path, use_mascot).items():
        mascot_rels[m_key] = reg_file(f"mascot_{m_key}", m_file)

    seg_rels: list[tuple[int, str]] = []
    for idx, seg in enumerate(plan.segments):
        fp = Path(seg.footage_path) if seg.footage_path else Path("")
        rel = reg_file(f"scene_{idx}_{seg.scene_id}", fp) if (seg.footage_path and fp.exists() and fp.is_file()) else ""
        seg_rels.append((idx, rel))

    handler = partial(_RangeMediaHandler, media_map=media_map)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    url_base = f"http://127.0.0.1:{port}/"
    srv_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    srv_thread.start()

    try:
        props_payload = {
            "title": plan.title,
            "discipline": plan.discipline,
            "section_tag": plan.section_tag,
            "section_tagline": plan.section_tagline,
            "brand_handle": get_brand_handle(),
            "brand_spoken_name": get_brand_spoken_name(),
            "requested_by": plan.requested_by,
            "use_mascot": bool(use_mascot and plan.use_mascot),
            "mascot_urls": {k: f"{url_base}{rel}" for k, rel in mascot_rels.items()},
            "audio_url": f"{url_base}{audio_rel}",
            "total_duration_sec": plan.total_duration_sec,
            "subtitle_font_size_ratio": plan.subtitle_font_size_ratio,
            "render_width": width,
            "render_height": height,
            "render_fps": fps,
            "subtitles": [s.model_dump() for s in plan.subtitles],
            "word_timings": [w.model_dump() for w in plan.word_timings],
            "segments": [
                {
                    "scene_id": seg.scene_id,
                    "start_sec": seg.start_sec,
                    "end_sec": seg.end_sec,
                    "duration_sec": seg.duration_sec,
                    "footage_url": f"{url_base}{rel}" if rel else "",
                    "footage_start_offset": seg.footage_start_offset,
                    "footage_source": seg.footage_source,
                    "visual_mode": seg.visual_mode,
                    "narration": seg.narration,
                    "overlay_badge": seg.overlay_badge,
                    "mechanism": seg.mechanism.model_dump() if seg.mechanism else None,
                    "motion": seg.motion,
                }
                for seg, (_, rel) in zip(plan.segments, seg_rels)
            ],
        }

        props_json = seg_dir / "remotion_props.json"
        props_json.write_text(json.dumps(props_payload, ensure_ascii=False, indent=2), encoding="utf-8")

        cmd = [
            "node",
            str(REMOTION_RENDER_SCRIPT),
            "--props",
            str(props_json),
            "--out",
            str(output_mp4),
            "--crf",
            str(crf),
            "--concurrency",
            os.environ.get("REMOTION_CONCURRENCY", "2"),
        ]
        res = subprocess.run(cmd, cwd=str(REMOTION_DIR), capture_output=True, text=True)
        if res.returncode != 0 or not output_mp4.exists():
            err_tail = (res.stderr or res.stdout or "unknown error")[-800:]
            if strict_remotion:
                raise RuntimeError(f"Remotion render failed: {err_tail}")
            print(f"[remotion] Render failed ({err_tail}); falling back cleanly to Pillow hybrid renderer...")
            return render_hybrid_science_video(
                plan=plan,
                work_dir=work_dir,
                output_mp4=output_mp4,
                bgm_path=bgm_path,
                mascots_dir=mascots_dir,
                use_mascot=use_mascot,
            )

        sheet_path = output_mp4.with_name(f"{output_mp4.stem}_contact_sheet.jpg")
        _build_contact_sheet(output_mp4, plan.segments, sheet_path)
        return str(output_mp4), str(sheet_path)
    finally:
        httpd.shutdown()
        httpd.server_close()
