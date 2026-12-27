from __future__ import annotations

from datetime import datetime, timezone
from typing import Any


def save_memory(ctx: dict[str, Any], content: str) -> dict[str, Any]:
    clean = content.strip().rstrip(".")
    if not clean:
        return {"ok": False, "error": "Memory text cannot be empty."}

    now = datetime.now(timezone.utc).isoformat()
    with ctx["connect_db"]() as conn:
        existing = conn.execute(
            "SELECT id, content FROM memories WHERE LOWER(content) = LOWER(?)",
            (clean,),
        ).fetchone()
        if existing:
            return {"ok": True, "id": int(existing["id"]), "content": str(existing["content"])}

        cursor = conn.execute(
            "INSERT INTO memories (content, created_at) VALUES (?, ?)",
            (clean, now),
        )
        mem_id = int(cursor.lastrowid)
    return {"ok": True, "id": mem_id, "content": clean}


def list_memories(ctx: dict[str, Any]) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        rows = conn.execute(
            "SELECT id, content, created_at FROM memories ORDER BY id DESC"
        ).fetchall()
    return {
        "ok": True,
        "count": len(rows),
        "memories": [dict(row) for row in rows],
    }


def delete_memory(ctx: dict[str, Any], memory_id: int) -> dict[str, Any]:
    with ctx["connect_db"]() as conn:
        cursor = conn.execute(
            "DELETE FROM memories WHERE id = ?",
            (int(memory_id),),
        )
        if cursor.rowcount == 0:
            return {"ok": False, "error": f"Memory #{memory_id} not found."}
    return {"ok": True, "deleted_memory_id": int(memory_id)}


def load_memories(connect_db, limit: int = 50) -> list[dict[str, Any]]:
    with connect_db() as conn:
        rows = conn.execute(
            "SELECT id, content, created_at FROM memories ORDER BY id ASC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


def _describe_delete_memory(ctx: dict[str, Any], args: dict[str, Any]) -> str:
    memory_id = int(args.get("memory_id", 0))
    with ctx["connect_db"]() as conn:
        row = conn.execute(
            "SELECT content FROM memories WHERE id = ?",
            (memory_id,),
        ).fetchone()
    if row:
        preview = str(row["content"])[:80]
        return f"Delete memory #{memory_id}: \"{preview}\"?"
    return f"Delete memory #{memory_id}?"


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "save_memory",
            "description": (
                "Save a long-term fact or preference about the user to permanent SQLite memory "
                "ONLY when the user explicitly asks Jarvis to remember it (e.g. 'remember that...', "
                "'please remember...', 'don't forget...', 'save to memory...'). "
                "Always call this tool for explicit remember requests, including preferences. "
                "Never save facts automatically."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "content": {
                        "type": "string",
                        "description": "The exact fact the user asked Jarvis to remember.",
                    }
                },
                "required": ["content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_memories",
            "description": "List all long-term memories the user asked Jarvis to remember.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_memory",
            "description": "Delete a saved long-term memory by ID. Requires user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "memory_id": {
                        "type": "integer",
                        "description": "The ID of the memory to delete.",
                    }
                },
                "required": ["memory_id"],
            },
        },
    },
]

HANDLERS = {
    "save_memory": lambda ctx, args: save_memory(ctx, str(args.get("content", ""))),
    "list_memories": lambda ctx, _args: list_memories(ctx),
    "delete_memory": lambda ctx, args: delete_memory(ctx, int(args.get("memory_id", 0))),
}

CONFIRMATION_DESCRIPTIONS = {
    "delete_memory": _describe_delete_memory,
}
