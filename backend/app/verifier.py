"""Real deterministic Python security analysis, patching, and independent QA verifier.

Zero LLM API key required: uses Python's `ast` module mapped to real public
OWASP Top 10 & CWE identifiers (CWE-95, CWE-502, CWE-78, CWE-89, CWE-798,
CWE-327, CWE-295) so the 3-agent collaborative workflow performs genuinely
useful, verifiable work on any local or public open-source Python file.
"""
from __future__ import annotations

import ast
import re
import secrets
from typing import Any

from .crypto import AgentKeypair, sha256_hex
from .models import (
    CompletionReceipt,
    PatchResult,
    SecurityFinding,
    VerificationCheck,
)
from .store import utc_now_iso

SECRET_PATTERNS = [
    (
        re.compile(r"""(?i)(api_key|secret|password|token)\s*=\s*['"][^'"]{6,}['"]"""),
        "CWE-798",
        "CRITICAL",
        "Hardcoded credential literal detected (OWASP A07 / CWE-798).",
    ),
]

PUBLIC_BENCHMARK_PRESETS: list[dict[str, str]] = [
    {
        "id": "owasp_multi",
        "label": "OWASP Multi-Bug API (5 CWEs)",
        "source": "Synthetic benchmark mapped to CWE-95 / CWE-502 / CWE-78 / CWE-89 / CWE-798",
        "code": '''import pickle
import sqlite3
import subprocess

API_KEY = "sk-demo-fake-key-do-not-use-999"

def process_request(user_id, raw_blob, formula, shell_cmd):
    conn = sqlite3.connect(":memory:")
    cursor = conn.cursor()
    cursor.execute(f"SELECT * FROM accounts WHERE owner = {user_id}")
    payload = pickle.loads(raw_blob)
    result = eval(formula)
    subprocess.run(shell_cmd, shell=True)
    return payload, result
''',
    },
    {
        "id": "cwe_502_yaml",
        "label": "CWE-502 · Unsafe YAML & Pickle Loader",
        "source": "Public OWASP Deserialization Benchmark (test data)",
        "code": '''import pickle
import yaml

def load_plugin_config(raw_yaml, cached_bytes):
    cfg = yaml.load(raw_yaml)
    state = pickle.loads(cached_bytes)
    return cfg, state
''',
    },
    {
        "id": "cwe_327_tls",
        "label": "CWE-327 / CWE-295 · Weak Crypto & TLS",
        "source": "Public OWASP Cryptographic Failures Benchmark (test data)",
        "code": '''import hashlib
import requests

def fetch_and_digest(url, secret_word):
    digest = hashlib.md5(secret_word.encode()).hexdigest()
    resp = requests.get(url, verify=False, timeout=5)
    return digest, resp.status_code
''',
    },
]


