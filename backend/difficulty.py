"""Shared teaching-style configuration for live and deterministic tutors."""

import json
from functools import cache
from pathlib import Path
from typing import Literal

Difficulty = Literal["easy", "medium", "difficult"]


@cache
def load_levels() -> dict:
    path = Path(__file__).resolve().parents[1] / "demo" / "difficulty.json"
    levels = json.loads(path.read_text(encoding="utf-8"))
    for name in ("easy", "medium", "difficult"):
        level = levels[name]
        if not isinstance(level["instruction"], str) or not level["instruction"].strip():
            raise ValueError("Each difficulty needs a teaching instruction.")
        if not isinstance(level["replies"], dict) or not isinstance(level["label"], str):
            raise ValueError("Invalid difficulty configuration.")
    return levels
