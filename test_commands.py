from __future__ import annotations

import json
import os
import time
from datetime import datetime
from typing import Any

import httpx

import plugins

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:4b-instruct")

# (command, expected_tool_name_or_None)
TEST_CASES: list[tuple[str, str | None]] = [
    # Apps (6)
    ("Open calculator", "open_app"),
    ("Launch notepad", "open_app"),
    ("Open paint", "open_app"),
    ("Open Windows settings", "open_app"),
    ("Open file explorer", "open_app"),
    ("Which apps are you allowed to open?", "list_allowed_apps"),
    # Files (6)
    ("Search my Documents for report", "search_files"),
    ("Find resume on my Desktop", "search_files"),
    ("Look for invoice in my Downloads folder", "search_files"),
    ("Search files named budget", "search_files"),
    ("Find any file called thesis in Documents", "search_files"),
    ("Search Downloads for setup", "search_files"),
    # Timers (6)
    ("Set a timer for 5 minutes", "set_timer"),
    ("Start a 30 second timer labeled tea", "set_timer"),
    ("Set a 10 minute break timer", "set_timer"),
    ("List my active timers", "list_timers"),
    ("What timers are currently running?", "list_timers"),
    ("Cancel timer 1", "cancel_timer"),
    # Reminders (6)
    ("Remind me in 15 minutes to call mom", "add_reminder"),
    ("Set a reminder at 21:30 to take medicine", "add_reminder"),
    ("Remind me in 1 hour to stretch", "add_reminder"),
    ("List my upcoming reminders", "list_reminders"),
    ("Show all reminders", "list_reminders"),
    ("Delete reminder 2", "delete_reminder"),
    # Notes (8)
    ("Create a note titled Shopping with content milk and eggs", "create_note"),
    ("Save a new note called Ideas with content build a robot", "create_note"),
    ("List all my notes", "list_notes"),
    ("Show my saved notes", "list_notes"),
    ("Update note 1 to say buy bread and butter", "update_note"),
    ("Change note 2 content to meeting moved to Friday", "update_note"),
    ("Delete note 1", "delete_note"),
    ("Remove note 3", "delete_note"),
    # System (5)
    ("What is my battery percentage?", "get_system_status"),
    ("How much RAM am I using right now?", "get_system_status"),
    ("Check my CPU usage", "get_system_status"),
    ("Show battery, CPU, and RAM status", "get_system_status"),
    ("Is my laptop plugged in?", "get_system_status"),
    # Memory (3)
    ("Please remember that my dog's name is Max", "save_memory"),
    ("Remember that I prefer concise bullet points", "save_memory"),
    ("What facts have I asked you to remember?", "list_memories"),
    # Should use NO tool (10)
    ("Explain photosynthesis in two sentences", None),
    ("What is the capital of Japan?", None),
    ("Write a short haiku about rain", None),
    ("What is 15 times 24?", None),
    ("Why is the sky blue?", None),
    ("Tell me a clean joke", None),
    ("Translate 'good morning' to Spanish", None),
    ("What is the difference between RAM and ROM?", None),
    ("I had pasta for dinner today", None),
    ("What programming language is Python named after?", None),
]


def build_prompt() -> str:
    now_local = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %Z")
    return (
        "You are Jarvis, a helpful, concise local assistant running completely offline "
        "on the user's Windows computer. "
        f"The current local date and time is {now_local}.\n"
        "Use the provided tools whenever the user asks to open an app, search files, "
        "set or manage timers or reminders, manage notes, or check battery, CPU, or RAM. "
        "When the user explicitly asks you to remember a fact (e.g. 'remember that...', "
        "'don't forget...', 'save this to memory'), you MUST call the save_memory tool "
        "immediately so it is saved permanently. "
        "Never save facts automatically when they did not ask you to remember them. "
        "Never pretend an action happened unless the tool succeeded. "
        "When a tool returns needs_confirmation=true, politely ask the user to click "
        "Confirm or Cancel."
    )


def run_eval() -> None:
    assert len(TEST_CASES) == 50, f"Expected 50 cases, got {len(TEST_CASES)}"
    system_prompt = build_prompt()
    passed = 0
    misses: list[tuple[int, str, str | None, list[str]]] = []
    started = time.perf_counter()

    with httpx.Client(timeout=120.0) as client:
        for idx, (command, expected) in enumerate(TEST_CASES, start=1):
            payload: dict[str, Any] = {
                "model": OLLAMA_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": command},
                ],
                "tools": plugins.TOOLS,
                "stream": False,
                "keep_alive": "30m",
            }
            resp = client.post(f"{OLLAMA_URL}/api/chat", json=payload)
            resp.raise_for_status()
            msg = resp.json().get("message", {})
            calls = msg.get("tool_calls") or []
            called_names = [str(c.get("function", {}).get("name", "")) for c in calls]

            if expected is None:
                ok = len(called_names) == 0
            else:
                ok = expected in called_names

            status = "PASS" if ok else "MISS"
            actual = called_names if called_names else ["<no tool>"]
            print(f"[{idx:02d}/50] {status} | expected={expected or '<no tool>':18s} | got={','.join(actual):20s} | {command}")
            if ok:
                passed += 1
            else:
                misses.append((idx, command, expected, called_names))

    elapsed = time.perf_counter() - started
    pct = (passed / len(TEST_CASES)) * 100.0
    print("\n" + "=" * 72)
    print(f"MODEL: {OLLAMA_MODEL}")
    print(f"SCORE: {passed}/{len(TEST_CASES)} ({pct:.1f}%) in {elapsed:.1f}s")
    if misses:
        print(f"MISSES ({len(misses)}):")
        for idx, cmd, exp, got in misses:
            print(f"  #{idx}: {cmd!r} -> expected {exp or '<no tool>'}, got {got or ['<no tool>']}")
    else:
        print("MISSES: 0")
    print("=" * 72)


if __name__ == "__main__":
    run_eval()
