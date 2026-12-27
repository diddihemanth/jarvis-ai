from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
WHISPER_DIR = Path(
    os.getenv("WHISPER_MODEL_DIR", str(MODELS_DIR / "whisper-onnx"))
)
WHISPER_REPO_ID = os.getenv("WHISPER_REPO_ID", "onnx-community/whisper-small")
PIPER_DIR = Path(os.getenv("PIPER_MODEL_DIR", str(MODELS_DIR / "piper")))
PIPER_VOICE_NAME = os.getenv("PIPER_VOICE", "en_US-lessac-medium")
EMBEDDING_DIR = Path(
    os.getenv("EMBEDDING_MODEL_DIR", str(MODELS_DIR / "embeddings"))
)
EMBEDDING_REPO_ID = os.getenv("EMBEDDING_REPO_ID", "Xenova/all-MiniLM-L6-v2")
WAKEWORD_DIR = Path(
    os.getenv("WAKEWORD_MODEL_DIR", str(MODELS_DIR / "wakeword"))
)
WAKEWORD_BASE_URL = (
    "https://github.com/dscripka/openWakeWord/releases/download/v0.5.1"
)
WAKEWORD_FILES = (
    "melspectrogram.onnx",
    "embedding_model.onnx",
    "hey_jarvis_v0.1.onnx",
)


def download_whisper_small() -> None:
    required = [
        WHISPER_DIR / "onnx" / "encoder_model_int8.onnx",
        WHISPER_DIR / "onnx" / "decoder_model_merged_int8.onnx",
        WHISPER_DIR / "tokenizer.json",
        WHISPER_DIR / "config.json",
        WHISPER_DIR / "generation_config.json",
        WHISPER_DIR / "preprocessor_config.json",
    ]
    if all(path.is_file() for path in required):
        print(f"ONNX Whisper model already exists in {WHISPER_DIR}")
        return

    from huggingface_hub import snapshot_download

    WHISPER_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Downloading ONNX Whisper 'small' ({WHISPER_REPO_ID}) to {WHISPER_DIR}...")
    snapshot_download(
        repo_id=WHISPER_REPO_ID,
        local_dir=str(WHISPER_DIR),
        allow_patterns=[
            "config.json",
            "generation_config.json",
            "preprocessor_config.json",
            "tokenizer.json",
            "onnx/encoder_model_int8.onnx",
            "onnx/decoder_model_merged_int8.onnx",
        ],
    )
    print("ONNX Whisper model ready.")


def download_piper_voice() -> None:
    onnx_path = PIPER_DIR / f"{PIPER_VOICE_NAME}.onnx"
    cfg_path = PIPER_DIR / f"{PIPER_VOICE_NAME}.onnx.json"
    if onnx_path.is_file() and cfg_path.is_file():
        print(f"Piper voice '{PIPER_VOICE_NAME}' already exists in {PIPER_DIR}")
        return

    from piper_tts.download_voices import download_voice

    PIPER_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Downloading Piper voice '{PIPER_VOICE_NAME}' to {PIPER_DIR}...")
    download_voice(PIPER_VOICE_NAME, PIPER_DIR)
    print("Piper voice ready.")


def download_wakeword_models() -> None:
    import requests

    WAKEWORD_DIR.mkdir(parents=True, exist_ok=True)
    for filename in WAKEWORD_FILES:
        dest = WAKEWORD_DIR / filename
        if dest.is_file():
            print(f"Wake word file already exists: {dest.name}")
            continue
        url = f"{WAKEWORD_BASE_URL}/{filename}"
        print(f"Downloading {filename} to {WAKEWORD_DIR}...")
        with requests.get(url, stream=True, timeout=60) as resp:
            resp.raise_for_status()
            with open(dest, "wb") as out:
                for chunk in resp.iter_content(chunk_size=65536):
                    if chunk:
                        out.write(chunk)
    print("Wake word models ready.")


def download_embedding_model() -> None:
    model_path = EMBEDDING_DIR / "onnx" / "model_quantized.onnx"
    tok_path = EMBEDDING_DIR / "tokenizer.json"
    if model_path.is_file() and tok_path.is_file():
        print(f"Embedding model already exists in {EMBEDDING_DIR}")
        return

    from huggingface_hub import snapshot_download

    EMBEDDING_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Downloading embedding model ({EMBEDDING_REPO_ID}) to {EMBEDDING_DIR}...")
    snapshot_download(
        repo_id=EMBEDDING_REPO_ID,
        local_dir=str(EMBEDDING_DIR),
        allow_patterns=["tokenizer.json", "onnx/model_quantized.onnx"],
    )
    print("Embedding model ready.")


if __name__ == "__main__":
    download_whisper_small()
    download_piper_voice()
    download_wakeword_models()
    download_embedding_model()
    print("All voice, wake word, and embedding models are ready for offline use.")
