from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_due_time(due_at: str | None, minutes_from_now: float | None) -> datetime | None:
    if minutes_from_now is not None:
        mins = float(minutes_from_now)
        if mins <= 0:
            return None
        return _utc_now() + timedelta(minutes=mins)

    if not due_at:
        return None
    raw = due_at.strip()
    if not raw:
        return None

    local_tz = datetime.now().astimezone().tzinfo
    normalized = raw.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%H:%M"):
            try:
                parsed = datetime.strptime(raw, fmt)
                if fmt == "%H:%M":
                    now_local = datetime.now(local_tz)
                    dt = now_local.replace(
                        hour=parsed.hour, minute=parsed.minute, second=0, microsecond=0
                    )
                    if dt <= now_local:
                        dt += timedelta(days=1)
                else:
                    dt = parsed.replace(tzinfo=local_tz)
                break
            except ValueError:
                dt = None
        if dt is None:
            return None

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=local_tz)
    return dt.astimezone(timezone.utc)


def add_reminder(
    ctx: dict[str, Any],
    text: str,
    due_at: str | None = None,
    minutes_from_now: float | None = None,
) -> dict[str, Any]:
    clean_text = text.strip()
    if not clean_text:
        return {"ok": False, "error": "Reminder text cannot be empty."}

    due_utc = _parse_due_time(due_at, minutes_from_now)
    if due_utc is None:
        return {
            "ok": False,
            "error": (
                "Provide a valid future 'minutes_from_now' or 'due_at' "
                "(ISO format like '2026-12-27 21:30')."
            ),
        }

    now = _utc_now()
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "INSERT INTO reminders (text, due_at, fired, created_at) VALUES (?, ?, 0, ?)",
            (clean_text, due_utc.isoformat(), now.isoformat()),
        )
        reminder_id = int(cursor.lastrowid)

    return {
        "ok": True,
        "id": reminder_id,
        "text": clean_text,
        "due_at_local": due_utc.astimezone().strftime("%Y-%m-%d %H:%M:%S"),
    }


def list_reminders(ctx: dict[str, Any], include_fired: bool = False) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        if include_fired:
            rows = conn.execute(
                "SELECT id, text, due_at, fired FROM reminders ORDER BY due_at ASC"
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, text, due_at, fired FROM reminders WHERE fired = 0 ORDER BY due_at ASC"
            ).fetchall()

    items = []
    for row in rows:
        due = datetime.fromisoformat(row["due_at"])
        items.append(
            {
                "id": row["id"],
                "text": row["text"],
                "due_at_local": due.astimezone().strftime("%Y-%m-%d %H:%M:%S"),
                "fired": bool(row["fired"]),
            }
        )
    return {"ok": True, "count": len(items), "reminders": items}


def delete_reminder(ctx: dict[str, Any], reminder_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "DELETE FROM reminders WHERE id = ?",
            (int(reminder_id),),
        )
        if cursor.rowcount == 0:
            return {"ok": False, "error": f"Reminder #{reminder_id} not found."}
    return {"ok": True, "deleted_reminder_id": int(reminder_id)}


def _describe_delete_reminder(ctx: dict[str, Any], args: dict[str, Any]) -> str:
    reminder_id = int(args.get("reminder_id", 0))
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT text, due_at FROM reminders WHERE id = ?",
            (reminder_id,),
        ).fetchone()
    if row:
        due = datetime.fromisoformat(row["due_at"]).astimezone().strftime("%Y-%m-%d %H:%M")
        return f"Delete reminder #{reminder_id}: \"{row['text']}\" ({due})?"
    return f"Delete reminder #{reminder_id}?"


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "add_reminder",
            "description": (
                "Save a persistent reminder (survives restart) that alerts with sound and speech. "
                "Pass either 'minutes_from_now' or 'due_at' in local time."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "text": {
                        "type": "string",
                        "description": "What to remind the user about.",
                    },
                    "minutes_from_now": {
                        "type": "number",
                        "description": "Relative time in minutes from now (e.g. 10 or 0.5).",
                    },
                    "due_at": {
                        "type": "string",
                        "description": "Absolute local date/time, e.g. '2026-12-27 21:30' or '21:30'.",
                    },
                },
                "required": ["text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_reminders",
            "description": "List saved upcoming reminders.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_reminder",
            "description": "Delete a saved reminder by ID. Requires user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "reminder_id": {
                        "type": "integer",
                        "description": "The ID of the reminder to delete.",
                    }
                },
                "required": ["reminder_id"],
            },
        },
    },
]

HANDLERS = {
    "add_reminder": lambda ctx, args: add_reminder(
        ctx,
        str(args.get("text", "")),
        args.get("due_at"),
        args.get("minutes_from_now"),
    ),
    "list_reminders": lambda ctx, _args: list_reminders(ctx),
    "delete_reminder": lambda ctx, args: delete_reminder(
        ctx, int(args.get("reminder_id", 0))
    ),
}

CONFIRMATION_DESCRIPTIONS = {
    "delete_reminder": _describe_delete_reminder,
}
