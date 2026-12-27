from __future__ import annotations

import io
import json
import os
import re
import threading
import time
import unicodedata
import wave
from pathlib import Path

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
WHISPER_DIR = Path(
    os.getenv("WHISPER_MODEL_DIR", str(MODELS_DIR / "whisper-onnx"))
)
WHISPER_ENCODER_PATH = WHISPER_DIR / "onnx" / "encoder_model_int8.onnx"
WHISPER_DECODER_PATH = WHISPER_DIR / "onnx" / "decoder_model_merged_int8.onnx"
WHISPER_TOKENIZER_PATH = WHISPER_DIR / "tokenizer.json"
WHISPER_CONFIG_PATH = WHISPER_DIR / "config.json"
WHISPER_GEN_CONFIG_PATH = WHISPER_DIR / "generation_config.json"
WHISPER_PREPROC_PATH = WHISPER_DIR / "preprocessor_config.json"
WHISPER_LANGUAGE = os.getenv("WHISPER_LANGUAGE", "en").strip().lower()

PIPER_DIR = Path(os.getenv("PIPER_MODEL_DIR", str(MODELS_DIR / "piper")))
PIPER_VOICE_NAME = os.getenv("PIPER_VOICE", "en_US-lessac-medium")
PIPER_MODEL_PATH = PIPER_DIR / f"{PIPER_VOICE_NAME}.onnx"
PIPER_CONFIG_PATH = PIPER_DIR / f"{PIPER_VOICE_NAME}.onnx.json"

SAMPLE_RATE = 16000
N_FFT = 400
HOP_LENGTH = 160
CHUNK_SAMPLES = 480000  # 30 seconds at 16 kHz
MAX_DECODE_TOKENS = 224

_whisper_lock = threading.Lock()
_whisper_engine: _OnnxWhisper | None = None

_piper_lock = threading.Lock()
_piper_voice = None


def whisper_ready() -> bool:
    return all(
        path.is_file()
        for path in (
            WHISPER_ENCODER_PATH,
            WHISPER_DECODER_PATH,
            WHISPER_TOKENIZER_PATH,
            WHISPER_CONFIG_PATH,
            WHISPER_GEN_CONFIG_PATH,
            WHISPER_PREPROC_PATH,
        )
    )


def piper_ready() -> bool:
    return PIPER_MODEL_PATH.is_file() and PIPER_CONFIG_PATH.is_file()


def clean_text_for_speech(text: str) -> str:
    text = re.sub(r"```[\s\S]*?```", " ", text)
    text = text.replace("```", " ")
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"https?://\S+|www\.\S+", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"(?m)^\s{0,3}(?:#{1,6}|>+)\s*", "", text)
    text = re.sub(r"(?m)^\s*(?:[-*_]\s*){3,}$", " ", text)
    text = re.sub(r"(?m)^\s*[-*+]\s+", "", text)
    text = re.sub(r"[`*_~|#\\^]+", " ", text)

    cleaned_chars: list[str] = []
    for ch in text:
        code = ord(ch)
        if code in (0x200D, 0xFE0E, 0xFE0F, 0x20E3):
            continue
        if (
            0x1F000 <= code <= 0x1FAFF
            or 0x2600 <= code <= 0x27BF
            or 0x2300 <= code <= 0x23FF
            or 0x2B00 <= code <= 0x2BFF
        ):
            cleaned_chars.append(" ")
            continue
        if unicodedata.category(ch) in ("So", "Cf"):
            cleaned_chars.append(" ")
            continue
        cleaned_chars.append(ch)

    text = "".join(cleaned_chars)
    text = re.sub(r"\s+([.,!?;:])", r"\1", text)
    text = re.sub(r"\s+", " ", text).strip()
    if not any(ch.isalnum() for ch in text):
        return ""
    return text


def _build_mel_filterbank(
    num_frequency_bins: int = 201,
    num_mel_filters: int = 80,
    min_frequency: float = 0.0,
    max_frequency: float = 8000.0,
    sampling_rate: int = SAMPLE_RATE,
) -> np.ndarray:
    def hz_to_mel(freq: np.ndarray) -> np.ndarray:
        f_sp = 200.0 / 3.0
        min_log_hz = 1000.0
        min_log_mel = min_log_hz / f_sp
        logstep = np.log(6.4) / 27.0
        mels = freq / f_sp
        return np.where(
            freq >= min_log_hz,
            min_log_mel + np.log(np.maximum(freq, 1e-10) / min_log_hz) / logstep,
            mels,
        )

    def mel_to_hz(mels: np.ndarray) -> np.ndarray:
        f_sp = 200.0 / 3.0
        min_log_hz = 1000.0
        min_log_mel = min_log_hz / f_sp
        logstep = np.log(6.4) / 27.0
        freqs = f_sp * mels
        return np.where(
            mels >= min_log_mel,
            min_log_hz * np.exp(logstep * (mels - min_log_mel)),
            freqs,
        )

    mel_min = hz_to_mel(np.array(min_frequency, dtype=np.float64))
    mel_max = hz_to_mel(np.array(max_frequency, dtype=np.float64))
    filter_freqs = mel_to_hz(np.linspace(mel_min, mel_max, num_mel_filters + 2))
    fft_freqs = np.linspace(0.0, sampling_rate / 2.0, num_frequency_bins)

    fdiff = np.diff(filter_freqs)
    slopes = filter_freqs[:, np.newaxis] - fft_freqs[np.newaxis, :]
    down = -slopes[:-2] / fdiff[:-1, np.newaxis]
    up = slopes[2:] / fdiff[1:, np.newaxis]
    filters = np.maximum(0.0, np.minimum(down, up))
    enorm = 2.0 / (
        filter_freqs[2 : num_mel_filters + 2] - filter_freqs[:num_mel_filters]
    )
    return (filters * enorm[:, np.newaxis]).astype(np.float32)


