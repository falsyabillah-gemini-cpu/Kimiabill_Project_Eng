import unittest
from src.tools.topic_dedup import is_duplicate_topic

HIST = ["Your Watch's Secret Green Light", "Why Phone Glass Survives Drops", "How Dead Phones Still Pay", "Why Nothing Sticks To Teflon"]

class T(unittest.TestCase):
    def test_paraphrases_collide(self):
        for t in ["How Your Watch Sees Blood", "The Finger Clip's Red Secret", "Why Phone Screen Ages", "Contactless tap to pay trick"]:
            self.assertTrue(is_duplicate_topic(t, HIST), t)

    def test_fresh_topics_pass(self):
        for t in ["Why Bridges Sway Without Falling", "How Solar Panels Make Power", "Why Ice Floats"]:
            self.assertFalse(is_duplicate_topic(t, HIST), t)
