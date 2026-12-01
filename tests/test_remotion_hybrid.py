"""Comprehensive verification suite for the Selective Hybrid Remotion 9:16 Engine."""
from __future__ import annotations

import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from src.state import (
    Agent3Output,
    Agent6Output,
    EpisodeState,
    MechanismVisual,
    RenderPlan,
    SceneAsset,
    SceneSpec,
    SubtitleChunk,
    TimelineSegment,
    WordTiming,
)
from src.tools.asset_scout import _is_clean_real_title
from src.tools.qa_gate import lint_agent3_storyboard, run_gate0_checks
from src.tools.remotion_renderer import (
    is_remotion_available,
    render_remotion_hybrid_science_video,
)
from src.tools.tts_engine import SceneVoiceResult, _aligned_english_word_timings


def _make_scene(
    scene_id: str,
    narration: str,
    kind: str = "electron_transfer",
    title: str = "ELECTRON FLOW",
    actor_a: str = "Anode Li",
    actor_b: str = "Cathode",
    result: str = "Current Output",
    allow_remotion_visual: bool = False,
    condition_badge: str = "",
    mechanism_note: str = "",
) -> SceneSpec:
    return SceneSpec(
        scene_id=scene_id,
        narration=narration,
        visual_query="smartphone battery charging",
        overlay_badge="Li-ion Flow",
        allow_remotion_visual=allow_remotion_visual,
        mechanism=MechanismVisual(
            kind=kind,  # type: ignore[arg-type]
            title=title,
            actor_a=actor_a,
            actor_b=actor_b,
            result=result,
            condition_badge=condition_badge,
            mechanism_note=mechanism_note,
        ),
    )


