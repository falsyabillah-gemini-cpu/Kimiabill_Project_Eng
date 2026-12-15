"""Concept-level duplicate topic detection (catches reworded titles of the same phenomenon)."""
from __future__ import annotations

import re

_STOP = {
    "the", "a", "an", "your", "you", "why", "how", "what", "that", "this", "its", "it", "is", "are", "of", "in",
    "on", "to", "and", "for", "with", "inside", "secret", "trap", "magic", "hidden", "never", "stays", "stay",
    "still", "does", "do", "can", "from", "every", "thing", "things", "works", "work", "really", "behind", "when",
    "new", "dead", "steals", "sees", "hits", "wall", "gets", "makes", "about", "just", "than", "into", "they", "them",
}

# Concept clusters: any hit in the same cluster => same underlying phenomenon.
CLUSTERS: dict[str, tuple[str, ...]] = {
    "ppg_pulse_sensor": (
        "smartwatch", "watch", "apple watch", "green light", "red light", "green led", "red led",
        "ppg", "photoplethysmo", "pulse oximeter", "oximeter", "finger clip",
        "heart rate", "heartrate", "spo2", "blood oxygen", "see blood", "sees blood",
        "sees oxygen", "see red", "watches see", "blood laser", "red light finger",
        "red wrist", "wrist light", "glows red", "pulses red",
    ),
    "phone_glass": (
        "phone glass", "screen glass", "gorilla", "smartphone glass", "phone screen", "screen ages",
        "glass survives", "tempered", "cracked screen", "ion exchange", "resists hammers",
        "shatter into", "windshield",
    ),
    "induction_stove": (
        "induction", "cooktop", "glass stove", "stove that stays", "stoves stay", "stovetop",
    ),
    "nfc_wireless_pay": (
        "nfc", "still pay", "dead phone", "payment", "contactless", "tap to pay",
        "phone payment", "rfid", "wireless pay", "pays without",
    ),
    "earbuds_anc": ("earbud", "airpod", "noise cancel", "anc", "headphone", "erase noise", "delete noise"),
    "teflon_nonstick": ("teflon", "ptfe", "nonstick", "non stick", "sticks to", "repel eggs"),
    "fridge_cooling": ("fridge", "refrigerator", "heat pump", "compressor", "air conditioner", "aircon"),
    "microwave": ("microwave", "magnetron", "cold spot", "cold spots", "standing wave", "spinner"),
    "oled_display": (
        "oled", "amoled", "micro led", "microled", "micro screen", "blinding micro",
        "dark mode", "black pixel", "pixel", "lcd",
    ),
    "fast_charging": (
        "fast charging", "charging cable", "liquid charging", "coolant", "charger", "80%",
    ),
    "solid_state_battery": (
        "solid state", "un explodable", "unbreakable new battery", "lithium", "battery", "charging",
    ),
    "ev_motor": ("electric car", " ev ", "regenerative", "electric motor"),
    "elevator_safety": ("elevator", "freefall", "never fall", "overspeed governor"),
    "power_lines": ("power line", "power lines", "voltage line", "high voltage", "lines buzz", "lines hum"),
    "water_filter": ("water filter", "carbon filter", "activated carbon", "black powder", "dirty water", "filter magic"),
    "face_id_lidar": (
        "face id", "laser web", "secret laser", "dot projector", "pitch dark", "maps darkness", "lidar",
    ),
    "glucose_patch": ("glucose", "microneedle", "micro patch", "painless patch", "blood sugar"),
    "bridge_structure": ("bridge", "suspension cable", "skyscraper", "earthquake"),
    "solar_cell": ("solar panel", "solar cell", "photovoltaic", "rooftop electricity", "rooftop power"),
    "gps_navigation": ("gps", "satellite navigation"),
    "camera_sensor": ("camera sensor", "phone camera", "autofocus"),
    "plastic_polymer": ("plastic", "polymer", "silicone", "kevlar", "crazes", "cloudy white"),
    "black_powder_chem": ("gunpowder", "firework"),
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
    nt = _norm(text)
    cl = concept_clusters(text)
    tk = _tokens(text)
    for h in history_texts:
        if not h:
            continue
        nh = _norm(h).strip()
        if nh and len(nh) >= 8 and f" {nh} " in nt:
            return h
        if cl & concept_clusters(h):
            return h
        ht = _tokens(h)
        if tk and ht and len(tk & ht) >= 2:
            jaccard = len(tk & ht) / len(tk | ht)
            overlap = len(tk & ht) / min(len(tk), len(ht))
            if jaccard >= 0.34 or overlap >= 0.65:
                return h
    return ""


def candidate_text(c) -> str:
    return f"{c.title}. {getattr(c, 'phenomenon', '')}"
