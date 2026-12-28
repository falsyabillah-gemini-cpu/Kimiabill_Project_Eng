"""Layer 0-Token Deterministic QA Gate & Pre-Render English-Only Linter.

1. `lint_agent3_storyboard(agent3)`: Deterministic check BEFORE TTS/FFmpeg that rejects:
   - Any leaked Indonesian UI/narration token (SIMULASI, MEKANISME, EFEK, HASIL, SOLUSI, MOLEKUL, GAYA, etc.)
   - Any raw placeholder strings (Molecule B, Molekul B, PLACEHOLDER, TODO, None, undefined)
   - Consecutive duplicate mechanism engines across scenes (step[i].kind != step[i-1].kind)
   - Domain-misaligned engines (e.g., molecular_reaction on non-bonding Teflon/aluminum interface)
   - Wrong channel handle (@bill_explains without 12) or 'Follow' CTA on YouTube narration
2. `run_gate0_checks(...)`: Fast FFmpeg/ffprobe technical checks BEFORE invoking multimodal LLM QA.
"""
from __future__ import annotations

import json
import re
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import yaml

from src.state import Agent3Output, Gate0CheckResult

WIB = ZoneInfo("Asia/Jakarta")
_BASE_DIR = Path(__file__).resolve().parent.parent.parent

SLOW_OPENER_RE = re.compile(
    r"^\s*(?:"
    r"hey(?:\s+guys|\s+everyone|\s+there|\s+friends)?\b|"
    r"hello(?:\s+guys|\s+everyone|\s+there|\s+friends)?\b|"
    r"hi(?:\s+guys|\s+everyone|\s+there)?\b|"
    r"welcome\s+(?:back|to)\b|"
    r"good\s+(?:morning|afternoon|evening)\b|"
    r"have\s+you\s+ever\s+wondered\b|"
    r"did\s+you\s+know(?:\s+that)?\b|"
    r"in\s+(?:today'?s|this)\s+video\b|"
    r"today\s+(?:we(?:'re|\s+are)|i(?:'m|\s+am))\b|"
    r"let(?:'s|\s+us)\s+(?:talk|explore|look)\s+(?:about|at)\b"
    r")",
    flags=re.IGNORECASE,
)


FLAT_QUESTION_OPENER_RE = re.compile(
    r"^\s*(?:what\s+(?:is|are|makes)|why\s+(?:do|does|is|are)|how\s+(?:do|does|is|are))\b",
    flags=re.IGNORECASE,
)


def get_shorts_duration_profile(
    brand: dict[str, Any] | None = None,
    now_wib: datetime | None = None,
) -> dict[str, Any]:
    """Return active Shorts duration/word-count targets (defaults to permanent 15-22s fast-loop profile)."""
    if brand is None:
        cfg_p = _BASE_DIR / "config" / "brand.yaml"
        brand = yaml.safe_load(cfg_p.read_text(encoding="utf-8")) if cfg_p.exists() else {}
    video_cfg = (brand or {}).get("video", {}) or {}
    base_dur = list(video_cfg.get("target_duration_sec") or [15, 22])
    base_words = list(video_cfg.get("target_words_shorts") or [38, 56])
    base_min_w = int(video_cfg.get("min_words_shorts") or 34)
    base_max_w = int(video_cfg.get("max_words_shorts") or 64)
    base_min_d = float(video_cfg.get("min_duration_sec_shorts") or 14.0)
    base_max_d = float(video_cfg.get("max_duration_sec_shorts") or 25.0)
    base_tts_safe = float(video_cfg.get("tts_min_safe_duration_sec") or 15.0)

    exp = video_cfg.get("shorts_experiment") or {}
    active = False
    start_s = str(exp.get("start_date_wib") or "").strip()
    end_s = str(exp.get("end_date_wib") or "").strip()
    if exp.get("enabled") and start_s and end_s:
        cur = now_wib or datetime.now(WIB)
        today_s = cur.strftime("%Y-%m-%d")
        active = start_s <= today_s <= end_s

    if active:
        t_dur = list(exp.get("target_duration_sec") or [18, 25])
        t_words = list(exp.get("target_words_shorts") or [48, 68])
        return {
            "is_experiment_active": True,
            "start_date_wib": start_s,
            "end_date_wib": end_s,
            "target_duration_sec": [int(t_dur[0]), int(t_dur[1])],
            "target_words_shorts": [int(t_words[0]), int(t_words[1])],
            "min_words_shorts": int(exp.get("min_words_shorts") or 40),
            "max_words_shorts": int(exp.get("max_words_shorts") or 78),
            "min_duration_sec": float(exp.get("min_duration_sec") or 16.0),
            "max_duration_sec": float(exp.get("max_duration_sec") or 28.0),
            "tts_min_safe_duration_sec": float(exp.get("tts_min_safe_duration_sec") or 17.5),
        }

    return {
        "is_experiment_active": False,
        "start_date_wib": None,
        "end_date_wib": None,
        "target_duration_sec": [int(base_dur[0]), int(base_dur[1])],
        "target_words_shorts": [int(base_words[0]), int(base_words[1])],
        "min_words_shorts": base_min_w,
        "max_words_shorts": base_max_w,
        "min_duration_sec": base_min_d,
        "max_duration_sec": base_max_d,
        "tts_min_safe_duration_sec": base_tts_safe,
    }