def _decode_audio_to_pcm(audio_bytes: bytes) -> np.ndarray:
    import av

    samples: list[np.ndarray] = []
    resampler = av.AudioResampler(format="flt", layout="mono", rate=SAMPLE_RATE)

    with av.open(io.BytesIO(audio_bytes)) as container:
        audio_stream = next(
            (s for s in container.streams if s.type == "audio"), None
        )
        if audio_stream is None:
            return np.array([], dtype=np.float32)

        for frame in container.decode(audio_stream):
            for resampled in resampler.resample(frame):
                samples.append(resampled.to_ndarray().reshape(-1))

        for resampled in resampler.resample(None):
            samples.append(resampled.to_ndarray().reshape(-1))

    if not samples:
        return np.array([], dtype=np.float32)
    return np.concatenate(samples).astype(np.float32, copy=False)


class _OnnxWhisper:
    def __init__(self) -> None:
        import onnxruntime as ort
        from tokenizers import Tokenizer

        config = json.loads(WHISPER_CONFIG_PATH.read_text(encoding="utf-8"))
        gen_config = json.loads(WHISPER_GEN_CONFIG_PATH.read_text(encoding="utf-8"))
        preproc = json.loads(WHISPER_PREPROC_PATH.read_text(encoding="utf-8"))

        self.num_layers = int(config["decoder_layers"])
        self.num_heads = int(config["decoder_attention_heads"])
        self.head_dim = int(config["d_model"]) // self.num_heads
        self.n_mels = int(preproc.get("feature_size", 80))
        self.n_fft = int(preproc.get("n_fft", N_FFT))
        self.hop_length = int(preproc.get("hop_length", HOP_LENGTH))
        self.n_samples = int(preproc.get("n_samples", CHUNK_SAMPLES))

        self.tokenizer = Tokenizer.from_file(str(WHISPER_TOKENIZER_PATH))
        self.start_token = int(gen_config.get("decoder_start_token_id", 50258))
        self.eos_token = int(gen_config.get("eos_token_id", 50257))
        self.transcribe_token = int(
            self.tokenizer.token_to_id("<|transcribe|>") or 50359
        )
        self.no_timestamps_token = int(
            self.tokenizer.token_to_id("<|notimestamps|>") or 50363
        )
        lang_tag = f"<|{WHISPER_LANGUAGE}|>"
        lang_id = gen_config.get("lang_to_id", {}).get(lang_tag)
        if lang_id is None:
            lang_id = self.tokenizer.token_to_id(lang_tag)
        self.lang_token = int(lang_id) if lang_id is not None else None

        self.window = (
            0.5 - 0.5 * np.cos(2.0 * np.pi * np.arange(self.n_fft) / self.n_fft)
        ).astype(np.float32)
        self.mel_filters = _build_mel_filterbank(
            num_frequency_bins=self.n_fft // 2 + 1,
            num_mel_filters=self.n_mels,
            sampling_rate=SAMPLE_RATE,
        )

        self.encoder = ort.InferenceSession(
            str(WHISPER_ENCODER_PATH), providers=["CPUExecutionProvider"]
        )
        self.decoder = ort.InferenceSession(
            str(WHISPER_DECODER_PATH), providers=["CPUExecutionProvider"]
        )
        self.decoder_output_names = [o.name for o in self.decoder.get_outputs()]

    def _log_mel_features(self, audio: np.ndarray) -> np.ndarray:
        if audio.size < self.n_samples:
            padded = np.zeros(self.n_samples, dtype=np.float32)
            padded[: audio.size] = audio
        else:
            padded = audio[: self.n_samples]

        framed = np.pad(padded, self.n_fft // 2, mode="reflect")
        num_frames = self.n_samples // self.hop_length
        strides = (self.hop_length * framed.strides[0], framed.strides[0])
        windows = np.lib.stride_tricks.as_strided(
            framed, shape=(num_frames, self.n_fft), strides=strides
        )
        spectrum = np.fft.rfft(windows * self.window, axis=-1)
        magnitudes = (np.abs(spectrum) ** 2).astype(np.float32)

        mel_spec = self.mel_filters @ magnitudes.T
        log_spec = np.log10(np.maximum(mel_spec, 1e-10))
        log_spec = np.maximum(log_spec, log_spec.max() - 8.0)
        log_spec = (log_spec + 4.0) / 4.0
        return log_spec[np.newaxis, :, :].astype(np.float32)

    def _empty_past(self) -> dict[str, np.ndarray]:
        empty = np.zeros((1, self.num_heads, 0, self.head_dim), dtype=np.float32)
        past: dict[str, np.ndarray] = {}
        for i in range(self.num_layers):
            past[f"past_key_values.{i}.decoder.key"] = empty
            past[f"past_key_values.{i}.decoder.value"] = empty
            past[f"past_key_values.{i}.encoder.key"] = empty
            past[f"past_key_values.{i}.encoder.value"] = empty
        return past

    def _transcribe_chunk(self, audio: np.ndarray) -> str:
        features = self._log_mel_features(audio)
        encoder_hidden = self.encoder.run(None, {"input_features": features})[0]

        prompt = [self.start_token]
        if self.lang_token is not None:
            prompt.append(self.lang_token)
        prompt.extend([self.transcribe_token, self.no_timestamps_token])

        input_ids = np.array([prompt], dtype=np.int64)
        past = self._empty_past()
        generated: list[int] = []
        use_cache = np.array([False], dtype=bool)

        for step in range(MAX_DECODE_TOKENS):
            feeds: dict[str, np.ndarray] = {
                "input_ids": input_ids,
                "encoder_hidden_states": encoder_hidden,
                "use_cache_branch": use_cache,
                **past,
            }
            outputs = self.decoder.run(None, feeds)
            logits = outputs[0][0, -1]
            next_token = int(np.argmax(logits))

            if next_token == self.eos_token:
                break
            generated.append(next_token)

            for idx, name in enumerate(self.decoder_output_names[1:], start=1):
                past_name = name.replace("present.", "past_key_values.", 1)
                if step == 0 or ".decoder." in name:
                    past[past_name] = outputs[idx]

            input_ids = np.array([[next_token]], dtype=np.int64)
            use_cache = np.array([True], dtype=bool)

        if not generated:
            return ""
        return self.tokenizer.decode(generated, skip_special_tokens=True).strip()

    def transcribe(self, audio_bytes: bytes) -> str:
        pcm = _decode_audio_to_pcm(audio_bytes)
        if pcm.size < int(SAMPLE_RATE * 0.05):
            return ""
        rms = float(np.sqrt(np.mean(pcm * pcm)))
        if rms < 1e-4:
            return ""

        texts: list[str] = []
        for start in range(0, pcm.size, self.n_samples):
            chunk = pcm[start : start + self.n_samples]
            if chunk.size < int(SAMPLE_RATE * 0.05):
                continue
            if float(np.sqrt(np.mean(chunk * chunk))) < 1e-4:
                continue
            text = self._transcribe_chunk(chunk)
            if text:
                texts.append(text)
        return " ".join(texts).strip()


def load_whisper() -> _OnnxWhisper:
    global _whisper_engine
    with _whisper_lock:
        if _whisper_engine is not None:
            return _whisper_engine
        if not whisper_ready():
            raise FileNotFoundError(
                "ONNX Whisper model not found. Run setup_voice.py first."
            )
        _whisper_engine = _OnnxWhisper()
        return _whisper_engine


def load_piper():
    global _piper_voice
    with _piper_lock:
        if _piper_voice is not None:
            return _piper_voice
        if not piper_ready():
            raise FileNotFoundError(
                "Piper voice model not found. Run setup_voice.py first."
            )
        from piper_tts.voice import PiperVoice

        _piper_voice = PiperVoice.load(
            str(PIPER_MODEL_PATH),
            config_path=str(PIPER_CONFIG_PATH),
            use_cuda=False,
        )
        return _piper_voice


def preload_voice_models() -> None:
    if whisper_ready():
        try:
            load_whisper()
        except Exception:
            pass
    if piper_ready():
        try:
            load_piper()
        except Exception:
            pass


def transcribe_audio(audio_bytes: bytes, suffix: str = ".webm") -> str:
    del suffix
    engine = load_whisper()
    with _whisper_lock:
        return engine.transcribe(audio_bytes)


def synthesize_wav_timed(text: str, speed: float = 1.0) -> tuple[bytes, float]:
    cleaned = clean_text_for_speech(text)
    if not cleaned:
        return b"", 0.0

    clamped_speed = max(0.5, min(2.0, float(speed or 1.0)))
    length_scale = 1.0 / clamped_speed

    from piper_tts.config import SynthesisConfig

    syn_config = SynthesisConfig(length_scale=length_scale)
    voice = load_piper()
    buf = io.BytesIO()
    with _piper_lock:
        t0 = time.perf_counter()
        with wave.open(buf, "wb") as wav_file:
            voice.synthesize_wav(cleaned, wav_file, syn_config=syn_config)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return buf.getvalue(), elapsed_ms


def synthesize_wav(text: str, speed: float = 1.0) -> bytes:
    wav_bytes, _ = synthesize_wav_timed(text, speed=speed)
    return wav_bytes
