"""Concept-level duplicate topic detection (catches reworded titles of the same phenomenon)."""
from __future__ import annotations

import re

_STOP = {
    "the", "a", "an", "your", "you", "why", "how", "what", "that", "this", "its", "it", "is", "are", "of", "in",
    "on", "to", "and", "for", "with", "inside", "secret", "trap", "magic", "hidden", "never", "stays", "still",
    "does", "do", "can", "from", "every", "thing", "things", "works", "work", "really", "behind", "when", "new",
    "dead", "steals", "sees", "hits", "wall", "gets", "makes", "about", "just", "than", "into", "they", "them",
}

# Concept clusters: any hit in the same cluster => same underlying phenomenon.
CLUSTERS: dict[str, tuple[str, ...]] = {
    "ppg_pulse_sensor": (
        "smartwatch", "watch", "apple watch", "green light", "red light", "green led", "red led",
        "ppg", "photoplethysmo", "pulse oximeter", "oximeter", "finger clip",
        "heart rate", "heartrate", "spo2", "blood oxygen", "see blood", "sees blood",
        "sees oxygen", "see red", "watches see", "blood laser", "red light finger",
    ),
    "phone_glass": (
        "phone glass", "screen glass", "gorilla", "glass stove", "ceramic glass", "phone screen", "screen ages",
        "glass survives", "drop", "tempered", "cracked screen", "ion exchange",
    ),
    "nfc_wireless_pay": ("nfc", "still pay", "dead phone", "payment", "contactless", "tap to pay", "phone payment", "rfid", "wireless pay"),
    "earbuds_anc": ("earbud", "airpod", "noise cancel", "anc", "headphone"),
    "teflon_nonstick": ("teflon", "ptfe", "nonstick", "non stick", "sticks to"),
    "fridge_cooling": ("fridge", "refrigerator", "heat pump", "compressor", "air conditioner", "aircon"),
    "microwave": ("microwave", "magnetron"),
    "induction": ("induction", "cooktop"),
    "oled_display": ("oled", "pixel", "amoled", "lcd"),
    "battery_charging": ("fast charging", "lithium", "battery", "charger", "charging"),
    "ev_motor": ("electric car", " ev ", "regenerative", "electric motor"),
    "bridge_structure": ("bridge", "suspension cable", "skyscraper", "earthquake"),
    "solar_cell": ("solar panel", "solar cell", "photovoltaic"),
    "gps_navigation": ("gps", "satellite navigation"),
    "camera_sensor": ("camera sensor", "lidar", "face id", "autofocus"),
    "plastic_polymer": ("plastic", "polymer", "silicone", "kevlar"),
    "black_powder_chem": ("black powder", "gunpowder", "firework"),
}


def _norm(text: str) -> str:
    return " " + re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip() + " "


def _tokens(text: str) -> set[str]:
    out = set()
    for w in _norm(text).split():
        if len(w) > 3 and w not in _STOP:
            out.add(w[:-1] if w.endswith("s") and len(w) > 4 else w)
    return out


def concept_clusters(text: str) -> set[str]:
    n = _norm(text)
    return {name for name, kws in CLUSTERS.items() if any(k in n if k.startswith(" ") else f" {k}" in n for k in kws)}


def is_duplicate_topic(text: str, history_texts: list[str]) -> str:
    """Return the matching history text if `text` repeats a past concept, else ''."""
    cl = concept_clusters(text)
    tk = _tokens(text)
    for h in history_texts:
        if not h:
            continue
        if cl & concept_clusters(h):
            return h
        ht = _tokens(h)
        if tk and ht and len(tk & ht) >= 2 and len(tk & ht) / len(tk | ht) >= 0.34:
            return h
    return ""


def candidate_text(c) -> str:
    return f"{c.title}. {getattr(c, 'phenomenon', '')}"