FORBIDDEN_INDONESIAN_TOKENS: tuple[str, ...] = (
    "SIMULASI",
    "MEKANISME",
    "EFEK",
    "HASIL",
    "SOLUSI",
    "MOLEKUL",
    "GAYA",
    "TEKANAN",
    "REAKSI",
    "IKATAN",
    "TAHAP",
    "TERJAWAB",
    "FAKTOR",
    "KARENA",
    "DENGAN",
    "UNTUK",
    "ADALAH",
    "DALAM",
    "KEPADA",
    "SEBAGAI",
)

FORBIDDEN_PLACEHOLDERS: tuple[str, ...] = (
    "MOLEKUL B",
    "MOLECULE B",
    "MOLECULE A",
    "MOLEKUL A",
    "PLACEHOLDER",
    "TODO",
    "UNDEFINED",
    "LOREM IPSUM",
)

STRICT_EXACT_PLACEHOLDERS: frozenset[str] = frozenset({"NONE", "NULL", "N/A", "INPUT", "OUTPUT", "PROCESS", "MECHANISM"})

ENGINE_DOMAIN_RULES: dict[str, str] = {
    "magnetic_induction": "Inductive coils, magnetic fields, eddy currents, wireless power, NFC, electromagnets",
    "circuit_signal": "ICs, capacitive grids, sensor arrays, digital logic, microcontrollers, electrical signaling",
    "optical_emission": "Light beams, photons, OLED/LED pixels, solar PV, refraction, PPG sensors, optics",
    "phase_thermal": "Heat transfer, expansion, vapor chambers, boiling, refrigeration, thermals",
    "membrane_transport": "Selective filtration pores, ion/proton transport across solid electrolytes or membranes",
    "crystal_lattice": "Atomic lattices, glass ion-exchange compression, semiconductors, alloys",
    "electron_transfer": "Electrochemical redox, anode/cathode batteries, static charge, corrosion",
    "polymer_crosslink": "Polymer curing, crosslinking resins/adhesives, elastic/composite chains",
    "molecular_reaction": "ONLY when real chemical bond breaking/forming reaction occurs between species",
    "receptor_binding": "Biosensors, lock-and-key enzyme/receptor/molecular docking",
    "force_wave": "Acoustic/sound waves, ANC interference, pressure waves, fluid aerodynamics, mechanical vibration",
    "math_geometry": "Geometric trusses, gear ratios, logarithmic/exponential probability/growth scaling curves, load vectors",
    "concept_comparison": "Neutral safe side-by-side comparison of two real objects, states, or materials",
    "micro_structure_callout": "Neutral safe microscopic/surface topography zoom without inventing fake bonds",
    "three_step_flow": "Neutral safe sequential 3-stage process progression",
    "stat_highlight": "Neutral safe quantitative measurement/percentage highlight",
    "redox_reaction": "Electrochemical oxidation-reduction transfer between electron donor and acceptor",
    "osmosis_membrane": "Osmotic solvent/water migration across a semipermeable membrane",
    "protein_cleavage": "Enzymatic peptide bond cleavage along amino acid chains",
    "phase_transition": "Thermal phase change (melting, boiling, vaporization, expansion) driven by ΔT",
    "surface_surfactant": "Amphiphilic micelle / surfactant lifting lipids or lowering surface tension",
    "acid_base_bubble": "Proton transfer / acid-base reaction releasing gas bubbles",
    "mechanical_stress": "Elastic strain, shear stress, tension, or bending deformation",
    "process_flow": "Sequential 3-stage scientific or engineering workflow",
    "highlight_stat": "Key verified metric or numerical threshold highlight",
    "minimal_formula_badge": "Clean compact formula or unit callout badge",
}


