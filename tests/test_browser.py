"""Runs tests/tests.js in headless Edge or Chrome and reports the result."""
import html
import os
import re
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import dev  # noqa: E402

BROWSERS = [
    Path(os.environ.get(base, "")) / tail
    for base in ("ProgramFiles(x86)", "ProgramFiles")
    for tail in ("Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe")
]


class JavaScript(unittest.TestCase):
    def test_suite_passes(self):
        browser = next((b for b in BROWSERS if b.is_file()), None)
        if browser is None:
            self.skipTest("Edge or Chrome is needed to run the JavaScript tests")
        server = dev.make_server(ROOT, 0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        url = f"http://127.0.0.1:{server.server_address[1]}/tests/index.html"
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
            page = subprocess.run(
                [str(browser), "--headless=new", "--disable-gpu", "--no-first-run",
                 f"--user-data-dir={profile}", "--virtual-time-budget=90000", "--dump-dom", url],
                capture_output=True, text=True, encoding="utf-8", timeout=120,
            ).stdout
        match = re.search(r'<pre id="results">(.*?)</pre>', page, re.S)
        report = html.unescape(match.group(1)) if match else "The test page did not load."
        self.assertRegex(report, r"ALL \d+ PASSED", report)
        print("\nJavaScript: " + report.strip().splitlines()[-1])


if __name__ == "__main__":
    unittest.main()
