"""Regenerate the import-linter baseline in pyproject.toml.

Run from backend/:  uv run python scripts/update_import_baseline.py
(refuses to add violations; --allow-new overrides, for reviewed exceptions)

The baseline lists today's layering violations (ignore_imports). It may only
shrink: after removing a violation from the code, rerun this script and commit
the smaller list. Never add a new entry by hand to make a check pass.

The script lints a temporary copy of the config without a baseline, and only
rewrites pyproject.toml (atomically) when import-linter ran cleanly and its
output contains the contract result. Config or parse errors change nothing.
"""

import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

PYPROJECT = Path(__file__).resolve().parent.parent / "pyproject.toml"
BEGIN = "# BEGIN import baseline (generated; shrink only)"
END = "# END import baseline"
PAIR = re.compile(r"(app\.[A-Za-z0-9_.]+) -> (app\.[A-Za-z0-9_.]+)")
LAYERS = re.compile(r"^layers = \[\n.*?^\]\n", re.S | re.M)
OLD_BLOCK = re.compile(rf"{re.escape(BEGIN)}.*?{re.escape(END)}\n", re.S)


def violations(text: str) -> list[str]:
    return sorted({f"{a} -> {b}" for a, b in PAIR.findall(text)})


def strip_baseline(text: str) -> str:
    return OLD_BLOCK.sub("", text)


def with_baseline(text: str, found: list[str]) -> str:
    """Insert the baseline right after the layers array of the contract."""
    match = LAYERS.search(text)
    if match is None:
        raise ValueError(
            "could not find the `layers = [...]` array in pyproject.toml"
        )
    block = [BEGIN, "ignore_imports = ["]
    block += [f'    "{v}",' for v in found]
    block += ["]", END, ""]
    return text[: match.end()] + "\n".join(block) + text[match.end() :]


def main() -> int:
    allow_new = "--allow-new" in sys.argv[1:]
    original = PYPROJECT.read_text()
    bare = strip_baseline(original)
    try:
        with_baseline(bare, [])  # validates the anchor before doing any work
    except ValueError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2

    with tempfile.NamedTemporaryFile(
        "w",
        suffix=".toml",
        delete=False,  # system temp dir: nothing to commit
    ) as handle:
        handle.write(bare)
        probe = Path(handle.name)
    try:
        out = subprocess.run(
            ["lint-imports", str(probe)],
            capture_output=True,
            text=True,
            cwd=PYPROJECT.parent,
        )
    finally:
        probe.unlink(missing_ok=True)

    output = out.stdout + out.stderr
    found = violations(output)
    if out.returncode not in (0, 1) or "Contracts:" not in output:
        print(output, file=sys.stderr)
        print(
            "error: import-linter did not report a contract result; "
            "pyproject.toml unchanged",
            file=sys.stderr,
        )
        return out.returncode or 2
    if out.returncode == 1 and not found:
        print(output, file=sys.stderr)
        print(
            "error: import-linter failed but no violations were parsed; "
            "pyproject.toml unchanged",
            file=sys.stderr,
        )
        return 1

    added = sorted(set(found) - set(violations(original)))
    if added and not allow_new:
        print("\n".join(added), file=sys.stderr)
        print(
            f"error: {len(added)} violation(s) above are not in the baseline. "
            "The baseline may only shrink: fix them, or pass --allow-new "
            "with a reviewer's agreement. pyproject.toml unchanged",
            file=sys.stderr,
        )
        return 1

    updated = with_baseline(bare, found)
    fd, tmp = tempfile.mkstemp(dir=PYPROJECT.parent, suffix=".tmp")
    with os.fdopen(fd, "w") as handle:
        handle.write(updated)
    os.replace(tmp, PYPROJECT)
    print(f"baseline: {len(found)} violations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
