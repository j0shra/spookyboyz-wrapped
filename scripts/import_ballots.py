"""Load sealed survey ballots into the show's data.

Takes ballot codes (the SPOOKY1.….END text people send after sealing), pasted in or saved
in any text file, plus ballot .json files or a Google Sheet CSV export. Keeps each person's LATEST ballot, and
rewrites every film's votes, quotes, kill-count guesses and the Spookies ballots in js/data.js.

Everything else in data.js (films, scores, art, kill counts) is left alone.

    python3 scripts/import_ballots.py -                  # paste the texts, then press Ctrl-D
    python3 scripts/import_ballots.py ballots.txt --dry-run   # codes saved in a file; report only
    python3 scripts/import_ballots.py ~/Downloads/Ballots.csv --dry-run   # report only
    python3 scripts/import_ballots.py ~/Downloads/Ballots.csv             # write js/data.js
    python3 scripts/import_ballots.py Ballots.csv dex.json --deadline 2027-01-09T23:59

An add-on ballot (extra.html: films added after people had sealed) is merged into that person's full ballot.
Whichever was sealed later wins where they disagree, and an add-on never blanks an answer.

Votes from anyone with no ballot are removed: after an import, the show reflects ballots only.
"""
import argparse
import base64
import csv
import json
import re
import sys
import zlib
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PREFIX = "window.WRAPPED = "
VALID_SCORES = {x / 2 for x in range(1, 11)}  # 0.5 … 5.0


def read_data(path):
    text = path.read_text(encoding="utf-8-sig")
    start = text.index(PREFIX) + len(PREFIX)
    return json.loads(text[start:].rstrip().rstrip(";"))


def write_data(path, data):
    path.write_text("// Votes loaded by scripts/import_ballots.py from sealed survey ballots.\n"
                    + PREFIX + json.dumps(data, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")


def parse_time(s):
    if not s:
        return None
    s = str(s).strip()
    for fmt in (None, "%m/%d/%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%m/%d/%Y"):
        try:
            t = datetime.fromisoformat(s.replace("Z", "+00:00")) if fmt is None else datetime.strptime(s, fmt)
            return t if t.tzinfo else t.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


CODE = re.compile(r"SPOOKY([01])\.([A-Za-z0-9_\-\s]+?)\.END")


def read_codes(text, label, problems):
    """Find every ballot code in a blob of text (a pasted message thread, a notes file…)."""
    found = 0
    for n, m in enumerate(CODE.finditer(text), start=1):
        found += 1
        raw = re.sub(r"\s+", "", m.group(2))
        try:
            blob = base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4))
            if m.group(1) == "1":
                blob = zlib.decompress(blob, -15)  # the browser's deflate-raw
            yield json.loads(blob.decode("utf-8")), f"{label} code {n}"
        except Exception as e:  # noqa: BLE001 - a mangled paste shouldn't stop the others
            problems.append(f"{label} code {n}: couldn't read it ({e.__class__.__name__}); it may be cut off. Ask for it again.")
    if not found:
        problems.append(f"{label}: no ballot codes found in it")


def answered(e):
    return isinstance(e, dict) and (e.get("seen") is False or isinstance(e.get("score"), (int, float)))


def merge_addon(full, full_when, addon, addon_when):
    """The full ballot with the add-on's films and changed awards filled in; the later of the two wins a conflict."""
    newer = addon_when >= full_when
    films, awards = dict(full.get("films") or {}), dict(full.get("awards") or {})
    for slug, e in (addon.get("films") or {}).items():
        if answered(e) and (newer or not answered(films.get(slug))):
            films[slug] = e
    for cat, pick in (addon.get("awards") or {}).items():
        if pick and (newer or not awards.get(cat)):
            awards[cat] = pick
    return {**full, "films": films, "awards": awards}


