from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def set_timer(ctx: dict[str, Any], duration_seconds: int, label: str = "Timer") -> dict[str, Any]:
    seconds = int(duration_seconds)
    if seconds <= 0 or seconds > 86400 * 7:
        return {"ok": False, "error": "Timer duration must be between 1 second and 7 days."}

    clean_label = (label or "Timer").strip() or "Timer"
    now = _utc_now()
    due_at = now + timedelta(seconds=seconds)
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "INSERT INTO timers (label, due_at, fired, created_at) VALUES (?, ?, 0, ?)",
            (clean_label, due_at.isoformat(), now.isoformat()),
        )
        timer_id = int(cursor.lastrowid)

    return {
        "ok": True,
        "id": timer_id,
        "label": clean_label,
        "duration_seconds": seconds,
        "due_at_local": due_at.astimezone().strftime("%Y-%m-%d %H:%M:%S"),
    }


def list_timers(ctx: dict[str, Any]) -> dict[str, Any]:
    now = _utc_now()
    with ctx["connect_db"]() as conn:
        rows = conn.execute(
            "SELECT id, label, due_at FROM timers WHERE fired = 0 ORDER BY due_at ASC"
        ).fetchall()

    items = []
    for row in rows:
        due = datetime.fromisoformat(row["due_at"])
        remaining = max(0, int((due - now).total_seconds()))
        items.append(
            {
                "id": row["id"],
                "label": row["label"],
                "remaining_seconds": remaining,
                "due_at_local": due.astimezone().strftime("%Y-%m-%d %H:%M:%S"),
            }
        )
    return {"ok": True, "count": len(items), "timers": items}


def cancel_timer(ctx: dict[str, Any], timer_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "DELETE FROM timers WHERE id = ? AND fired = 0",
            (int(timer_id),),
        )
        if cursor.rowcount == 0:
            return {"ok": False, "error": f"Active timer #{timer_id} not found."}
    return {"ok": True, "cancelled_timer_id": int(timer_id)}


def _describe_cancel_timer(ctx: dict[str, Any], args: dict[str, Any]) -> str:
    timer_id = int(args.get("timer_id", 0))
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT label FROM timers WHERE id = ? AND fired = 0",
            (timer_id,),
        ).fetchone()
    if row:
        return f"Cancel timer #{timer_id} ({row['label']})?"
    return f"Cancel timer #{timer_id}?"


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "set_timer",
            "description": "Start a countdown timer that alerts with sound and speech when finished.",
            "parameters": {
                "type": "object",
                "properties": {
                    "duration_seconds": {
                        "type": "integer",
                        "description": "Timer length in seconds (e.g. 60 for 1 minute, 300 for 5 minutes).",
                    },
                    "label": {
                        "type": "string",
                        "description": "Short label for the timer, e.g. 'Tea' or 'Break'.",
                    },
                },
                "required": ["duration_seconds"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_timers",
            "description": "List all currently running timers and their remaining seconds.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cancel_timer",
            "description": "Cancel an active timer by ID. Requires user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "timer_id": {
                        "type": "integer",
                        "description": "The ID of the timer to cancel.",
                    }
                },
                "required": ["timer_id"],
            },
        },
    },
]

HANDLERS = {
    "set_timer": lambda ctx, args: set_timer(
        ctx,
        int(args.get("duration_seconds", 0)),
        str(args.get("label", "Timer")),
    ),
    "list_timers": lambda ctx, _args: list_timers(ctx),
    "cancel_timer": lambda ctx, args: cancel_timer(ctx, int(args.get("timer_id", 0))),
}

CONFIRMATION_DESCRIPTIONS = {
    "cancel_timer": _describe_cancel_timer,
}
