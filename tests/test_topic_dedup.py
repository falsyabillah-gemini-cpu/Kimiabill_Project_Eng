import unittest
from src.tools.topic_dedup import is_duplicate_topic

HIST = ["Your Watch's Secret Green Light", "Why Phone Glass Survives Drops", "How Dead Phones Still Pay", "Why Nothing Sticks To Teflon"]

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
        ]:
            self.assertTrue(is_duplicate_topic(t, HIST), t)

    def test_fresh_topics_pass(self):
        for t in ["Why Bridges Sway Without Falling", "How Solar Panels Make Power", "Why Ice Floats"]:
            self.assertFalse(is_duplicate_topic(t, HIST), t)

    def test_pending_audience_request_skips_watch_duplicate(self):
        from src.tools.weekly_growth_auditor import get_next_pending_audience_request
        req = get_next_pending_audience_request()
        if req is not None:
            self.assertFalse(is_duplicate_topic(req.get("topic_title", ""), HIST))