def load_ballots(paths, problems):
    """Yield (ballot, source label) from Sheet CSV exports and .json ballot files."""
    csv.field_size_limit(10_000_000)
    for p in paths:
        if p == "-":
            if sys.stdin.isatty():
                print("Paste the ballot codes (whole texts are fine), then press Ctrl-D (on Windows: Ctrl-Z, then Enter):", file=sys.stderr)
            yield from read_codes(sys.stdin.read(), "pasted text", problems)
            continue
        p = Path(p).expanduser()
        files = sorted(p.glob("*.json")) + sorted(p.glob("*.csv")) + sorted(p.glob("*.txt")) if p.is_dir() else [p]
        for f in files:
            if not f.exists():
                problems.append(f"{f}: file not found")
                continue
            if f.suffix.lower() == ".json":
                try:
                    yield json.loads(f.read_text(encoding="utf-8-sig")), f.name
                except json.JSONDecodeError as e:
                    problems.append(f"{f.name}: not valid JSON ({e})")
                continue
            if f.suffix.lower() != ".csv":
                yield from read_codes(f.read_text(encoding="utf-8-sig", errors="replace"), f.name, problems)
                continue
            with f.open(newline="", encoding="utf-8-sig") as fh:
                for i, row in enumerate(csv.reader(fh), start=1):
                    cell = next((c for c in reversed(row) if c.strip().startswith("{")), None)
                    if cell is None:
                        continue  # header or blank row
                    try:
                        b = json.loads(cell)
                    except json.JSONDecodeError as e:
                        problems.append(f"{f.name} row {i}: ballot JSON is broken ({e})")
                        continue
                    b.setdefault("submittedAt", row[0] if row else None)
                    yield b, f"{f.name} row {i}"


def load_summaries(path, films, members, problems):
    """Written summaries of what people said: {"overall": text, "people": {member: text}, "films": {slug: text}}."""
    if not path.exists():
        return None
    raw = json.loads(path.read_text(encoding="utf-8-sig"))
    for kind, known in (("people", members), ("films", films)):
        for key in raw.get(kind) or {}:
            if key not in known:
                problems.append(f"{path.name}: {key!r} under {kind} isn't in the data file, ignored")
    return {"overall": raw.get("overall") or "",
            "people": {k: v for k, v in (raw.get("people") or {}).items() if k in members and v},
            "films": {k: v for k, v in (raw.get("films") or {}).items() if k in films and v}}


