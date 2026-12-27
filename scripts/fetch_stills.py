#!/usr/bin/env python3
"""Download a few extra stills per film from TMDB, for the show's moving backgrounds.

Writes assets/stills/<slug>-<n>.jpg and js/stills.js (window.STILLS = {slug: [paths]}).
Only textless backdrops are used, so no title cards turn up behind the slides.

  python3 scripts/fetch_stills.py            # 3 stills per film
  python3 scripts/fetch_stills.py --per 4
"""
import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as bd  # noqa: E402  (TMDB client, cache, download helper)


def main():
    sys.stdout.reconfigure(errors="replace")  # a title the terminal can't show shouldn't stop the run
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--per", type=int, default=3, help="stills per film (default 3)")
    ap.add_argument("--data", default=bd.ROOT / "js" / "data.js", type=Path)
    args = ap.parse_args()

    bd.load_env()
    key = os.environ.get("TMDB_API_KEY")
    if not key:
        sys.exit("TMDB_API_KEY is missing from .env")
    tmdb = bd.TMDB(key)
    t = args.data.read_text(encoding="utf-8-sig")
    films = json.loads(t[t.index("{"):t.rindex("}") + 1])["films"]

    stills = {}
    for f in films:
        if not f.get("tmdbId"):
            continue
        d = tmdb.details(f["tmdbId"]) or {}
        main = d.get("backdrop_path")
        shots = [b for b in (d.get("images") or {}).get("backdrops") or [] if b.get("iso_639_1") is None and b["file_path"] != main]
        shots.sort(key=lambda b: (b.get("vote_count") or 0, b.get("vote_average") or 0, b.get("width") or 0), reverse=True)
        got = []
        for n, b in enumerate(shots[:args.per], 1):
            p = bd.download(f"{bd.TMDB_IMG}w780{b['file_path']}", f"assets/stills/{f['slug']}-{n}.jpg")
            if p:
                got.append(p)
        if got:
            stills[f["slug"]] = got
        print(f"  {f['title']:<40} {len(got)} stills")

    out = bd.ROOT / "js" / "stills.js"
    out.write_text("// Extra film stills for the moving backgrounds. Made by scripts/fetch_stills.py.\nwindow.STILLS = "
                   + json.dumps(stills, indent=1) + ";\n", encoding="utf-8")
    print(f"\nWrote {out.relative_to(bd.ROOT)}: {sum(map(len, stills.values()))} stills for {len(stills)} films.")


if __name__ == "__main__":
    main()