class TestRemotionHybridEngine(unittest.TestCase):
    def test_mechanism_validation_and_green_screen_filter(self) -> None:
        with self.assertRaises(ValueError):
            MechanismVisual(
                kind="electron_transfer",
                title="TEST CELL",
                actor_a="Anode",
                actor_b="Molecule B",
                result="Voltage",
            )
        with self.assertRaises(ValueError):
            MechanismVisual(
                kind="electron_transfer",
                title="TEST CELL",
                actor_a="Anode",
                actor_b="Cathode",
                result="Voltage",
                condition_badge="SIMULASI",
            )
        self.assertFalse(_is_clean_real_title("Green Screen Battery Animation"))
        self.assertFalse(_is_clean_real_title("Greenscreen laboratory flask"))
        self.assertTrue(_is_clean_real_title("Close up water droplet on pan"))

    def test_lint_scans_condition_badge_and_mechanism_note(self) -> None:
        s1 = _make_scene(
            "scene_1",
            "Why do two people inside a small room of just twenty three strangers almost always share the exact same birthday together?",
            kind="math_geometry",
            title="BIRTHDAY PARADOX",
            actor_a="23 People",
            actor_b="Pairs",
            result="50.7% Match Rate",
            condition_badge="C(23,2) = 253",
            mechanism_note="Pairwise combinations scale quadratically",
        )
        s2 = _make_scene(
            "scene_2",
            "Most people instinctively guess dividing twenty three by three hundred sixty five calendar days gives tiny single digit odds right?",
            kind="concept_comparison",
            title="LINEAR VS PAIRS",
            actor_a="23 / 365",
            actor_b="253 Pairs",
            result="11x More Chances",
        )
        s3 = _make_scene(
            "scene_3",
            "Every single new guest creates fresh comparison pairs with every other person already waiting inside that crowded room right now.",
            kind="process_flow",
            title="PAIR EXPANSION",
            actor_a="New Guest",
            actor_b="Prior Guests",
            result="P = 50.7% Hit",
        )
        s4 = _make_scene(
            "scene_4",
            "That quadratic jump reaches two hundred fifty three independent birthday checks flipping probability intuition upside down. Subscribe to Bill Explains!",
            kind="highlight_stat",
            title="THE RESULT",
            actor_a="23 People",
            actor_b="",
            result="Over 50% Odds",
        )
        ep = Agent3Output(
            episode_slug="birthday-paradox-math",
            title="Why 23 People Beat Odds?!",
            caption_social="Wait till the 253 pairs math hits. Subscribe to Bill Explains!",
            hashtags=["#billexplains", "#science"],
            scenes=[s1, s2, s3, s4],
        )
        self.assertEqual(lint_agent3_storyboard(ep), [])

        s1.mechanism.mechanism_note = "SIMULASI probabilitas klasik"
        errs = lint_agent3_storyboard(ep)
        self.assertTrue(any("mechanism_note" in e for e in errs))

    def test_word_timing_alignment_variants(self) -> None:
        evs = [(0.05, 0.35, "Light"), (0.36, 0.72, "bends"), (0.74, 1.15, "fast.")]
        wt = _aligned_english_word_timings("Light bends fast.", evs, offset_sec=4.0, speech_duration=1.5)
        self.assertEqual([w.word for w in wt], ["Light", "bends", "fast."])
        self.assertGreaterEqual(wt[0].start, 4.0)
        self.assertLessEqual(wt[-1].end, 5.5)

        # Mismatched count still preserves envelope and covers all words
        wt_mis = _aligned_english_word_timings("Water boils at 100 degrees C.", evs, offset_sec=2.0, speech_duration=2.0)
        self.assertEqual(len(wt_mis), 6)
        self.assertGreaterEqual(wt_mis[0].start, 2.0)
        self.assertLessEqual(wt_mis[-1].end, 4.0)

        # Empty events fallback
        wt_fb = _aligned_english_word_timings("Electrons jump across gaps.", [], offset_sec=1.0, speech_duration=1.8)
        self.assertEqual(len(wt_fb), 4)
        self.assertGreater(wt_fb[-1].end, wt_fb[0].start)

    def test_selective_remotion_visual_mode_capping(self) -> None:
        from src.pipeline import build_render_plan

        s1 = _make_scene("scene_1", "Hook question here.", allow_remotion_visual=True)
        s2 = _make_scene("scene_2", "Middle micro one.", kind="receptor_binding", allow_remotion_visual=True)
        s3 = _make_scene("scene_3", "Middle tier3 fallback.", kind="process_flow", allow_remotion_visual=False)
        s4 = _make_scene("scene_4", "Middle over-cap scene.", kind="phase_transition", allow_remotion_visual=True)
        s5 = _make_scene("scene_5", "Final CTA subscribe.", kind="highlight_stat", actor_b="", allow_remotion_visual=True)

        ep = EpisodeState(
            episode_id="ep_selective_test",
            agent3=Agent3Output(
                episode_slug="selective-test",
                title="Why Does This Happen?!",
                caption_social="Subscribe to Bill Explains!",
                hashtags=["#science"],
                scenes=[s1, s2, s3, s4, s5],
            ),
            agent6=Agent6Output(
                assets=[
                    SceneAsset(scene_id="scene_1", footage_path="/tmp/s1.mp4", source="pexels", source_url="https://ex/1", license="Free", duration_sec=5.0, width=1080, height=1920),
                    SceneAsset(scene_id="scene_2", footage_path="/tmp/s2.mp4", source="pixabay", source_url="https://ex/2", license="Free", duration_sec=6.0, width=1080, height=1920),
                    SceneAsset(scene_id="scene_3", footage_path="/tmp/s3.mp4", source="tier3_ambient", source_url="tier3://plate", license="Generated", duration_sec=6.0, width=1080, height=1920),
                    SceneAsset(scene_id="scene_4", footage_path="/tmp/s4.mp4", source="pexels", source_url="https://ex/4", license="Free", duration_sec=6.0, width=1080, height=1920),
                    SceneAsset(scene_id="scene_5", footage_path="/tmp/s5.mp4", source="pexels", source_url="https://ex/5", license="Free", duration_sec=5.0, width=1080, height=1920),
                ]
            ),
        )
        wt = _aligned_english_word_timings("Hook question here.", [], offset_sec=0.0, speech_duration=4.5)
        timings = [
            SceneVoiceResult("scene_1", "/tmp/v.wav", 0.0, 5.0, 5.0, [], word_timings=wt),
            SceneVoiceResult("scene_2", "/tmp/v.wav", 5.0, 11.0, 6.0, []),
            SceneVoiceResult("scene_3", "/tmp/v.wav", 11.0, 17.0, 6.0, []),
            SceneVoiceResult("scene_4", "/tmp/v.wav", 17.0, 23.0, 6.0, []),
            SceneVoiceResult("scene_5", "/tmp/v.wav", 23.0, 28.0, 5.0, []),
        ]
        with patch("src.pipeline.StudioMemory") as m_mem:
            m_mem.return_value.get_sfx_path.return_value = None
            plan = build_render_plan(ep, "/tmp/v.wav", timings, [], resolution_mode="final_1080p")

        modes = [seg.visual_mode for seg in plan.segments]
        self.assertEqual(modes[0], "footage_with_overlay")   # scene_1 stays real footage
        self.assertEqual(modes[1], "remotion_full_science")  # allow_remotion_visual=True mid-scene #1
        self.assertEqual(modes[2], "remotion_full_science")  # tier3_ambient auto-replaced #2
        self.assertEqual(modes[3], "footage_with_overlay")   # capped at 2 middle scenes
        self.assertEqual(modes[4], "footage_with_overlay")   # ending stays real footage
        self.assertEqual(len(plan.word_timings), 3)

    def test_live_headless_remotion_proxy_render(self) -> None:
        self.assertTrue(is_remotion_available(), "Remotion packages must be installed for live smoke test")
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            sample_mp4 = tmp / "sample_broll.mp4"
            sample_wav = tmp / "sample_voice.wav"
            out_mp4 = tmp / "proxy_smoke.mp4"

            subprocess.run(
                [
                    "ffmpeg", "-y", "-f", "lavfi", "-i", "color=c=#1e3a5f:s=720x1280:d=4",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", str(sample_mp4),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            subprocess.run(
                [
                    "ffmpeg", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=8",
                    "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(sample_wav),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )

            segments = [
                TimelineSegment(
                    scene_id="scene_1",
                    start_sec=0.0,
                    end_sec=2.0,
                    duration_sec=2.0,
                    footage_path=str(sample_mp4),
                    footage_source="pexels",
                    visual_mode="footage_with_overlay",
                    narration="Why do 23 people share birthdays?",
                    overlay_badge="23 People",
                ),
                TimelineSegment(
                    scene_id="scene_2",
                    start_sec=2.0,
                    end_sec=4.0,
                    duration_sec=2.0,
                    footage_path=str(sample_mp4),
                    footage_source="pixabay",
                    visual_mode="remotion_full_science",
                    narration="Electrons jump fast.",
                    mechanism=MechanismVisual(
                        kind="electron_transfer",
                        title="REDOX TRANSFER",
                        actor_a="Zinc Anode",
                        actor_b="Copper Ion",
                        result="1.1V Cell EMF",
                        condition_badge="E° = +1.10 V",
                        mechanism_note="Spontaneous electron flow drives voltage",
                    ),
                ),
                TimelineSegment(
                    scene_id="scene_3",
                    start_sec=4.0,
                    end_sec=6.0,
                    duration_sec=2.0,
                    footage_path=str(sample_mp4),
                    footage_source="tier3_ambient",
                    visual_mode="remotion_full_science",
                    narration="Pairs grow quadratically!",
                    mechanism=MechanismVisual(
                        kind="math_geometry",
                        title="BIRTHDAY PARADOX",
                        actor_a="23 Guests",
                        actor_b="253 Pairs",
                        result="50.7% Probability",
                        condition_badge="C(23,2) = 253",
                        mechanism_note="Non-linear pairwise probability curve",
                    ),
                ),
                TimelineSegment(
                    scene_id="scene_4",
                    start_sec=6.0,
                    end_sec=8.0,
                    duration_sec=2.0,
                    footage_path=str(sample_mp4),
                    footage_source="pexels",
                    visual_mode="footage_with_overlay",
                    narration="Subscribe for daily science!",
                    overlay_badge="50.7% Odds",
                ),
            ]
            words = _aligned_english_word_timings(
                "Why do 23 people share birthdays?", [], offset_sec=0.0, speech_duration=1.9
            ) + _aligned_english_word_timings(
                "Pairs grow quadratically!", [], offset_sec=4.0, speech_duration=1.9
            )
            plan = RenderPlan(
                version=1,
                resolution_mode="proxy_480p",
                renderer_engine="remotion_hybrid",
                title="Why 23 People Beat Odds?!",
                discipline="engineering",
                section_tag="EVERYDAY_TECH",
                section_tagline="EVERYDAY TECH — Science Around Us",
                use_mascot=True,
                voice_path=str(sample_wav),
                total_duration_sec=8.0,
                segments=segments,
                subtitles=[SubtitleChunk(start=0.0, end=2.0, text="Why do 23 people share birthdays?")],
                word_timings=words,
                output_video_path=str(out_mp4),
            )
            prev_strict = os.environ.get("REMOTION_STRICT")
            os.environ["REMOTION_STRICT"] = "true"
            try:
                vid_p, sheet_p = render_remotion_hybrid_science_video(
                    plan=plan,
                    work_dir=tmp / "work",
                    output_mp4=out_mp4,
                    use_mascot=True,
                )
            finally:
                if prev_strict is None:
                    os.environ.pop("REMOTION_STRICT", None)
                else:
                    os.environ["REMOTION_STRICT"] = prev_strict

            self.assertTrue(Path(vid_p).exists())
            self.assertTrue(Path(sheet_p).exists())
            self.assertGreater(Path(sheet_p).stat().st_size, 5000)
            gate0 = run_gate0_checks(
                vid_p,
                expected_width=480,
                expected_height=854,
                min_duration_sec=7.0,
                max_duration_sec=10.0,
            )
            self.assertTrue(gate0.passed, f"Gate 0 failed on Remotion proxy smoke render: {gate0.issues}")

            # Copy contact sheet out to scratch dir for visual inspection
            scratch = Path("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/ee994a08-4a6f-4614-9501-22487e1b48fe/scratch")
            scratch.mkdir(parents=True, exist_ok=True)
            (scratch / "remotion_smoke_contact_sheet.jpg").write_bytes(Path(sheet_p).read_bytes())


if __name__ == "__main__":
    unittest.main()
