from __future__ import annotations

import ctypes
import os
import time
from ctypes import wintypes
from pathlib import Path
from typing import Any

SKIP_DIRS = {
    ".git",
    ".venv",
    "venv",
    "node_modules",
    "__pycache__",
}

# Windows Known Folder GUIDs for Desktop, Documents, Downloads
_KNOWN_FOLDER_GUIDS = {
    "Desktop": "{B4BFCC3A-DB2C-424C-B029-7FE99A87C641}",
    "Documents": "{FDD39AD0-238F-46AF-ADB4-6C85480369C7}",
    "Downloads": "{374DE290-123F-4565-9164-39C4925E467B}",
}


def _windows_known_folder(guid_str: str) -> Path | None:
    if os.name != "nt":
        return None
    try:
        import uuid

        guid_bytes = uuid.UUID(guid_str).bytes_le
        guid_buf = ctypes.create_string_buffer(guid_bytes)
        path_ptr = wintypes.LPWSTR()
        hr = ctypes.windll.shell32.SHGetKnownFolderPath(
            guid_buf, 0, None, ctypes.byref(path_ptr)
        )
        if hr == 0 and path_ptr.value:
            result = Path(path_ptr.value)
            ctypes.windll.ole32.CoTaskMemFree(path_ptr)
            return result
    except Exception:
        return None
    return None


def allowed_search_roots() -> list[tuple[str, Path]]:
    home = Path.home()
    seen: set[Path] = set()
    roots: list[tuple[str, Path]] = []

    for label, guid in _KNOWN_FOLDER_GUIDS.items():
        candidates: list[Path] = []
        known = _windows_known_folder(guid)
        if known is not None:
            candidates.append(known)
        candidates.append(home / label)
        candidates.append(home / "OneDrive" / label)

        for candidate in candidates:
            if not candidate.is_dir():
                continue
            try:
                resolved = candidate.resolve()
            except OSError:
                continue
            if resolved not in seen:
                seen.add(resolved)
                roots.append((label, resolved))
    return roots


def search_files(query: str, folder: str = "all", max_results: int = 15) -> dict[str, Any]:
    needle = query.strip().lower()
    if not needle:
        return {"ok": False, "error": "Search query cannot be empty."}
    if any(sep in needle for sep in ("/", "\\", "..")):
        return {
            "ok": False,
            "error": "Search by file name only (no paths or '..').",
        }

    scope = folder.strip().lower() or "all"
    if scope not in ("all", "desktop", "documents", "downloads"):
        return {
            "ok": False,
            "error": "Folder must be 'all', 'desktop', 'documents', or 'downloads'.",
        }

    limit = max(1, min(int(max_results or 15), 30))
    roots = allowed_search_roots()
    if scope != "all":
        roots = [(label, path) for label, path in roots if label.lower() == scope]

    matches: list[dict[str, str]] = []
    deadline = time.monotonic() + 4.0

    for label, root in roots:
        if len(matches) >= limit or time.monotonic() > deadline:
            break
        for dirpath, dirnames, filenames in os.walk(root):
            if time.monotonic() > deadline:
                break
            dirnames[:] = [
                d for d in dirnames if d.lower() not in SKIP_DIRS and not d.startswith(".")
            ]
            for filename in filenames:
                if needle not in filename.lower():
                    continue
                full_path = Path(dirpath) / filename
                try:
                    resolved = full_path.resolve()
                    if not resolved.is_relative_to(root):
                        continue
                except OSError:
                    continue
                matches.append(
                    {
                        "name": filename,
                        "folder": label,
                        "path": str(resolved),
                    }
                )
                if len(matches) >= limit:
                    break

    return {
        "ok": True,
        "query": query.strip(),
        "searched_folders": sorted({label for label, _ in roots}),
        "count": len(matches),
        "matches": matches,
    }


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "search_files",
            "description": (
                "Search for files by name inside the user's Desktop, Documents, "
                "and Downloads folders only."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Substring of the file name to match (case-insensitive).",
                    },
                    "folder": {
                        "type": "string",
                        "enum": ["all", "desktop", "documents", "downloads"],
                        "description": "Optional folder filter. Defaults to 'all'.",
                    },
                },
                "required": ["query"],
            },
        },
    }
]

HANDLERS = {
    "search_files": lambda _ctx, args: search_files(
        str(args.get("query", "")),
        str(args.get("folder", "all")),
    ),
}
