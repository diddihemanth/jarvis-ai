from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
APPS_CONFIG_PATH = BASE_DIR / "apps.json"

ALLOWED_URI_PREFIXES = ("ms-settings:", "ms-clock:", "ms-windows-store:")


def _load_allowed_apps() -> dict[str, str]:
    if not APPS_CONFIG_PATH.is_file():
        return {}
    raw = json.loads(APPS_CONFIG_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        return {}
    return {
        str(name).strip().lower(): str(target).strip()
        for name, target in raw.items()
        if str(name).strip() and str(target).strip()
    }


def list_allowed_apps() -> dict[str, Any]:
    apps = _load_allowed_apps()
    return {"allowed_apps": sorted(apps.keys()), "config_file": APPS_CONFIG_PATH.name}


def open_app(name: str) -> dict[str, Any]:
    requested = name.strip().lower()
    if not requested:
        return {"ok": False, "error": "App name cannot be empty."}

    apps = _load_allowed_apps()
    target = apps.get(requested)
    if target is None:
        return {
            "ok": False,
            "error": f"'{name}' is not in the allowed apps list ({APPS_CONFIG_PATH.name}).",
            "allowed_apps": sorted(apps.keys()),
        }

    if target.lower().startswith(ALLOWED_URI_PREFIXES):
        os.startfile(target)  # noqa: S606
        return {"ok": True, "opened": requested}

    executable = target
    if not Path(target).is_absolute():
        resolved = shutil.which(target)
        if resolved:
            executable = resolved
        elif target.lower() == "msedge.exe":
            for candidate in (
                r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            ):
                if Path(candidate).is_file():
                    executable = candidate
                    break

    if not Path(executable).is_file() and shutil.which(executable) is None:
        return {
            "ok": False,
            "error": f"Could not find executable for '{requested}' ({target}).",
        }

    subprocess.Popen(
        [executable],
        shell=False,
        close_fds=True,
        creationflags=getattr(subprocess, "DETACHED_PROCESS", 0),
    )
    return {"ok": True, "opened": requested}


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "list_allowed_apps",
            "description": "List all apps that Jarvis is allowed to open from apps.json.",
            "parameters": {
                "type": "object",
                "properties": {},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "open_app",
            "description": (
                "Open an application from the user's allowed apps list in apps.json. "
                "Never attempt to run shell commands."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "Friendly app name from the allowed list, e.g. 'notepad', 'calculator', 'paint', 'settings'.",
                    }
                },
                "required": ["name"],
            },
        },
    },
]

HANDLERS = {
    "list_allowed_apps": lambda _ctx, _args: list_allowed_apps(),
    "open_app": lambda _ctx, args: open_app(str(args.get("name", ""))),
}