def main():
    sys.stdout.reconfigure(errors="replace")  # a title the terminal can't show shouldn't stop the run
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sources", nargs="+", help="'-' to paste ballot codes, or text files of codes, ballot .json files, Sheet CSV exports, or a folder of them")
    ap.add_argument("--data", default=ROOT / "js" / "data.js", type=Path, help="data file to read (default js/data.js)")
    ap.add_argument("--out", type=Path, help="where to write (default: same as --data)")
    ap.add_argument("--deadline", help="ignore ballots sealed after this time, e.g. 2027-01-09T23:59")
    ap.add_argument("--summaries", default=ROOT / "data" / "summaries.json", type=Path, help="written summaries of the comments (optional)")
    ap.add_argument("--dry-run", action="store_true", help="print the report, write nothing")
    args = ap.parse_args()

    data = read_data(args.data)
    members = {m["id"]: m for m in data["members"]}
    by_name = {m["name"].strip().lower(): m["id"] for m in data["members"]}
    films = {f.get("slug"): f for f in data["films"]}
    if None in films:
        sys.exit("Films in the data file have no 'slug'. Regenerate it with the current scripts first.")
    deadline = parse_time(args.deadline) if args.deadline else None
    if args.deadline and not deadline:
        sys.exit(f"Couldn't read --deadline {args.deadline!r}. Use a form like 2027-01-09T23:59.")

    problems, late = [], []
    latest, counts, addons = {}, {}, {}
    for b, src in load_ballots(args.sources, problems):
        mid = str(b.get("member", "")).strip().lower()
        mid = mid if mid in members else by_name.get(str(b.get("name", "")).strip().lower())
        if not mid:
            problems.append(f"{src}: ballot from unknown member {b.get('member') or b.get('name')!r}, skipped")
            continue
        when = parse_time(b.get("submittedAt"))
        if deadline and when and when > deadline:
            late.append(f"{members[mid]['name']} ({src}, sealed {when:%b %d %H:%M})")
            continue
        key = when or datetime.min.replace(tzinfo=timezone.utc)
        if b.get("addon"):
            if mid not in addons or key >= addons[mid][0]:
                addons[mid] = (key, b, src)
            continue
        counts[mid] = counts.get(mid, 0) + 1
        if mid not in latest or key >= latest[mid][0]:
            latest[mid] = (key, b, src)

    for mid, (key, b, src) in addons.items():
        if mid not in latest:
            problems.append(f"{members[mid]['name']}: sent the add-on ({src}) but there's no full ballot to add it to yet, so it isn't counted")
            continue
        when, full, full_src = latest[mid]
        latest[mid] = (when, merge_addon(full, when, b, key), full_src)

    # Wipe ballot-derived fields, then rebuild them from the latest ballot per person.
    for f in data["films"]:
        f["votes"], f["quotes"], f["killGuesses"] = {}, {}, {}
    award_names = {a["category"] for a in data.get("awards", [])}
    person_awards = {a["category"] for a in data.get("awards", []) if a.get("type") == "person"}
    for a in data.get("awards", []):
        a["ballots"] = {}

    lines = []
    for mid in members:
        if mid not in latest:
            continue
        when, b, src = latest[mid]
        scored = skipped = awards = 0
        for slug, e in (b.get("films") or {}).items():
            film = films.get(slug)
            if film is None:
                problems.append(f"{members[mid]['name']}: film {slug!r} isn't in the data file, ignored")
                continue
            if not isinstance(e, dict) or e.get("seen") is False:
                skipped += 1
                continue
            score = e.get("score")
            if isinstance(score, (int, float)) and float(score) in VALID_SCORES:
                film["votes"][mid] = float(score)
                scored += 1
            elif score is not None:
                problems.append(f"{members[mid]['name']}: score {score!r} for {film['title']} isn't 0.5–5 in halves, ignored")
            quote = str(e.get("quote") or "").strip()[:140]
            if quote and mid in film["votes"]:
                film["quotes"][mid] = quote
            kg = e.get("killGuess")
            if isinstance(kg, int) and 0 <= kg <= 999:
                film["killGuesses"][mid] = kg
        for cat, slug in (b.get("awards") or {}).items():
            if cat in person_awards:
                if slug in members:
                    next(a for a in data["awards"] if a["category"] == cat)["ballots"][mid] = slug
                    awards += 1
                else:
                    problems.append(f"{members[mid]['name']}: pick {slug!r} for {cat} isn't one of the group, ignored")
            elif cat not in award_names:
                problems.append(f"{members[mid]['name']}: award {cat!r} isn't in the data file, ignored")
            elif slug not in films:
                problems.append(f"{members[mid]['name']}: award pick {slug!r} for {cat} isn't a known film, ignored")
            else:
                next(a for a in data["awards"] if a["category"] == cat)["ballots"][mid] = films[slug]["title"]
                awards += 1
        unscored = len(films) - scored - skipped
        stamp = when.strftime("%b %d %H:%M") if when.year > 1 else "no timestamp"
        extra = f", latest of {counts[mid]}" if counts[mid] > 1 else ""
        lines.append(f"  {members[mid]['name']:<10} sealed {stamp}{extra}: {scored} scored, {skipped} skipped"
                     + (f", {unscored} left blank" if unscored else "") + f", {awards}/{len(award_names)} awards"
                     + (f", add-on merged (sealed {addons[mid][0]:%b %d %H:%M})" if mid in addons else ""))

    data.pop("summaries", None)
    summaries = load_summaries(args.summaries, films, members, problems)
    if summaries:
        data["summaries"] = summaries

    missing = [m["name"] for mid, m in members.items() if mid not in latest]
    no_votes = [f["title"] for f in data["films"] if not f["votes"]]
    one_vote = [f["title"] for f in data["films"] if len(f["votes"]) == 1]

    print(f"BALLOTS ({len(latest)} of {len(members)} people)")
    print("\n".join(lines) or "  none")
    if missing:
        print(f"\nNO BALLOT YET: {', '.join(missing)}")
    if late:
        print("\nIGNORED, SEALED AFTER THE DEADLINE:\n  " + "\n  ".join(late))
    if no_votes:
        print(f"\nFILMS NOBODY SCORED (the show keeps the night's score for these): {', '.join(no_votes)}")
    if one_vote:
        print(f"\nFILMS WITH ONLY ONE SCORE: {', '.join(one_vote)}")
    if problems:
        print("\nPROBLEMS:\n  " + "\n  ".join(problems))

    totals = (sum(len(f["votes"]) for f in data["films"]), sum(len(f["quotes"]) for f in data["films"]),
              sum(len(f["killGuesses"]) for f in data["films"]))
    if args.dry_run:
        print(f"\nDry run: would write {totals[0]} scores, {totals[1]} quotes, {totals[2]} kill guesses. Nothing written.")
        return
    out = args.out or args.data
    write_data(out, data)
    print(f"\nWrote {out}: {totals[0]} scores, {totals[1]} quotes, {totals[2]} kill guesses.")


if __name__ == "__main__":
    main()
