# Jarvis AI

Jarvis AI is a local, offline-first voice assistant for Windows. After one-time setup, all chat, voice, wake word, actions, documents, and memory run completely locally with no API keys or cloud services.

## Features

- **Streaming Text Chat & History**: FastAPI backend talking to local Ollama (`qwen3:4b-instruct`, `300s` read timeout, `keep_alive: "30m"`) with persistent SQLite conversations (`data/neo.db`), stop button, and dark theme styled from `jarvis_app_icon_v2.png`.
- **Push-to-Talk & Streaming Speech**: Hold the mic button to record and transcribe on CPU with ONNX Whisper (`small`, `int8` via `onnxruntime`). Replies are spoken sentence by sentence on CPU with Piper (`en_US-lessac-medium`), skipping emojis, URLs, code blocks, and markdown symbols. Includes a persistent mute toggle and a unified Stop button.
- **Wake Word (Off by Default)**: Header toggle enables CPU `openWakeWord` (`"Hey Jarvis"`, `hey_jarvis_v0.1.onnx`) over `onnxruntime`. Automatically pauses while Jarvis is speaking, streaming, transcribing, or recording so it does not trigger itself. After waking, records your question and stops automatically on silence.
- **Actions & Safety Plugins (`plugins/`)**: Ollama tool calling for:
  - Opening apps listed in [apps.json](apps.json) (never runs shell commands written by the model).
  - Searching files by name inside `Desktop`, `Documents`, and `Downloads` only.
  - Timers and persistent reminders (SQLite-backed, survive restarts, alert with chime + banner + Piper speech).
  - Local notes (create, list, update, delete).
  - Battery, charging state, CPU, and RAM status via `psutil`.
  - Modifying or deleting notes, reminders, timers, or memories via chat requires clicking **Confirm** or **Cancel**.
- **Document Chat (PDF RAG)**: Upload, list, and delete PDFs in the sidebar using `pypdf`, ChromaDB (`data/chroma/`), and local CPU `all-MiniLM-L6-v2` ONNX embeddings. Naming a file scopes retrieval to that file (ignoring case, extension, spaces, underscores, and hyphens). Summary questions sample opening pages plus evenly spaced pages from the rest instead of similarity search and list the pages used. Replies with `"I couldn't find that in your documents."` when not found. Action tools are omitted in document mode so PDF text cannot trigger actions.
- **Long-Term Memory**: Saves facts when explicitly asked (with a fallback for `"Remember that..."`, `"Don't forget that..."`, and `"Save to memory:..."`), injects them across conversations, and lets you view or delete them in the sidebar.
- **Timing Dashboard**: Header stats button shows last and average speech recognition (`stt`), model first-reply (`ttft`), total reply (`total`), and speech output (`tts`) durations stored in SQLite.

## Requirements

- Windows with Python 3.11
- [Ollama](https://ollama.com/) installed locally

## Setup

1. Pull the local model:
   ```powershell
   ollama pull qwen3:4b-instruct
   ```
2. Create a virtual environment and install dependencies:
   ```powershell
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Download the offline voice, wake word, and embedding models into `models/`:
   ```powershell
   .\.venv\Scripts\python.exe setup_voice.py
   ```
4. Start Jarvis AI:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app:app --reload
   ```
5. Open `http://127.0.0.1:8000`.

## Configuration

- **Allowed apps**: edit [apps.json](apps.json) to add or remove apps (`"friendly name": "C:\\path\\to\\app.exe"`). Changes apply immediately without restarting.
- **Existing local data**: chats, notes, reminders, memories, and document metadata remain in `data/neo.db` (and document embeddings in ChromaDB collection `neo_documents`) so renaming the assistant preserves all existing data.
- **Environment variables** (optional): `OLLAMA_URL`, `OLLAMA_MODEL`, `DB_PATH`, `CHROMA_DIR`, `PIPER_VOICE`, `WHISPER_LANGUAGE`, `WAKEWORD_THRESHOLD`.

## Evaluation

Run the 50-command tool-selection benchmark against the real Ollama model (does not modify your database, notes, reminders, files, or open real apps):

```powershell
.\.venv\Scripts\python.exe test_commands.py
```

Latest measured score with `qwen3:4b-instruct`: **49/50 (98.0%)** in `33.3s` (`10/10` on no-tool prompts; the single raw-model miss was `"Remember that I prefer concise bullet points"`, which is covered by the explicit `"Remember that..."` fallback in `app.py`).

## Limitations

- **Scanned PDFs**: image-only PDFs with no extractable text are rejected on upload (no OCR included).
- **Windows Smart App Control**: `faster-whisper`/`ctranslate2` and newer `grpcio`/`mmh3` wheels were blocked by Smart App Control on this machine, so STT uses ONNX Whisper on `onnxruntime` and `requirements.txt` pins `grpcio==1.68.1` and `mmh3==5.0.1`.
- **Small 4B model**: long document summaries can occasionally condense or drop metric qualifiers; Jarvis appends the exact pages used from metadata and labels validation vs. test metrics in the prompt.
- **CPU speech & embeddings**: ONNX Whisper `small`, Piper, `openWakeWord`, and `all-MiniLM-L6-v2` run on CPU to keep VRAM free for Ollama. Sample timings on this laptop: STT ~3.8s, first token ~1.3s, Piper TTS ~0.23s.
- **Browser alerts**: timer/reminder chimes and speech require the Jarvis AI tab to be open in a browser.
- **Single-user local app**: designed strictly for `127.0.0.1` with no authentication or remote access.
