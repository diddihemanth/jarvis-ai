from __future__ import annotations

import json
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

from . import apps, files, memory, notes, reminders, system, timers

_PLUGINS = (apps, files, memory, notes, reminders, system, timers)

TOOLS: list[dict[str, Any]] = []
_HANDLERS: dict[str, Callable[[dict[str, Any], dict[str, Any]], dict[str, Any]]] = {}
_CONFIRMATIONS: dict[str, Callable[[dict[str, Any], dict[str, Any]], str]] = {}

for _plugin in _PLUGINS:
    TOOLS.extend(_plugin.TOOL_DEFINITIONS)
    _HANDLERS.update(_plugin.HANDLERS)
    _CONFIRMATIONS.update(getattr(_plugin, "CONFIRMATION_DESCRIPTIONS", {}))


def init_plugin_tables(conn) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS timers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            label TEXT NOT NULL,
            due_at TEXT NOT NULL,
            fired INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reminders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            due_at TEXT NOT NULL,
            fired INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS memories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pending_actions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id INTEGER,
            tool_name TEXT NOT NULL,
            arguments_json TEXT NOT NULL,
            summary TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL
        );
        """
    )


_SIDE_EFFECT_TOOLS = {
    "open_app",
    "set_timer",
    "cancel_timer",
    "add_reminder",
    "delete_reminder",
    "create_note",
    "update_note",
    "delete_note",
    "save_memory",
    "delete_memory",
}


def _default_action_summary(name: str, args: dict[str, Any]) -> str:
    if name == "create_note":
        title = str(args.get("title", "")).strip()
        content = str(args.get("content", "")).strip()
        preview = content[:80] + ("..." if len(content) > 80 else "")
        return f'Create note "{title}": "{preview}"?'
    if name == "open_app":
        return f'Open app "{args.get("name", "")}"?'
    if name == "set_timer":
        label = str(args.get("label", "Timer")).strip() or "Timer"
        secs = int(args.get("duration_seconds", 0))
        return f'Set timer "{label}" for {secs} seconds?'
    if name == "add_reminder":
        text = str(args.get("text", "")).strip()
        when = args.get("due_at")
        mins = args.get("minutes_from_now")
        detail = f" at {when}" if when else (f" in {mins} min" if mins is not None else "")
        return f'Save reminder: "{text}"{detail}?'
    if name == "save_memory":
        content = str(args.get("content", "")).strip()
        preview = content[:80] + ("..." if len(content) > 80 else "")
        return f'Save to memory: "{preview}"?'
    return f"Run action {name}?"


def dispatch_tool(
    ctx: dict[str, Any],
    conversation_id: int,
    name: str,
    arguments: dict[str, Any],
    force_confirm: bool = False,
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    handler = _HANDLERS.get(name)
    if handler is None:
        return {"ok": False, "error": f"Unknown tool '{name}'."}, None

    describer = _CONFIRMATIONS.get(name)
    needs_confirm = describer is not None or (
        force_confirm and name in _SIDE_EFFECT_TOOLS
    )
    if needs_confirm:
        try:
            summary = (
                describer(ctx, arguments)
                if describer is not None
                else _default_action_summary(name, arguments)
            )
        except Exception as exc:
            return {"ok": False, "error": f"Invalid arguments: {exc}"}, None

        now = datetime.now(timezone.utc).isoformat()
        with ctx["connect_db"]() as conn:
            cursor = conn.execute(
                """
                INSERT INTO pending_actions
                    (conversation_id, tool_name, arguments_json, summary, status, created_at)
                VALUES (?, ?, ?, ?, 'pending', ?)
                """,
                (
                    conversation_id,
                    name,
                    json.dumps(arguments, ensure_ascii=False),
                    summary,
                    now,
                ),
            )
            action_id = int(cursor.lastrowid)

        confirm_event = {
            "type": "confirm",
            "action_id": action_id,
            "tool": name,
            "summary": summary,
        }
        return (
            {
                "ok": False,
                "needs_confirmation": True,
                "action_id": action_id,
                "summary": summary,
                "instruction": (
                    "Ask the user to click Confirm or Cancel in the chat. "
                    "Do not claim the action has already been done."
                ),
            },
            confirm_event,
        )

    try:
        return handler(ctx, arguments), None
    except Exception as exc:
        return {"ok": False, "error": f"Action failed: {exc}"}, None


def execute_confirmed_action(ctx: dict[str, Any], action_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT * FROM pending_actions WHERE id = ?",
            (action_id,),
        ).fetchone()
        if not row:
            raise LookupError("Pending action not found.")
        if row["status"] != "pending":
            raise ValueError(f"Action is already {row['status']}.")

        conn.execute(
            "UPDATE pending_actions SET status = 'confirmed' WHERE id = ?",
            (action_id,),
        )

    tool_name = str(row["tool_name"])
    arguments = json.loads(row["arguments_json"])
    handler = _HANDLERS.get(tool_name)
    if handler is None:
        return {"ok": False, "error": f"Unknown tool '{tool_name}'."}

    return handler(ctx, arguments)


def cancel_pending_action(ctx: dict[str, Any], action_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT id, status, summary FROM pending_actions WHERE id = ?",
            (action_id,),
        ).fetchone()
        if not row:
            raise LookupError("Pending action not found.")
        if row["status"] != "pending":
            raise ValueError(f"Action is already {row['status']}.")

        conn.execute(
            "UPDATE pending_actions SET status = 'cancelled' WHERE id = ?",
            (action_id,),
        )
    return {"ok": True, "cancelled": True, "summary": str(row["summary"])}


def pop_due_alerts(ctx: dict[str, Any]) -> list[dict[str, Any]]:
    now_iso = datetime.now(timezone.utc).isoformat()
    alerts: list[dict[str, Any]] = []

    with ctx["connect_db"]() as conn:
        due_timers = conn.execute(
            "SELECT id, label, due_at FROM timers WHERE fired = 0 AND due_at <= ? ORDER BY due_at ASC",
            (now_iso,),
        ).fetchall()
        for row in due_timers:
            conn.execute("UPDATE timers SET fired = 1 WHERE id = ?", (row["id"],))
            alerts.append(
                {
                    "kind": "timer",
                    "id": row["id"],
                    "title": f"Timer finished: {row['label']}",
                    "speech": f"Timer finished. {row['label']}.",
                    "due_at": row["due_at"],
                }
            )

        due_reminders = conn.execute(
            "SELECT id, text, due_at FROM reminders WHERE fired = 0 AND due_at <= ? ORDER BY due_at ASC",
            (now_iso,),
        ).fetchall()
        for row in due_reminders:
            conn.execute("UPDATE reminders SET fired = 1 WHERE id = ?", (row["id"],))
            alerts.append(
                {
                    "kind": "reminder",
                    "id": row["id"],
                    "title": f"Reminder: {row['text']}",
                    "speech": f"Reminder. {row['text']}.",
                    "due_at": row["due_at"],
                }
            )

    return alerts
