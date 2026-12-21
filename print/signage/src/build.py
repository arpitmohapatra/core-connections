"""Render every sign in this folder to a print-size vector PDF.

Usage (from anywhere):
    pip install segno
    python3 print/signage/src/build.py

1. Writes assets/qr-opc.svg, the QR code on the A-frame, pointing at OPC_URL.
   Change OPC_URL if the OPC site moves to a permanent domain, then rebuild.
2. Prints each *.html page here to ../<name>.pdf with headless Chrome. Page
   size comes from each page's @page rule, so the PDFs are at true size.
"""
import pathlib
import subprocess
import sys

import segno

OPC_URL = "https://arpitmohapatra.github.io/core-connections/pessary/"

CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
    "chromium",
]

SRC = pathlib.Path(__file__).resolve().parent
OUT = SRC.parent


def make_qr() -> None:
    qr = segno.make(OPC_URL, error="h", micro=False)
    qr.save(SRC / "assets" / "qr-opc.svg", kind="svg", border=0, dark="#1f2f4d",
            light=None, xmldecl=False, svgns=True, scale=10)


def chrome() -> str:
    for c in CHROME_CANDIDATES:
        try:
            subprocess.run([c, "--version"], capture_output=True, check=True)
            return c
        except (OSError, subprocess.CalledProcessError):
            continue
    sys.exit("Google Chrome / Chromium not found")


def render(browser: str, page: pathlib.Path) -> None:
    pdf = OUT / (page.stem + ".pdf")
    subprocess.run([
        browser, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
        "--virtual-time-budget=15000", "--run-all-compositor-stages-before-draw",
        f"--print-to-pdf={pdf}", page.as_uri(),
    ], check=True, capture_output=True)
    print("wrote", pdf.relative_to(OUT.parent.parent))


if __name__ == "__main__":
    make_qr()
    browser = chrome()
    pages = sorted(SRC.glob("*.html"))
    if len(sys.argv) > 1:
        pages = [p for p in pages if any(a in p.name for a in sys.argv[1:])]
    for page in pages:
        render(browser, page)
