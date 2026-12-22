"""Bundle the spectator UI and the public match into one offline HTML file."""

import argparse
import base64
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "src/main/resources/static/spectator"


def bundle(output):
    esbuild = shutil.which("esbuild")
    if not esbuild:
        raise SystemExit("Install esbuild and add it to PATH first.")
    js = subprocess.check_output(
        [
            esbuild,
            "viewer.js",
            "--bundle",
            "--minify",
            "--platform=browser",
            "--target=chrome110",
            "--format=iife",
        ],
        cwd=ROOT,
        encoding="utf-8",
    )
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "viewer.css").read_text(encoding="utf-8")
    sample = base64.b64encode((ROOT / "kotd4.cav2").read_bytes()).decode("ascii")
    style_tag = '<link rel="stylesheet" href="viewer.css">'
    script_tag = '<script type="module" src="viewer.js"></script>'
    if html.count(style_tag) != 1 or html.count(script_tag) != 1 or "</script" in js.lower():
        raise ValueError("Check the spectator HTML and inline script before publishing.")
    embedded = f'<script type="application/octet-stream" id="packaged-demo">{sample}</script>'
    for filename in ("village.webp", "figures.webp", "arabia.webp", "grass.webp"):
        encoded = base64.b64encode((ROOT / filename).read_bytes()).decode("ascii")
        embedded += f'<img hidden alt="" id="{filename}" src="data:image/webp;base64,{encoded}">'
    for filename in ("metal-clang.wav", "book-place.wav", "cloth-2.wav", "bell-ding.wav"):
        encoded = base64.b64encode((ROOT / filename).read_bytes()).decode("ascii")
        embedded += f'<script type="application/octet-stream" id="{filename}">{encoded}</script>'
    html = html.replace(style_tag, f"<style>{css}</style>")
    html = html.replace(script_tag, embedded + f"<script>{js}</script>")
    output.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path)
    bundle(cli.parse_args().output)
