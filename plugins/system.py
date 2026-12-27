from __future__ import annotations

from typing import Any

import psutil


def get_system_status() -> dict[str, Any]:
    cpu_percent = psutil.cpu_percent(interval=0.2)
    mem = psutil.virtual_memory()
    battery = psutil.sensors_battery()

    result: dict[str, Any] = {
        "ok": True,
        "cpu_percent": round(float(cpu_percent), 1),
        "ram_percent": round(float(mem.percent), 1),
        "ram_used_gb": round(mem.used / (1024**3), 2),
        "ram_total_gb": round(mem.total / (1024**3), 2),
    }

    if battery is None:
        result["battery"] = None
    else:
        mins_left = None
        if (
            not battery.power_plugged
            and 0 < battery.secsleft < 86400
            and battery.secsleft not in (
                psutil.POWER_TIME_UNKNOWN,
                psutil.POWER_TIME_UNLIMITED,
            )
        ):
            mins_left = int(battery.secsleft // 60)
        result["battery"] = {
            "percent": round(float(battery.percent), 0),
            "plugged_in": bool(battery.power_plugged),
            "minutes_left": mins_left,
        }

    return result


TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "get_system_status",
            "description": (
                "Get the laptop's current battery percentage, charging or plugged-in status, "
                "CPU usage, and RAM usage."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    }
]

HANDLERS = {
    "get_system_status": lambda _ctx, _args: get_system_status(),
}
