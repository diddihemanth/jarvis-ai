from __future__ import annotations

import io
import os
import re
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent
EMBEDDING_DIR = Path(
    os.getenv("EMBEDDING_MODEL_DIR", str(BASE_DIR / "models" / "embeddings"))
)
EMBEDDING_MODEL_PATH = EMBEDDING_DIR / "onnx" / "model_quantized.onnx"
EMBEDDING_TOKENIZER_PATH = EMBEDDING_DIR / "tokenizer.json"
CHROMA_DIR = Path(os.getenv("CHROMA_DIR", str(BASE_DIR / "data" / "chroma")))
COLLECTION_NAME = "neo_documents"

MAX_PDF_BYTES = 25 * 1024 * 1024
CHUNK_SIZE = 700
CHUNK_OVERLAP = 120
DOC_STRONG_SIMILARITY = 0.38
DOC_CUE_MIN_SIMILARITY = 0.25
SUMMARY_MAX_CHARS = 8500
NOT_FOUND_REPLY = "I couldn't find that in your documents."

_DOC_CUES = re.compile(
    r"\b(pdf|document|documents|doc|docs|manual|report|handbook|guide|"
    r"paper|page|uploaded|according to|summarize|summarise|summary|attached)\b",
    re.IGNORECASE,
)

_SUMMARY_CUES = re.compile(
    r"\b(summarize|summarise|summary|overview|tl;dr|tldr|"
    r"main\s+(?:points|ideas|topics)|key\s+(?:points|takeaways))\b"
    r"|what\s+(?:is|are)\s+.{0,80}\babout\b"
    r"|give\s+(?:me\s+)?an?\s+(?:overview|summary)\b"
    r"|explain\s+(?:this|the)\s+(?:pdf|doc|document|paper|file)\b",
    re.IGNORECASE,
)

_PRONOUN_DOC_SUMMARY = re.compile(
    r"^\s*(?:summarize|summarise|what\s+is\s+(?:it|this)\s+about)\b",
    re.IGNORECASE,
)

_lock = threading.Lock()
_chroma_client = None
_collection = None
_embedder = None


def embeddings_ready() -> bool:
    return EMBEDDING_MODEL_PATH.is_file() and EMBEDDING_TOKENIZER_PATH.is_file()


def init_documents_table(conn) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            page_count INTEGER NOT NULL,
            chunk_count INTEGER NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )


class _LocalMiniLMEmbedder:
    """CPU-only ONNX MiniLM-L6-v2 embedder (zero network access)."""

    def __init__(self) -> None:
        import onnxruntime as ort
        from tokenizers import Tokenizer

        if not embeddings_ready():
            raise FileNotFoundError(
                "Embedding model not found. Run setup_voice.py first."
            )
        self.tokenizer = Tokenizer.from_file(str(EMBEDDING_TOKENIZER_PATH))
        self.tokenizer.enable_truncation(max_length=256)
        self.tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
        self.session = ort.InferenceSession(
            str(EMBEDDING_MODEL_PATH), providers=["CPUExecutionProvider"]
        )
        self.input_names = {i.name for i in self.session.get_inputs()}

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        encoded = self.tokenizer.encode_batch(texts)
        input_ids = np.array([e.ids for e in encoded], dtype=np.int64)
        attention_mask = np.array([e.attention_mask for e in encoded], dtype=np.int64)
        feeds: dict[str, np.ndarray] = {
            "input_ids": input_ids,
            "attention_mask": attention_mask,
        }
        if "token_type_ids" in self.input_names:
            feeds["token_type_ids"] = np.array(
                [e.type_ids for e in encoded], dtype=np.int64
            )

        hidden = self.session.run(None, feeds)[0]  # (batch, seq, 384)
        mask = attention_mask[:, :, np.newaxis].astype(np.float32)
        pooled = (hidden * mask).sum(axis=1) / np.maximum(mask.sum(axis=1), 1e-9)
        norms = np.linalg.norm(pooled, axis=1, keepdims=True)
        normalized = pooled / np.maximum(norms, 1e-9)
        return normalized.astype(np.float32).tolist()


def _get_store():
    global _chroma_client, _collection, _embedder
    with _lock:
        if _embedder is None:
            _embedder = _LocalMiniLMEmbedder()
        if _collection is None:
            import chromadb
            from chromadb.config import Settings

            CHROMA_DIR.mkdir(parents=True, exist_ok=True)
            _chroma_client = chromadb.PersistentClient(
                path=str(CHROMA_DIR),
                settings=Settings(anonymized_telemetry=False),
            )
            _collection = _chroma_client.get_or_create_collection(
                name=COLLECTION_NAME,
                metadata={"hnsw:space": "cosine"},
            )
        return _collection, _embedder