def lint_agent3_storyboard(
    agent3: Agent3Output,
    *,
    min_words: int | None = None,
    max_words: int | None = None,
) -> list[str]:
    """Return a list of deterministic lint errors; empty list means storyboard is clean."""
    errors: list[str] = []
    prof = get_shorts_duration_profile()
    eff_min_words = int(min_words) if min_words is not None else int(prof["min_words_shorts"])

    def _scan_text(field_name: str, text: str | None) -> None:
        raw = (text or "").strip()
        if not raw:
            return
        up = raw.upper()
        for tok in FORBIDDEN_INDONESIAN_TOKENS:
            if re.search(rf"(?<![A-Z0-9]){re.escape(tok)}(?![A-Z0-9])", up):
                errors.append(f"{field_name}: leaked Indonesian token '{tok}' in '{raw[:60]}'")
        for ph in FORBIDDEN_PLACEHOLDERS:
            if ph in up:
                errors.append(f"{field_name}: placeholder string '{ph}' found in '{raw[:60]}'")
        if up in STRICT_EXACT_PLACEHOLDERS:
            errors.append(f"{field_name}: generic placeholder value '{raw}' is forbidden")
        if re.search(r"@bill_explains(?![0-9])", raw, flags=re.IGNORECASE):
            errors.append(f"{field_name}: outdated handle '@bill_explains' (must be '@Bill_explains12')")

    _scan_text("title", agent3.title)
    _scan_text("caption_social", agent3.caption_social)
    for r_i, ref in enumerate(agent3.references or []):
        _scan_text(f"references[{r_i}]", ref)

    prev_engine: str | None = None
    for idx, sc in enumerate(agent3.scenes):
        _scan_text(f"{sc.scene_id}.narration", sc.narration)
        _scan_text(f"{sc.scene_id}.overlay_badge", sc.overlay_badge)
        if idx == 0 and SLOW_OPENER_RE.search(sc.narration or ""):
            errors.append(
                f"{sc.scene_id}.narration: forbidden slow greeting/cliche opener ('Hey guys'/'Have you ever wondered'/'Did you know'). "
                "Open 0-2.5s directly with a concrete paradox, stake, or physical action!"
            )
        if idx == 0 and FLAT_QUESTION_OPENER_RE.search(sc.narration or ""):
            errors.append(
                f"{sc.scene_id}.narration: flat textbook question opener ('What is'/'Why do'/'How does'). "
                "Lead with an immediate physical action, paradox, or stake instead!"
            )
        if re.search(r"\bfollow\s+(?:@?bill|us|me|for\s+more)\b", sc.narration or "", flags=re.IGNORECASE):
            errors.append(f"{sc.scene_id}.narration: uses 'Follow' instead of YouTube 'Subscribe' CTA")
        if re.search(r"bill_explains", sc.narration or "", flags=re.IGNORECASE):
            errors.append(f"{sc.scene_id}.narration: contains literal underscore 'bill_explains' (must say 'Bill Explains')")

        if sc.mechanism is not None:
            m = sc.mechanism
            _scan_text(f"{sc.scene_id}.mechanism.title", m.title)
            _scan_text(f"{sc.scene_id}.mechanism.actor_a", m.actor_a)
            _scan_text(f"{sc.scene_id}.mechanism.actor_b", m.actor_b)
            _scan_text(f"{sc.scene_id}.mechanism.result", m.result)
            _scan_text(f"{sc.scene_id}.mechanism.caption", m.caption)
            _scan_text(f"{sc.scene_id}.mechanism.condition_badge", m.condition_badge)
            _scan_text(f"{sc.scene_id}.mechanism.mechanism_note", m.mechanism_note)

            if prev_engine is not None and m.kind == prev_engine:
                errors.append(
                    f"{sc.scene_id}.mechanism.kind='{m.kind}' repeats consecutive engine from previous scene"
                )
            prev_engine = m.kind

            # Catch non-bonding surface interfaces falsely using molecular_reaction (chemical bond engine)
            if m.kind == "molecular_reaction":
                blob = f"{sc.narration} {m.title} {m.actor_a} {m.actor_b} {m.result}".lower()
                if any(k in blob for k in ("no chem bond", "zero chem bond", "zero bond", "does not bond", "doesn't bond", "mechanical", "anchoring", "van der waals")):
                    errors.append(
                        f"{sc.scene_id}.mechanism.kind='molecular_reaction' contradicts non-bonding interface; "
                        "use 'micro_structure_callout' or 'concept_comparison' instead"
                    )
        else:
            prev_engine = None

        # Zero static outro filler in last scene narration
        if idx == len(agent3.scenes) - 1:
            if "thank you for watching" in (sc.narration or "").lower():
                errors.append(f"{sc.scene_id}.narration: remove slow 'thank you for watching' dead-air outro")

    total_words = sum(len((sc.narration or "").split()) for sc in agent3.scenes)
    t_w = prof["target_words_shorts"]
    t_d = prof["target_duration_sec"]
    if total_words < eff_min_words:
        errors.append(
            f"script too short ({total_words} words < {eff_min_words} min; target {t_w[0]}-{t_w[1]} spoken English words for {t_d[0]}-{t_d[1]}s)"
        )
    if max_words is not None and total_words > max_words:
        errors.append(
            f"script too long ({total_words} words > {max_words} max; tighten to {t_w[0]}-{t_w[1]} spoken English words for {t_d[0]}-{t_d[1]}s)"
        )

    return errors