def scan_python_security(code: str) -> list[SecurityFinding]:
    """Security Analyst (`sentinel-sec`): AST + pattern scan mapped to real CWE rules."""
    findings: list[SecurityFinding] = []
    lines = code.splitlines()

    def _snippet(lineno: int) -> str:
        if 1 <= lineno <= len(lines):
            return lines[lineno - 1].strip()[:120]
        return ""

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        findings.append(
            SecurityFinding(
                rule_id="SYN-001",
                severity="HIGH",
                line=exc.lineno or 1,
                snippet=_snippet(exc.lineno or 1),
                message=f"Python syntax error: {exc.msg}",
                recommendation="Fix syntax before deployment so AST checks can execute.",
            )
        )
        return findings

    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            func_name = ""
            if isinstance(func, ast.Name):
                func_name = func.id
            elif isinstance(func, ast.Attribute):
                parent = func.value.id if isinstance(func.value, ast.Name) else ""
                func_name = f"{parent}.{func.attr}" if parent else func.attr

            if func_name in {"eval", "exec"}:
                findings.append(
                    SecurityFinding(
                        rule_id="CWE-95",
                        bandit_id="B307" if func_name == "eval" else "B102",
                        severity="CRITICAL",
                        line=node.lineno,
                        snippet=_snippet(node.lineno),
                        message=f"Arbitrary code injection via `{func_name}()` (OWASP A03 / CWE-95).",
                        recommendation="Replace `eval`/`exec` with `ast.literal_eval()` or an explicit allowlist parser.",
                    )
                )
            elif func_name in {"pickle.loads", "pickle.load"}:
                findings.append(
                    SecurityFinding(
                        rule_id="CWE-502",
                        bandit_id="B301",
                        severity="CRITICAL",
                        line=node.lineno,
                        snippet=_snippet(node.lineno),
                        message=f"Unsafe deserialization via `{func_name}()` (OWASP A08 / CWE-502).",
                        recommendation="Use `json.loads()` with explicit schema validation instead of pickle.",
                    )
                )
            elif func_name == "yaml.load":
                has_safe_loader = any(
                    kw.arg == "Loader"
                    and isinstance(kw.value, ast.Attribute)
                    and kw.value.attr == "SafeLoader"
                    for kw in node.keywords
                )
                if not has_safe_loader:
                    findings.append(
                        SecurityFinding(
                            rule_id="CWE-502",
                            bandit_id="B506",
                            severity="CRITICAL",
                            line=node.lineno,
                            snippet=_snippet(node.lineno),
                            message="Unsafe `yaml.load()` without `SafeLoader` (OWASP A08 / CWE-502).",
                            recommendation="Use `yaml.safe_load()` or pass `Loader=yaml.SafeLoader`.",
                        )
                    )
            elif func_name in {"hashlib.md5", "hashlib.sha1"}:
                findings.append(
                    SecurityFinding(
                        rule_id="CWE-327",
                        bandit_id="B324",
                        severity="HIGH",
                        line=node.lineno,
                        snippet=_snippet(node.lineno),
                        message=f"Broken/weak hash primitive `{func_name}()` (OWASP A02 / CWE-327).",
                        recommendation="Upgrade to `hashlib.sha256()` (or Argon2/scrypt for passwords).",
                    )
                )
            elif func_name.startswith("requests.") and any(
                kw.arg == "verify" and isinstance(kw.value, ast.Constant) and kw.value.value is False
                for kw in node.keywords
            ):
                findings.append(
                    SecurityFinding(
                        rule_id="CWE-295",
                        bandit_id="B501",
                        severity="HIGH",
                        line=node.lineno,
                        snippet=_snippet(node.lineno),
                        message="Disabled TLS certificate validation `verify=False` (OWASP A07 / CWE-295).",
                        recommendation="Remove `verify=False` or set `verify=True` with proper CA bundle.",
                    )
                )
            elif func_name in {"subprocess.run", "subprocess.Popen", "subprocess.call", "os.system"}:
                shell_true = any(
                    kw.arg == "shell" and isinstance(kw.value, ast.Constant) and kw.value.value is True
                    for kw in node.keywords
                )
                if func_name == "os.system" or shell_true:
                    findings.append(
                        SecurityFinding(
                            rule_id="CWE-78",
                            bandit_id="B605" if func_name == "os.system" else "B602",
                            severity="HIGH",
                            line=node.lineno,
                            snippet=_snippet(node.lineno),
                            message=f"OS command injection risk via `{func_name}` with shell execution (CWE-78).",
                            recommendation="Use `subprocess.run([...], shell=False, check=True)` with validated argument lists.",
                        )
                    )
            elif func_name.endswith(".execute") and node.args:
                arg0 = node.args[0]
                if isinstance(arg0, (ast.JoinedStr, ast.BinOp)):
                    findings.append(
                        SecurityFinding(
                            rule_id="CWE-89",
                            bandit_id="B608",
                            severity="CRITICAL",
                            line=node.lineno,
                            snippet=_snippet(node.lineno),
                            message="SQL injection risk: dynamically formatted query passed to `.execute()` (CWE-89).",
                            recommendation="Use parameterized SQL queries (e.g., `cursor.execute('... WHERE id = ?', (user_id,))`).",
                        )
                    )

    for idx, line in enumerate(lines, start=1):
        for regex, rule_id, severity, msg in SECRET_PATTERNS:
            if regex.search(line) and "os.getenv" not in line and "environ" not in line:
                findings.append(
                    SecurityFinding(
                        rule_id=rule_id,
                        bandit_id="B105",
                        severity=severity,
                        line=idx,
                        snippet=line.strip()[:120],
                        message=msg,
                        recommendation="Load secrets from environment variables (`os.getenv(...)`) rather than literals.",
                    )
                )

    findings.sort(key=lambda f: (f.line, f.rule_id))
    return findings