def _chunk_text(text: str) -> list[str]:
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return []
    if len(clean) <= CHUNK_SIZE:
        return [clean]

    chunks: list[str] = []
    start = 0
    while start < len(clean):
        end = min(start + CHUNK_SIZE, len(clean))
        if end < len(clean):
            split_at = clean.rfind(" ", start + CHUNK_SIZE // 2, end)
            if split_at > start:
                end = split_at
        piece = clean[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(clean):
            break
        start = max(end - CHUNK_OVERLAP, start + 1)
    return chunks


def _sanitize_filename(filename: str) -> str:
    name = Path(filename or "document.pdf").name.strip()
    if not name:
        name = "document.pdf"
    return name


def index_pdf(connect_db, filename: str, pdf_bytes: bytes) -> dict[str, Any]:
    if not pdf_bytes:
        raise ValueError("Uploaded PDF file is empty.")
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise ValueError("PDF file is too large (max 25 MB).")
    if not pdf_bytes.lstrip().startswith(b"%PDF"):
        raise ValueError("File is not a valid PDF document.")

    safe_name = _sanitize_filename(filename)
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as exc:
        raise ValueError(f"Could not read PDF: {exc}") from exc

    page_chunks: list[tuple[int, str]] = []
    for page_idx, page in enumerate(reader.pages, start=1):
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        for chunk in _chunk_text(text):
            page_chunks.append((page_idx, chunk))

    if not page_chunks:
        raise ValueError(
            "This PDF has no extractable text (it appears to be scanned or image-only)."
        )

    now = datetime.now(timezone.utc).isoformat()
    page_count = len(reader.pages)

    with connect_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO documents (filename, page_count, chunk_count, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (safe_name, page_count, len(page_chunks), now),
        )
        doc_id = int(cursor.lastrowid)

    try:
        collection, embedder = _get_store()
        texts = [chunk for _, chunk in page_chunks]
        embeddings = embedder.embed(texts)
        ids = [f"doc-{doc_id}-chunk-{i}" for i in range(len(page_chunks))]
        metadatas = [
            {"doc_id": doc_id, "filename": safe_name, "page": page_num}
            for page_num, _ in page_chunks
        ]
        collection.add(
            ids=ids,
            documents=texts,
            embeddings=embeddings,
            metadatas=metadatas,
        )
    except Exception:
        with connect_db() as conn:
            conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        raise

    return {
        "id": doc_id,
        "filename": safe_name,
        "page_count": page_count,
        "chunk_count": len(page_chunks),
        "created_at": now,
    }


def list_documents(connect_db) -> list[dict[str, Any]]:
    with connect_db() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, page_count, chunk_count, created_at
            FROM documents
            ORDER BY id DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]


def delete_document(connect_db, doc_id: int) -> bool:
    with connect_db() as conn:
        row = conn.execute(
            "SELECT id FROM documents WHERE id = ?",
            (doc_id,),
        ).fetchone()
        if not row:
            return False
        conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))

    collection, _ = _get_store()
    collection.delete(where={"doc_id": int(doc_id)})
    return True


def _normalize_name(text: str) -> str:
    return re.sub(r"[\s_\-.]+", "", text.lower())


def _match_mentioned_document(
    docs: list[dict[str, Any]], user_text: str
) -> dict[str, Any] | None:
    norm_query = _normalize_name(user_text)
    if not norm_query:
        return None

    candidates: list[tuple[int, dict[str, Any]]] = []
    for doc in docs:
        stem = Path(doc["filename"]).stem
        norm_stem = _normalize_name(stem)
        if len(norm_stem) >= 3 and norm_stem in norm_query:
            candidates.append((len(norm_stem), doc))

    if not candidates:
        return None
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]


def _chunk_index(chunk_id: str) -> int:
    match = re.search(r"-chunk-(\d+)$", chunk_id)
    return int(match.group(1)) if match else 0


