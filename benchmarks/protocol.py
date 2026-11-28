"""Small, strict checkpoint contract shared by adapters and the runner."""
from __future__ import annotations

import math
import re

from . import PROTOCOL


def decimal(value, minimum=1):
    if not isinstance(value, str) or not re.fullmatch(r"0|[1-9][0-9]*", value):
        raise ValueError("integers must be canonical decimal strings, never JSON floats")
    number = int(value)
    if number < minimum:
        raise ValueError(f"integer must be >= {minimum}")
    return number


def partition(n_text, factors, remaining):
    n = decimal(n_text)
    if not isinstance(factors, list) or not isinstance(remaining, list):
        raise ValueError("checkpoint requires factors and remaining lists")
    if len(factors) + len(remaining) > 2 * n.bit_length() + 1:
        raise ValueError("too many partition entries")
    total, normalized = 1, []
    for entry in factors:
        if not isinstance(entry, dict):
            raise ValueError("factor entries must be objects")
        value = decimal(entry.get("value"), 2)
        exponent = entry.get("exponent", 1)
        if type(exponent) is not int or not 1 <= exponent <= n.bit_length():
            raise ValueError("invalid exponent")
        if value > n or (value.bit_length() - 1) * exponent > n.bit_length():
            raise ValueError("factor power exceeds input")
        total *= value ** exponent
        if total > n or n % total:
            raise ValueError("factor does not divide input partition")
        # Backend primality labels and timing claims are deliberately excluded.
        normalized.append({"value": str(value), "exponent": exponent})
    normalized_remaining = []
    for text in remaining:
        value = decimal(text, 2)
        total *= value
        if total > n or n % total:
            raise ValueError("remainder does not divide input partition")
        normalized_remaining.append(str(value))
    if total != n:
        raise ValueError("checkpoint product does not equal original input")
    return normalized, normalized_remaining


def checkpoint(n_text, factors, remaining, **extra):
    factors, remaining = partition(n_text, factors, remaining)
    return {"protocol": PROTOCOL, "type": "checkpoint", "input": n_text,
            "factors": factors, "remaining": remaining, **extra}


def validate_message(message, n_text):
    if not isinstance(message, dict) or message.get("protocol") != PROTOCOL:
        raise ValueError("missing or wrong checkpoint protocol")
    kind = message.get("type")
    if kind not in {"metadata", "checkpoint", "result", "phase", "error", "classification", "backend-output"}:
        raise ValueError("unsupported protocol message type")
    if kind == "checkpoint":
        if message.get("input") != n_text:
            raise ValueError("checkpoint input differs from original input")
        return partition(n_text, message.get("factors"), message.get("remaining"))
    if kind == "classification":
        decimal(message.get("value"), 2)
        if message.get("primality") not in {"prime", "probable", "composite", "unknown"}:
            raise ValueError("invalid primality status")
        seconds = message.get("wall_seconds")
        if type(seconds) not in (int, float) or not math.isfinite(seconds) or seconds < 0:
            raise ValueError("invalid classification timing")
    return None