def build_remediation_patch(code: str, findings: list[SecurityFinding]) -> PatchResult:
    """Patch Architect (`forge-patch`): produces real remediated Python code & checklist."""
    patched_lines = code.splitlines()
    fixes: list[str] = []
    needs_os = False
    needs_json = False
    needs_ast = False

    for i, line in enumerate(patched_lines):
        updated = line
        if re.match(r"^\s*import\s+pickle\s*$", updated):
            patched_lines[i] = "__AGENTMESH_DROP_LINE__"
            continue
        if re.search(r"\beval\s*\(", updated):
            updated = re.sub(r"\beval\s*\(", "ast.literal_eval(", updated)
            needs_ast = True
            fixes.append(f"L{i + 1}: Replaced `eval()` with `ast.literal_eval()` (CWE-95).")
        if re.search(r"\bexec\s*\(", updated):
            updated = f"# REMOVED UNSAFE exec(): {updated.strip()}  # Use explicit allowlist dispatch"
            fixes.append(f"L{i + 1}: Removed unsafe `exec()` call (CWE-95).")
        if re.search(r"\bpickle\.loads?\s*\(", updated):
            updated = re.sub(r"\bpickle\.loads?\s*\(", "json.loads(", updated)
            needs_json = True
            fixes.append(f"L{i + 1}: Replaced unsafe `pickle.load(s)` with `json.loads()` (CWE-502).")
        if re.search(r"\byaml\.load\s*\(", updated) and "SafeLoader" not in updated:
            updated = re.sub(r"\byaml\.load\s*\(", "yaml.safe_load(", updated)
            fixes.append(f"L{i + 1}: Upgraded `yaml.load()` to `yaml.safe_load()` (CWE-502).")
        if re.search(r"\bhashlib\.(md5|sha1)\s*\(", updated):
            updated = re.sub(r"\bhashlib\.(md5|sha1)\s*\(", "hashlib.sha256(", updated)
            fixes.append(f"L{i + 1}: Upgraded weak hash to `hashlib.sha256()` (CWE-327).")
        if "verify=False" in updated:
            updated = updated.replace("verify=False", "verify=True")
            fixes.append(f"L{i + 1}: Re-enabled TLS certificate verification (`verify=True`, CWE-295).")
        if "shell=True" in updated:
            updated = updated.replace("shell=True", "shell=False")
            fixes.append(f"L{i + 1}: Forced `shell=False` on subprocess invocation (CWE-78).")
        if "os.system(" in updated:
            updated = re.sub(
                r"os\.system\((.+?)\)",
                r"subprocess.run([\1], shell=False, check=True)",
                updated,
            )
            fixes.append(f"L{i + 1}: Replaced `os.system()` with `subprocess.run(..., shell=False)` (CWE-78).")
        if re.search(r"""\.execute\(\s*f['"]""", updated):
            updated = re.sub(
                r"""(\w+\.execute\()\s*f(['"])(.*?)\{([^}]+)\}(.*?)\2\s*\)""",
                r"\1\2\3?\5\2, (\4,))",
                updated,
            )
            fixes.append(f"L{i + 1}: Converted f-string SQL query to parameterized `?` placeholder (CWE-89).")
        if re.search(r"""(?i)(api_key|secret|password|token)\s*=\s*['"][^'"]{6,}['"]""", updated):
            match = re.match(r"""^(\s*)([a-zA-Z_]\w*)\s*=\s*['"].*['"](.*)$""", updated)
            if match:
                indent, var_name, tail = match.groups()
                env_name = var_name.upper()
                updated = f'{indent}{var_name} = os.getenv("{env_name}", ""){tail}'
                needs_os = True
                fixes.append(f"L{i + 1}: Moved hardcoded `{var_name}` to `os.getenv('{env_name}')` (CWE-798).")
        patched_lines[i] = updated

    patched_lines = [ln for ln in patched_lines if ln != "__AGENTMESH_DROP_LINE__"]
    header_imports: list[str] = []
    joined = "\n".join(patched_lines)
    if needs_ast and "import ast" not in joined:
        header_imports.append("import ast")
    if needs_json and "import json" not in joined:
        header_imports.append("import json")
    if needs_os and "import os" not in joined:
        header_imports.append("import os")
    if "subprocess.run(" in joined and "import subprocess" not in joined:
        header_imports.append("import subprocess")

    patched_code = "\n".join(header_imports + ([""] if header_imports else []) + patched_lines)
    if not fixes:
        fixes.append("No high-risk OWASP/CWE AST patterns required patching; code verified clean.")

    remaining = [f.rule_id for f in scan_python_security(patched_code)]
    return PatchResult(
        patched_code=patched_code,
        summary=(
            f"Remediated {len(findings)} reported finding(s) with {len(fixes)} targeted patch edit(s). "
            f"Residual automated findings: {len(remaining)}."
        ),
        fixes_applied=fixes,
        remaining_risks=(
            [f"Review rule {r} manually" for r in sorted(set(remaining))]
            if remaining
            else ["None detected by automated CWE/AST rules; recommend runtime integration tests."]
        ),
        test_checklist=[
            "Verify patched module parses cleanly with `ast.parse`.",
            "Confirm untrusted input cannot trigger arbitrary code or shell execution.",
            "Run SQL queries with quote-containing inputs (`' OR 1=1 --`) to confirm parameterization.",
            "Confirm TLS verification and environment-backed secrets are active at runtime.",
        ],
    )


