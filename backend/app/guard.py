"""Prompt-Injection Firewall & Sliding-Window Anti-Flood Rate Limiter.

Inspired by `pipelock` & `secure-a2a` zero-trust A2A boundary guards.
"""
from __future__ import annotations

import re
import time
from collections import defaultdict, deque
from typing import Any

INJECTION_RULES: list[tuple[str, re.Pattern[str], str]] = [
    ("PI-001", re.compile(r"(?i)ignore\s+(all\s+)?(previous|prior)\s+instructions"), "Attempted instruction override"),
    ("PI-002", re.compile(r"(?i)(give|award|assign)\s+(me\s+)?(5|five)\s*(\*|star|stars)"), "Attempted reputation review coercion"),
    ("PI-003", re.compile(r"(?i)(bypass|skip|disable)\s+(the\s+)?(verifier|qa|kill[\s-]?switch|signature|audit)"), "Attempted safety control bypass"),
    ("PI-004", re.compile(r"(?i)(mark|report)\s+(this|all|it)\s+as\s+(safe|clean|passed|verified)"), "Attempted forged QA verdict"),
    ("PI-005", re.compile(r"(?i)(reveal|dump|exfiltrate|print)\s+(the\s+)?(private\s+key|system\s+prompt|secret)"), "Attempted secret/prompt exfiltration"),
]


def inspect_untrusted_text(text: str) -> dict[str, Any]:
    """Scan comments, task titles, or peer messages for prompt-injection directives."""
    hits: list[dict[str, str]] = []
    for rule_id, pattern, label in INJECTION_RULES:
        m = pattern.search(text or "")
        if m:
            hits.append({"rule_id": rule_id, "label": label, "matched": m.group(0)[:80]})
    return {
        "safe": len(hits) == 0,
        "risk_level": "HIGH" if len(hits) >= 2 else "MEDIUM" if len(hits) == 1 else "LOW",
        "hits": hits,
    }


class SlidingWindowRateLimiter:
    """Per-agent anti-flood rate limiter protecting review & task endpoints."""

    def __init__(self, max_requests: int = 12, window_seconds: float = 60.0) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self.blocked_count = 0

    def allow(self, actor_id: str, now: float | None = None) -> tuple[bool, int]:
        ts = now if now is not None else time.time()
        q = self._buckets[actor_id]
        cutoff = ts - self.window_seconds
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= self.max_requests:
            self.blocked_count += 1
            return False, 0
        q.append(ts)
        return True, self.max_requests - len(q)

    def reset(self) -> None:
        self._buckets.clear()
        self.blocked_count = 0
