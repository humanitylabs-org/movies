"""Floating text panels are opaque in every skin, hosted and standalone (movies#28).

Runs tests/opaque_overlays_browser.cjs; set PLAYWRIGHT_MODULE to a Node playwright package (and optionally TOKENS_CSS
to wizard-ux web/kit/wizard-tokens.css). Skips when Node or Node playwright is not available.
"""
from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_floating_text_panels_are_opaque():
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    module = os.environ.get("PLAYWRIGHT_MODULE", "playwright")
    probe = subprocess.run([node, "-e", f"require({module!r})"], capture_output=True, cwd=ROOT)
    if probe.returncode:
        pytest.skip("Node playwright is unavailable; set PLAYWRIGHT_MODULE")
    run = subprocess.run([node, str(ROOT / "tests" / "opaque_overlays_browser.cjs")], capture_output=True, text=True, cwd=ROOT, timeout=240)
    assert run.returncode == 0, run.stdout[-4000:] + run.stderr[-4000:]
    assert "PASS opaque overlays" in run.stdout