def run_gate0_checks(
    video_path: str | Path,
    expected_width: int,
    expected_height: int,
    min_duration_sec: float | None = None,
    max_duration_sec: float | None = None,
) -> Gate0CheckResult:
    p = Path(video_path)
    issues: list[str] = []
    prof = get_shorts_duration_profile()
    if min_duration_sec is None:
        min_duration_sec = float(prof["min_duration_sec"])
    if max_duration_sec is None:
        max_duration_sec = float(prof["max_duration_sec"])

    raw = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height:format=duration",
            "-of",
            "json",
            str(p),
        ],
        text=True,
    )
    meta = json.loads(raw)
    stream = meta["streams"][0]
    width = int(stream["width"])
    height = int(stream["height"])
    dur = float(meta["format"]["duration"])

    if width != expected_width or height != expected_height:
        issues.append(f"Resolution mismatch: got {width}x{height}, expected {expected_width}x{expected_height}")
    if dur < min_duration_sec or dur > max_duration_sec:
        issues.append(f"Duration {dur:.1f}s outside target [{min_duration_sec}s, {max_duration_sec}s]")

    vol_proc = subprocess.run(
        [
            "ffmpeg",
            "-i",
            str(p),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    mean_match = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", vol_proc.stderr)
    max_match = re.search(r"max_volume:\s*([-\d.]+)\s*dB", vol_proc.stderr)
    mean_db = float(mean_match.group(1)) if mean_match else -99.0
    max_db = float(max_match.group(1)) if max_match else -99.0

    if mean_db < -28.0:
        issues.append(f"Audio too quiet (mean {mean_db:.1f} dB)")
    if max_db > -0.1:
        issues.append(f"Audio clipping risk (max {max_db:.1f} dB)")

    blk_proc = subprocess.run(
        [
            "ffmpeg",
            "-i",
            str(p),
            "-vf",
            "blackdetect=d=0.3:pix_th=0.10",
            "-an",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    black_total = sum(
        float(m.group(1))
        for m in re.finditer(r"black_duration:([\d.]+)", blk_proc.stderr)
    )
    black_ratio = round(black_total / dur, 4) if dur > 0 else 1.0
    if black_ratio > 0.05:
        issues.append(f"Excessive black frames detected ({black_ratio*100:.1f}% of video)")

    return Gate0CheckResult(
        passed=len(issues) == 0,
        duration_sec=round(dur, 2),
        width=width,
        height=height,
        mean_volume_db=round(mean_db, 2),
        max_volume_db=round(max_db, 2),
        black_frame_ratio=black_ratio,
        issues=issues,
    )