def _sample_document_chunks(
    doc_id: int, max_chars: int = SUMMARY_MAX_CHARS
) -> list[dict[str, Any]]:
    collection, _ = _get_store()
    data = collection.get(
        where={"doc_id": int(doc_id)},
        include=["documents", "metadatas"],
    )
    ids = data.get("ids") or []
    texts = data.get("documents") or []
    metas = data.get("metadatas") or []

    rows = []
    for cid, text, meta in zip(ids, texts, metas):
        rows.append(
            {
                "filename": str(meta.get("filename", "unknown.pdf")),
                "page": int(meta.get("page", 1)),
                "text": str(text),
                "index": _chunk_index(cid),
            }
        )
    if not rows:
        return []

    rows.sort(key=lambda r: (r["page"], r["index"]))

    opening_budget = int(max_chars * 0.6)
    selected_indices: list[int] = []
    used_chars = 0

    for idx, row in enumerate(rows):
        if used_chars > 0 and used_chars + len(row["text"]) > opening_budget:
            break
        selected_indices.append(idx)
        used_chars += len(row["text"])

    remaining_indices = list(range(len(selected_indices), len(rows)))
    remaining_budget = max_chars - used_chars

    if remaining_indices and remaining_budget > 0:
        # Spread sample picks evenly across the rest of the document (including last pages).
        picks: list[int] = []
        est_chunk = max(1, sum(len(rows[i]["text"]) for i in remaining_indices) // len(remaining_indices))
        target_count = max(1, remaining_budget // est_chunk)
        if target_count >= len(remaining_indices):
            picks = remaining_indices
        else:
            step = (len(remaining_indices) - 1) / max(1, target_count - 1) if target_count > 1 else 0
            seen_pos: set[int] = set()
            for k in range(target_count):
                pos = round(k * step) if target_count > 1 else 0
                if pos not in seen_pos:
                    seen_pos.add(pos)
                    picks.append(remaining_indices[pos])

        for idx in sorted(picks):
            chunk_len = len(rows[idx]["text"])
            if used_chars + chunk_len > max_chars and selected_indices:
                continue
            selected_indices.append(idx)
            used_chars += chunk_len

    selected_indices.sort()
    return [
        {
            "filename": rows[i]["filename"],
            "page": rows[i]["page"],
            "text": rows[i]["text"],
            "similarity": 1.0,
        }
        for i in selected_indices
    ]


def search_documents(
    query: str, top_k: int = 5, doc_id: int | None = None
) -> list[dict[str, Any]]:
    clean = query.strip()
    if not clean:
        return []

    collection, embedder = _get_store()
    if doc_id is not None:
        doc_data = collection.get(where={"doc_id": int(doc_id)}, include=[])
        count = len(doc_data.get("ids") or [])
    else:
        count = collection.count()
    if count == 0:
        return []

    query_vec = embedder.embed([clean])
    query_kwargs: dict[str, Any] = {
        "query_embeddings": query_vec,
        "n_results": min(top_k, count),
        "include": ["documents", "metadatas", "distances"],
    }
    if doc_id is not None:
        query_kwargs["where"] = {"doc_id": int(doc_id)}

    results = collection.query(**query_kwargs)

    docs = (results.get("documents") or [[]])[0]
    metas = (results.get("metadatas") or [[]])[0]
    dists = (results.get("distances") or [[]])[0]

    hits: list[dict[str, Any]] = []
    for text, meta, dist in zip(docs, metas, dists):
        similarity = round(max(0.0, 1.0 - float(dist)), 4)
        hits.append(
            {
                "filename": str(meta.get("filename", "unknown.pdf")),
                "page": int(meta.get("page", 1)),
                "text": str(text),
                "similarity": similarity,
            }
        )
    return hits


def query_for_chat(connect_db, user_text: str) -> tuple[bool, list[dict[str, Any]]]:
    docs = list_documents(connect_db)
    if not docs or not embeddings_ready():
        return False, []

    target_doc = _match_mentioned_document(docs, user_text)
    has_doc_word = bool(_DOC_CUES.search(user_text))
    is_summary = bool(_SUMMARY_CUES.search(user_text))
    is_doc_summary = is_summary and (
        target_doc is not None
        or has_doc_word
        or bool(_PRONOUN_DOC_SUMMARY.search(user_text))
    )
    has_doc_cue = target_doc is not None or has_doc_word or is_doc_summary

    # Summary questions skip similarity search and sample opening + rest of file(s).
    if is_doc_summary:
        if target_doc is not None:
            return True, _sample_document_chunks(int(target_doc["id"]), SUMMARY_MAX_CHARS)
        if len(docs) == 1:
            return True, _sample_document_chunks(int(docs[0]["id"]), SUMMARY_MAX_CHARS)
        per_doc = max(1800, SUMMARY_MAX_CHARS // len(docs))
        combined: list[dict[str, Any]] = []
        for doc in docs:
            combined.extend(_sample_document_chunks(int(doc["id"]), per_doc))
        return True, combined

    # When a specific file is named, search ONLY that file.
    if target_doc is not None:
        hits = search_documents(user_text, top_k=5, doc_id=int(target_doc["id"]))
        filtered = [h for h in hits if h["similarity"] >= DOC_CUE_MIN_SIMILARITY]
        return True, filtered

    hits = search_documents(user_text, top_k=5)
    if has_doc_cue:
        filtered = [h for h in hits if h["similarity"] >= DOC_CUE_MIN_SIMILARITY]
        return True, filtered

    if hits and hits[0]["similarity"] >= DOC_STRONG_SIMILARITY:
        filtered = [h for h in hits if h["similarity"] >= DOC_CUE_MIN_SIMILARITY]
        return True, filtered

    return False, []


def format_document_context(chunks: list[dict[str, Any]]) -> str:
    if not chunks:
        return "<document_data>\n(No matching excerpts found.)\n</document_data>"

    pages_used = sorted({int(chunk["page"]) for chunk in chunks})
    pages_attr = ", ".join(str(p) for p in pages_used)
    lines = [f'<document_data pages_used="{pages_attr}">']
    for chunk in chunks:
        safe_text = chunk["text"].replace("</document_data>", "[/document_data]")
        safe_file = chunk["filename"].replace('"', "'")
        lines.append(
            f'<chunk file="{safe_file}" page="{chunk["page"]}">\n'
            f"{safe_text}\n"
            "</chunk>"
        )
    lines.append("</document_data>")
    return "\n".join(lines)


def unique_sources(chunks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[tuple[str, int]] = set()
    sources: list[dict[str, Any]] = []
    for chunk in chunks:
        key = (chunk["filename"], chunk["page"])
        if key in seen:
            continue
        seen.add(key)
        sources.append({"filename": chunk["filename"], "page": chunk["page"]})
    return sources
