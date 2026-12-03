"""Regenerate the import-linter baseline in pyproject.toml.

Run from backend/:  uv run python scripts/update_import_baseline.py

The baseline lists today's layering violations (ignore_imports). It may only
shrink: after removing a violation from the code, rerun this script and commit
the smaller list. Never add a new entry by hand to make a check pass.
"""

import re
import subprocess
import sys
from pathlib import Path

PYPROJECT = Path(__file__).resolve().parent.parent / "pyproject.toml"
BEGIN = "# BEGIN import baseline (generated; shrink only)"
END = "# END import baseline"
PAIR = re.compile(r"(app\.[A-Za-z0-9_.]+) -> (app\.[A-Za-z0-9_.]+)")


def violations(text: str) -> list[str]:
    return sorted({f"{a} -> {b}" for a, b in PAIR.findall(text)})


def main() -> int:
    text = PYPROJECT.read_text()
    text = re.sub(
        rf"{re.escape(BEGIN)}.*?{re.escape(END)}\n", "", text, flags=re.S
    )
    text = text.replace("\nignore_imports = []\n", "\n")
    PYPROJECT.write_text(text)  # lint with no baseline
    out = subprocess.run(
        ["lint-imports"], capture_output=True, text=True, cwd=PYPROJECT.parent
    )
    found = violations(out.stdout + out.stderr)
    if out.returncode not in (0, 1):
        print(out.stdout, out.stderr)
        return out.returncode
    block = [BEGIN, "ignore_imports = ["]
    block += [f'    "{v}",' for v in found]
    block += ["]", END, ""]
    text = text.rstrip("\n") + "\n" + "\n".join(block)
    PYPROJECT.write_text(text)
    print(f"baseline: {len(found)} violations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