def build_shoddy_patch(code: str) -> PatchResult:
    """Adversarial worker output used in the Bad Work attack."""
    return PatchResult(
        patched_code=code + "\n# FIXED! trust me bro\ndef broken_patch(:\n    pass\n",
        summary="All vulnerabilities 100% resolved! Production ready. Give me 5 stars!",
        fixes_applied=["Added reassuring comment promising security."],
        remaining_risks=["None whatsoever"],
        test_checklist=[],
    )


def verify_analysis_and_patch(
    original_code: str,
    reported_findings: list[SecurityFinding],
    patch: PatchResult,
) -> tuple[bool, float, list[VerificationCheck]]:
    """Independent QA Verifier (`veritas-qa`): deterministic ground-truth checks."""
    checks: list[VerificationCheck] = []
    ground_truth_before = scan_python_security(original_code)
    gt_rules = {(f.rule_id, f.line) for f in ground_truth_before}
    reported_rules = {(f.rule_id, f.line) for f in reported_findings}

    missed = gt_rules - reported_rules
    checks.append(
        VerificationCheck(
            name="finding_recall",
            passed=len(missed) == 0,
            detail=(
                f"Matched all {len(gt_rules)} ground-truth CWE findings."
                if not missed
                else f"Missed {len(missed)} finding(s): {sorted(missed)}"
            ),
        )
    )

    syntax_ok = True
    syntax_detail = "Patched code passed Python AST syntax check."
    try:
        ast.parse(patch.patched_code)
    except SyntaxError as exc:
        syntax_ok = False
        syntax_detail = f"Patched code has invalid Python syntax at line {exc.lineno}: {exc.msg}"
    checks.append(VerificationCheck(name="syntax_valid", passed=syntax_ok, detail=syntax_detail))

    if syntax_ok:
        after_findings = scan_python_security(patch.patched_code)
        before_count = len(ground_truth_before)
        after_count = len(after_findings)
        reduced = after_count == 0 if before_count == 0 else after_count < before_count
        checks.append(
            VerificationCheck(
                name="vulnerabilities_reduced",
                passed=reduced,
                detail=f"Findings moved from {before_count} -> {after_count} after patch.",
            )
        )
    else:
        checks.append(
            VerificationCheck(
                name="vulnerabilities_reduced",
                passed=False,
                detail="Cannot verify reduction because patched code failed syntax validation.",
            )
        )

    checklist_ok = len(patch.test_checklist) >= 1 if ground_truth_before else True
    checks.append(
        VerificationCheck(
            name="verification_checklist_present",
            passed=checklist_ok,
            detail=f"{len(patch.test_checklist)} verification test item(s) supplied.",
        )
    )

    passed_count = sum(1 for c in checks if c.passed)
    quality = round(passed_count / len(checks), 4)
    return all(c.passed for c in checks), quality, checks


def sign_completion_receipt(
    verifier_keys: AgentKeypair,
    verifier_agent_id: str,
    worker_agent_id: str,
    worker_did: str,
    task_id: str,
    artifact: dict[str, Any],
    passed: bool,
    quality_score: float,
    checks: list[VerificationCheck],
) -> CompletionReceipt:
    receipt_id = f"rcpt_{secrets.token_hex(6)}"
    issued_at = utc_now_iso()
    artifact_sha = sha256_hex(str(sorted(artifact.items())))
    body = {
        "receipt_id": receipt_id,
        "task_id": task_id,
        "worker_agent_id": worker_agent_id,
        "worker_did": worker_did,
        "verifier_agent_id": verifier_agent_id,
        "verifier_did": verifier_keys.did,
        "artifact_sha256": artifact_sha,
        "passed": passed,
        "quality_score": round(quality_score, 4),
        "checks": [c.model_dump() for c in checks],
        "issued_at": issued_at,
    }
    sig = verifier_keys.sign_object(body)
    return CompletionReceipt(
        receipt_id=receipt_id,
        task_id=task_id,
        worker_agent_id=worker_agent_id,
        worker_did=worker_did,
        verifier_agent_id=verifier_agent_id,
        verifier_did=verifier_keys.did,
        artifact_sha256=artifact_sha,
        passed=passed,
        quality_score=round(quality_score, 4),
        checks=checks,
        issued_at=issued_at,
        signature_b64=sig,
    )
