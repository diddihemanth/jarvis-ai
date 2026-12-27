from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Any

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
WAKEWORD_DIR = Path(
    os.getenv("WAKEWORD_MODEL_DIR", str(BASE_DIR / "models" / "wakeword"))
)
MELSPEC_PATH = WAKEWORD_DIR / "melspectrogram.onnx"
EMBEDDING_PATH = WAKEWORD_DIR / "embedding_model.onnx"
DEFAULT_MODEL_PATH = WAKEWORD_DIR / "hey_jarvis_v0.1.onnx"

WAKEWORD_THRESHOLD = float(os.getenv("WAKEWORD_THRESHOLD", "0.5"))
WAKEWORD_SAMPLE_RATE = 16000
WAKEWORD_FRAME_SAMPLES = 1280  # 80 ms at 16 kHz

_wake_lock = threading.Lock()
_wake_model = None
_active_model_key: str | None = None
_active_model_path: Path | None = None


def _select_model() -> tuple[Path, str, bool]:
    return DEFAULT_MODEL_PATH, "Hey Jarvis", False


def wakeword_ready() -> bool:
    model_path, _, _ = _select_model()
    return (
        MELSPEC_PATH.is_file()
        and EMBEDDING_PATH.is_file()
        and model_path.is_file()
    )


def active_wakeword_info() -> dict[str, Any]:
    model_path, label, is_custom = _select_model()
    return {
        "ready": wakeword_ready(),
        "label": label,
        "model": model_path.stem,
        "is_custom": is_custom,
        "threshold": WAKEWORD_THRESHOLD,
    }


def load_wakeword():
    global _wake_model, _active_model_key, _active_model_path
    model_path, _, _ = _select_model()
    with _wake_lock:
        if _wake_model is not None and _active_model_path == model_path:
            return _wake_model, _active_model_key
        if not wakeword_ready():
            raise FileNotFoundError(
                "Wake word models not found. Run setup_voice.py first."
            )
        from openwakeword.model import Model

        model = Model(
            wakeword_models=[str(model_path)],
            inference_framework="onnx",
            melspec_model_path=str(MELSPEC_PATH),
            embedding_model_path=str(EMBEDDING_PATH),
        )
        key = next(iter(model.models.keys()))
        _wake_model = model
        _active_model_key = key
        _active_model_path = model_path
        return model, key


def preload_wakeword_model() -> None:
    if wakeword_ready():
        try:
            load_wakeword()
        except Exception:
            pass


def reset_wakeword() -> None:
    with _wake_lock:
        if _wake_model is not None:
            _wake_model.reset()


def predict_pcm(pcm_int16: np.ndarray) -> float:
    model, key = load_wakeword()
    if pcm_int16.size == 0:
        return 0.0
    audio = np.asarray(pcm_int16, dtype=np.int16).reshape(-1)
    with _wake_lock:
        scores = model.predict(audio)
    return float(scores.get(key, 0.0))
