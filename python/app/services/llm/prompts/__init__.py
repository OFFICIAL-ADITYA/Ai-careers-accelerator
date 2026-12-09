"""Versioned LLM prompt registry (`v1.0`)."""

from __future__ import annotations

from pathlib import Path

PROMPT_VERSION = "v1.0"
_PROMPTS_DIR = Path(__file__).parent / "v1_0"


def load_prompt(name: str) -> str:
    """Load a versioned system prompt template from `prompts/v1_0/<name>.txt`."""
    path = _PROMPTS_DIR / f"{name}.txt"
    if not path.is_file():
        raise FileNotFoundError(f"Prompt template not found: {path}")
    return path.read_text(encoding="utf-8").strip()
