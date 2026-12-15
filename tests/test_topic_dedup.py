import json
import tempfile
import unittest
from pathlib import Path

from src.state import Agent3Output, SceneSpec
from src.tools.backup_queue import pop_next_backup_video, push_backup_video
from src.tools.topic_dedup import is_duplicate_topic
from src.tools.trend_scout import get_blocked_concept_texts, get_blocked_topic_sets

HIST = [
    "Your Watch's Secret Green Light",
    "Why Phone Glass Survives Drops",
    "How Dead Phones Still Pay",
    "How Teflon Sticks To Pans",
    "Why Power Lines Buzz",
    "Why Elevators Never Fall",
    "The Hidden Water Filter Magic",
    "The Phone's Invisible Laser Web",
    "The Glass Stove That Stays Cold",
    "solid state battery safety",
    "why micro led blinds",
]


class T(unittest.TestCase):
    def test_paraphrases_collide(self):
        for t in [
            "How Your Watch Sees Blood",
            "The Finger Clip's Red Secret",
            "Why Phone Screen Ages",
            "Contactless tap to pay trick",
            "How Watches Read Oxygen Levels",
            "Your Watch Sees Oxygen",
            "Why Watches See Red",
            "Why Apple Watches Track Blood Oxygen",
            "The Secret Light Inside Your Watch",
            "Why Your Watch Glows Red",
            "Why Non-Stick Surfaces Repel Eggs",
            "How Tempered Glass Resists Hammers",
            "Why High Voltage Lines Hum",
            "How Elevators Never Freefall",
            "How Carbon Filters Trap Odors",
            "How Face ID Maps Darkness",
            "Why Induction Stoves Stay Cool",
            "Solid State Battery Safety Breakthroughs",
            "Next Generation Micro LED Displays",
        ]:
            self.assertTrue(is_duplicate_topic(t, HIST), t)

    def test_short_title_collides_inside_long_phenomenon_text(self):
        short_title = "Why Golf Balls Need Dimples"
        long_probe = (
            "Why Golf Balls Need Dimples. Dimples tripping a thin turbulent boundary layer "
            "that delays airflow separation and halves pressure drag"
        )
        self.assertTrue(is_duplicate_topic(long_probe, [short_title]))

    def test_fresh_topics_pass(self):
        for t in [
            "Why Bridges Sway Without Falling",
            "How Solar Panels Make Power",
            "Why Ice Cubes Float On Water",
            "Why Golf Balls Need Dimples",
            "How Kevlar Stops Speeding Bullets",
        ]:
            self.assertFalse(is_duplicate_topic(t, HIST), t)

    def test_pending_audience_request_skips_watch_duplicate(self):
        from src.tools.weekly_growth_auditor import get_next_pending_audience_request

        req = get_next_pending_audience_request()
        if req is not None:
            self.assertFalse(is_duplicate_topic(req.get("topic_title", ""), HIST))

    def test_backup_queue_skips_duplicate_and_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / "data").mkdir(parents=True, exist_ok=True)
            (base / "data" / "published_history.json").write_text(
                json.dumps([{"episode_id": "ep_old", "title": "Your Watch's Secret Green Light"}]),
                encoding="utf-8",
            )
            (base / "data" / "rejected_topics.json").write_text(
                json.dumps([{"title": "How Teflon Sticks To Pans", "slug": "teflon-pan"}]),
                encoding="utf-8",
            )
            push_backup_video(
                {
                    "episode_id": "ep_dup_watch",
                    "topic_title": "Why Your Watch Glows Red",
                    "topic_slug": "watch-red",
                    "youtube_video_id": "vid1",
                },
                base_dir=base,
            )
            push_backup_video(
                {
                    "episode_id": "ep_dup_teflon",
                    "topic_title": "Why Non-Stick Surfaces Repel Eggs",
                    "topic_slug": "nonstick-egg",
                    "youtube_video_id": "vid2",
                },
                base_dir=base,
            )
            push_backup_video(
                {
                    "episode_id": "ep_fresh_golf",
                    "topic_title": "Why Golf Balls Need Dimples",
                    "topic_slug": "golf-dimples",
                    "youtube_video_id": "vid3",
                },
                base_dir=base,
            )
            picked = pop_next_backup_video(base_dir=base)
            self.assertIsNotNone(picked)
            self.assertEqual(picked["episode_id"], "ep_fresh_golf")
            self.assertIsNone(pop_next_backup_video(base_dir=base))

    def test_blocked_sets_include_real_repo_analytics_and_slugs(self):
        titles, _, slugs = get_blocked_topic_sets(Path("."))
        probes = get_blocked_concept_texts(Path("."))
        self.assertIn("solid-state-battery-safety", slugs)
        self.assertTrue(any("Power Lines" in t for t in titles))
        self.assertTrue(is_duplicate_topic("Solid State Battery Safety Breakthroughs", probes))

    def test_agent3_output_uses_title_not_topic_title(self):
        a3 = Agent3Output(
            episode_slug="golf-dimples",
            title="Why Golf Balls Need Dimples",
            caption_social="Aerodynamics trick!",
            hashtags=["#Shorts"],
            scenes=[
                SceneSpec(scene_id=f"scene_{i}", narration="Test narration line.", visual_query="golf ball")
                for i in range(1, 5)
            ],
        )
        self.assertEqual(a3.title, "Why Golf Balls Need Dimples")
        self.assertFalse(hasattr(a3, "topic_title"))
