from __future__ import annotations

from datetime import datetime, timezone
from typing import Any


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def create_note(ctx: dict[str, Any], title: str, content: str) -> dict[str, Any]:
    clean_title = title.strip()
    clean_content = content.strip()
    if not clean_title or not clean_content:
        return {"ok": False, "error": "Note title and content cannot be empty."}

    now = _utc_now()
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "INSERT INTO notes (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (clean_title, clean_content, now, now),
        )
        note_id = int(cursor.lastrowid)

    return {"ok": True, "id": note_id, "title": clean_title, "content": clean_content}


def list_notes(ctx: dict[str, Any]) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        rows = conn.execute(
            "SELECT id, title, content, updated_at FROM notes ORDER BY id DESC"
        ).fetchall()
    return {
        "ok": True,
        "count": len(rows),
        "notes": [
            {
                "id": row["id"],
                "title": row["title"],
                "content": row["content"],
                "updated_at": row["updated_at"],
            }
            for row in rows
        ],
    }


def update_note(
    ctx: dict[str, Any], note_id: int, content: str, title: str | None = None
) -> dict[str, Any]:
    clean_content = content.strip()
    if not clean_content:
        return {"ok": False, "error": "Updated note content cannot be empty."}

    now = _utc_now()
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT id, title FROM notes WHERE id = ?",
            (int(note_id),),
        ).fetchone()
        if not row:
            return {"ok": False, "error": f"Note #{note_id} not found."}

        new_title = title.strip() if title and title.strip() else str(row["title"])
        conn.execute(
            "UPDATE notes SET title = ?, content = ?, updated_at = ? WHERE id = ?",
            (new_title, clean_content, now, int(note_id)),
        )

    return {"ok": True, "id": int(note_id), "title": new_title, "content": clean_content}


def delete_note(ctx: dict[str, Any], note_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        cursor = conn.execute("DELETE FROM notes WHERE id = ?", (int(note_id),))
        if cursor.rowcount == 0:
            return {"ok": False, "error": f"Note #{note_id} not found."}
    return {"ok": True, "deleted_note_id": int(note_id)}


def _describe_update_note(ctx: dict[str, Any], args: dict[str, Any]) -> str:
    note_id = int(args.get("note_id", 0))
    content = str(args.get("content", "")).strip()
    with ctx["connect_db"]() as conn:
        row = conn.execute("SELECT title FROM notes WHERE id = ?", (note_id,)).fetchone()
    label = f"\"{row['title']}\"" if row else f"#{note_id}"
    preview = content[:80] + ("..." if len(content) > 80 else "")
    return f"Update note {label} to: \"{preview}\"?"


def _describe_delete_note(ctx: dict[str, Any], args: dict[str, Any]) -> str:
    note_id = int(args.get("note_id", 0))
    with ctx["connect_db"]() as conn:
        row = conn.execute("SELECT title FROM notes WHERE id = ?", (note_id,)).fetchone()
    if row:
        return f"Delete note #{note_id} (\"{row['title']}\")?"
    return f"Delete note #{note_id}?"


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "create_note",
            "description": "Save a new note in local SQLite storage.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Short title for the note."},
                    "content": {"type": "string", "description": "Body text of the note."},
                },
                "required": ["title", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_notes",
            "description": "List all saved notes with their IDs, titles, and contents.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_note",
            "description": "Modify an existing note by ID. Requires user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "note_id": {"type": "integer", "description": "ID of the note to update."},
                    "content": {"type": "string", "description": "New content for the note."},
                    "title": {"type": "string", "description": "Optional new title."},
                },
                "required": ["note_id", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_note",
            "description": "Delete a saved note by ID. Requires user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "note_id": {"type": "integer", "description": "ID of the note to delete."},
                },
                "required": ["note_id"],
            },
        },
    },
]

HANDLERS = {
    "create_note": lambda ctx, args: create_note(
        ctx, str(args.get("title", "")), str(args.get("content", ""))
    ),
    "list_notes": lambda ctx, _args: list_notes(ctx),
    "update_note": lambda ctx, args: update_note(
        ctx,
        int(args.get("note_id", 0)),
        str(args.get("content", "")),
        args.get("title"),
    ),
    "delete_note": lambda ctx, args: delete_note(ctx, int(args.get("note_id", 0))),
}

CONFIRMATION_DESCRIPTIONS = {
    "update_note": _describe_update_note,
    "delete_note": _describe_delete_note,
}
