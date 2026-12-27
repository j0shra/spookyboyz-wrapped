"""Build the show's data from the group's Letterboxd export.

    python3 scripts/build_data.py data/letterboxd/          # the unzipped export folder (or its diary.csv)

What it does, per film watched in the configured year:
  1. Reads diary.csv: title, year, watch date, the group's rating (the official score), tags (who picked it).
  2. Finds the film on TMDB: runtime, director, cast, keywords (for the subgenre), poster, backdrop, trailer.
  3. Gets IMDb / Rotten Tomatoes / Metacritic from OMDb, and a title logo from fanart.tv.
  4. Downloads the artwork into assets/ so the site never depends on TMDB during the show.
  5. Merges data/outside.csv (kills, jump scares, dog, who picked it, subgenre fixes). Creates it if missing.
  6. Writes js/data.js (for the show) and js/survey-films.js (for the survey; no votes).

Votes already imported with import_ballots.py are kept, so you can rebuild at any time.
API keys come from .env or the environment: TMDB_API_KEY (required), OMDB_API_KEY, FANART_API_KEY (optional).
Every API answer is cached in .cache/, so re-runs are fast and free. --refresh ignores the cache.
"""
import argparse
import csv
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "http"
UA = "spookyboyz-wrapped/1.0 (personal year-in-review site)"
TMDB_API = "https://api.themoviedb.org/3"
TMDB_IMG = "https://image.tmdb.org/t/p/"
PREFIX = "window.WRAPPED = "
REFRESH = False

# First match wins. Terms are compared against TMDB keyword names.
SUBGENRES = [
    ("Found Footage", ["found footage", "mockumentary", "faux documentary"]),
    ("Vampire", ["vampire"]),
    ("Slasher", ["slasher", "serial killer", "masked killer", "killer"]),
    ("Possession", ["possession", "demonic possession", "exorcism", "demon"]),
    ("Folk Horror", ["folk horror", "witch", "witchcraft", "paganism", "pagan"]),
    ("Body Horror", ["body horror", "mutation", "transformation", "body modification"]),
    ("Creature", ["monster", "creature", "creature feature", "alien", "zombie", "werewolf", "shark", "giant animal", "cave"]),
    ("Supernatural", ["ghost", "haunted house", "haunting", "curse", "supernatural", "paranormal"]),
    ("Psychological", ["psychological horror", "psychological thriller", "gaslighting"]),
]
OUTSIDE_COLUMNS = ["slug", "title", "year", "picked_by", "subgenre", "kills", "kill_source", "jumps", "major_jumps", "dog", "notes"]


# ---------- plumbing ----------
def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def http_json(url, headers=None):
    """GET JSON with a disk cache keyed by the request. 404 → None. Retries on 429/5xx."""
    key = hashlib.sha1((url + json.dumps(headers or {}, sort_keys=True)).encode()).hexdigest()
    path = CACHE / f"{key}.json"
    if path.exists() and not REFRESH:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json", **(headers or {})})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = json.loads(r.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                data = None
                break
            if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                time.sleep(1.5 * 2 ** attempt)
                continue
            raise RuntimeError(f"HTTP {e.code} from {urllib.parse.urlsplit(url).netloc}") from None
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf-8")
    return data


def download(url, dest):
    """Save an image once; returns the site-relative path, or None if it failed."""
    dest = ROOT / dest
    if not dest.exists() or REFRESH:
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                dest.write_bytes(r.read())
        except Exception as e:  # noqa: BLE001 - artwork is nice-to-have
            print(f"  ! couldn't download {url} ({e})")
            return None
    return dest.relative_to(ROOT).as_posix()


def http_text(url, min_gap=1.5):
    """GET a page as text, cached like http_json. Uncached requests are spaced out to be polite."""
    key = hashlib.sha1(("text:" + url).encode()).hexdigest()
    path = CACHE / f"{key}.json"
    if path.exists() and not REFRESH:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    time.sleep(min_gap)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            page = {"url": r.geturl(), "html": r.read().decode("utf-8", "replace")}
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise RuntimeError(f"HTTP {e.code} from {urllib.parse.urlsplit(url).netloc}") from None
        page = None
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(page), encoding="utf-8")
    return page


def letterboxd_links(src):
    """(normalised title, year) -> the film's Letterboxd short link, from the export's watched.csv."""
    src = Path(src).expanduser()
    path = (src if src.is_dir() else src.parent) / "watched.csv"
    if not path.exists():
        return {}
    with path.open(newline="", encoding="utf-8-sig") as fh:
        return {(norm(r.get("Name")), to_int(r.get("Year"))): (r.get("Letterboxd URI") or "").strip()
                for r in csv.DictReader(fh) if r.get("Letterboxd URI")}


def wikipedia_url(d, title, year):
    """The film's English Wikipedia page: via its Wikidata item when TMDB has one, else Wikipedia's own search."""
    qid = (d.get("external_ids") or {}).get("wikidata_id") if d else None
    if qid:
        try:
            ent = (http_json(f"https://www.wikidata.org/wiki/Special:EntityData/{qid}.json") or {}).get("entities", {})
            page = next(iter(ent.values()), {}).get("sitelinks", {}).get("enwiki", {}).get("title")
            if page:
                return "https://en.wikipedia.org/wiki/" + urllib.parse.quote(page.replace(" ", "_"))
        except RuntimeError:
            pass
    try:
        q = urllib.parse.urlencode({"action": "query", "list": "search", "srsearch": f"{title} {year} film",
                                    "srlimit": 1, "format": "json"})
        hits = ((http_json(f"https://en.wikipedia.org/w/api.php?{q}") or {}).get("query") or {}).get("search") or []
    except RuntimeError:
        hits = []
    # Only trust a search hit whose title starts with the film's title, so we never link the wrong page.
    if hits and norm(hits[0]["title"]).startswith(norm(title)[:12]):
        return "https://en.wikipedia.org/wiki/" + urllib.parse.quote(hits[0]["title"].replace(" ", "_"))
    return None


def letterboxd_rating(link):
    """The Letterboxd community average (out of 5), number of ratings, and the film page URL."""
    page = http_text(link) if link else None
    if not page:
        return {}
    html = page["html"]
    # Only keep the HTML we need cached; film pages are large.
    avg = re.search(r'"ratingValue"\s*:\s*([0-9.]+)', html)
    count = re.search(r'"ratingCount"\s*:\s*([0-9]+)', html)
    out = {"lbUrl": page["url"]}
    if avg:
        out["lbAvg"] = round(float(avg.group(1)), 2)
    if count:
        out["lbCount"] = int(count.group(1))
    return out


def slugify(title, year):
    return re.sub(r"[^a-z0-9]+", "-", title.lower().replace("&", "and")).strip("-") + f"-{year}"


def norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def to_int(v):
    try:
        return int(str(v).strip())
    except (TypeError, ValueError):
        return None


def to_bool(v):
    v = str(v or "").strip().lower()
    return True if v in ("y", "yes", "true", "1", "dies") else False if v in ("n", "no", "false", "0", "lives") else None


# ---------- sources ----------
class TMDB:
    def __init__(self, key):
        self.key = key
        self.bearer = key.startswith("eyJ")  # the long "API Read Access Token"

    def get(self, path, **params):
        if not self.bearer:
            params["api_key"] = self.key
        headers = {"Authorization": f"Bearer {self.key}"} if self.bearer else None
        return http_json(f"{TMDB_API}{path}?{urllib.parse.urlencode(params)}", headers)

    def match(self, title, year, override=None):
        """Return (tmdb_id, sure?) for a Letterboxd title + year."""
        if override:
            return int(override), True
        results = (self.get("/search/movie", query=title, year=year, include_adult="false") or {}).get("results") or []
        if not results:
            results = (self.get("/search/movie", query=title, include_adult="false") or {}).get("results") or []
        if not results:
            return None, False

        def rank(m):
            same_title = norm(title) in (norm(m.get("title")), norm(m.get("original_title")))
            y = to_int((m.get("release_date") or "")[:4])
            near = y is not None and abs(y - year) <= 1  # festival vs release years often differ by one
            # A real release (some votes) beats a same-named short film, even if the short's year matches exactly.
            return (same_title, near, (m.get("vote_count") or 0) >= 25, y == year, m.get("popularity") or 0)

        best = max(results, key=rank)
        r = rank(best)
        return best["id"], bool(r[0] and r[3])

    def details(self, tmdb_id):
        return self.get(f"/movie/{tmdb_id}", append_to_response="credits,videos,keywords,images,external_ids",
                        include_image_language="en,null")


OMDB_REJECTED = []


def omdb_scores(key, imdb_id):
    if not key or not imdb_id or OMDB_REJECTED:
        return {}
    try:
        d = http_json(f"https://www.omdbapi.com/?{urllib.parse.urlencode({'i': imdb_id, 'apikey': key})}") or {}
    except RuntimeError as e:
        # A new OMDb key does nothing until the activation link in its email is clicked (until then: HTTP 401).
        OMDB_REJECTED.append(str(e))
        return {}
    if d.get("Response") == "False":
        return {}
    out = {}
    try:
        out["imdb"] = float(d.get("imdbRating"))
    except (TypeError, ValueError):
        pass
    for r in d.get("Ratings") or []:
        if r.get("Source") == "Rotten Tomatoes":
            out["rt"] = to_int(str(r.get("Value", "")).rstrip("%"))
    out["metacritic"] = to_int(d.get("Metascore"))
    return {k: v for k, v in out.items() if v is not None}


def fanart_logo(key, tmdb_id):
    if not key:
        return None
    d = http_json(f"https://webservice.fanart.tv/v3/movies/{tmdb_id}?{urllib.parse.urlencode({'api_key': key})}") or {}
    logos = (d.get("hdmovielogo") or []) + (d.get("movielogo") or [])
    logos = [l for l in logos if l.get("url")]
    if not logos:
        return None
    best = max(logos, key=lambda l: (l.get("lang") == "en", l in (d.get("hdmovielogo") or []), to_int(l.get("likes")) or 0))
    return best["url"]


# Trailers YouTube won't play inside another site (age-restricted or embedding switched off: player error 150),
# swapped for another official upload of the same film that does play.
TRAILER_OVERRIDES = {
    "hellbender-2021": {"site": "YouTube", "key": "zNs_I635KM8", "name": "Official Trailer"},
    "they-will-kill-you-2026": {"site": "YouTube", "key": "s0PGrtw0X1Q", "name": "Tickets On Sale"},
    "faces-of-death-2026": {"site": "YouTube", "key": "D6ScdXrsTMo", "name": "Trailer"},
    "evil-dead-burn-2026": {"site": "YouTube", "key": "TnHby2cxJzs", "name": "Official Trailer"},
    "evil-dead-ii-1987": {"site": "YouTube", "key": "7qBGnzz7mPI", "name": "Trailer #1"},
}


def pick_trailer(videos):
    yt = [v for v in videos if v.get("site") == "YouTube" and v.get("key") and v.get("type") in ("Trailer", "Teaser")]
    if not yt:
        return None
    # Trailer over teaser, official over fan uploads, English first, then the oldest (the original release trailer).
    yt.sort(key=lambda v: (v.get("type") != "Trailer", not v.get("official"), v.get("iso_639_1") not in ("en", None),
                           v.get("published_at") or ""))
    v = yt[0]
    return {"site": "YouTube", "key": v["key"], "name": v.get("name") or "Trailer"}


def subgenre_for(details):
    kws = [k.get("name", "").lower() for k in ((details.get("keywords") or {}).get("keywords") or [])]
    for name, terms in SUBGENRES:
        if any(t == k or t in k.split() or (" " in t and t in k) for t in terms for k in kws):
            return name
    genres = {g.get("name") for g in details.get("genres") or []}
    # The group's non-horror detours (Bond, John Wick, Jackass) get called out instead of mislabelled.
    if "Horror" not in genres and genres & {"Action", "Adventure", "Documentary"}:
        return "Not Even Horror"
    if "Comedy" in genres:
        return "Horror Comedy"
    if "Science Fiction" in genres:
        return "Sci-Fi Horror"
    if "Thriller" in genres or "Mystery" in genres:
        return "Psychological"
    return "Horror"


def read_letterboxd(src, start, end):
    """Rated films watched from start up to (not including) end, both YYYY-MM-DD."""
    src = Path(src).expanduser()
    path = src / "diary.csv" if src.is_dir() else src
    if not path.exists():
        sys.exit(f"Can't find {path}. Point this at the unzipped Letterboxd export folder, or its diary.csv.")
    films, notes = {}, []
    with path.open(newline="", encoding="utf-8-sig") as fh:
        for row in csv.DictReader(fh):
            watched = (row.get("Watched Date") or row.get("Date") or "").strip()
            if not start <= watched < end:
                continue
            title, y = (row.get("Name") or "").strip(), to_int(row.get("Year"))
            if not title or not y:
                continue
            try:
                rating = float(row.get("Rating") or "")
            except ValueError:
                notes.append(f"{title} ({y}) has no rating in Letterboxd, so it was left out")
                continue
            slug = slugify(title, y)
            if slug in films:
                notes.append(f"{title} ({y}) was logged twice; using the first watch ({films[slug]['date']})")
                continue
            tags = [t.strip().lower() for t in (row.get("Tags") or "").split(",") if t.strip()]
            films[slug] = {"slug": slug, "title": title, "year": y, "date": watched, "official": rating,
                           "letterboxd": (row.get("Letterboxd URI") or "").strip() or None, "tags": tags}
    return sorted(films.values(), key=lambda f: f["date"]), notes


def franchise_of(details, slug, cfg):
    """A franchise name to link films across years: TMDB's collection, tidied, unless the config says otherwise."""
    fixed = (cfg.get("franchiseOverrides") or {}).get(slug)
    if fixed is not None:
        return fixed or None
    name = ((details or {}).get("belongs_to_collection") or {}).get("name")
    if not name:
        return None
    name = re.sub(r"\s*-?\s*\bcollection\b\s*$", "", name, flags=re.I)
    return re.sub(r"\s*\((reboot|remake)\)\s*", " ", name, flags=re.I).strip() or None


PEOPLE_CAST = 20  # how deep into each cast list to look for familiar faces


def people_of(d):
    """Everyone worth connecting on: the top of the cast list plus the directors, as (id, name, role, profile_path)."""
    credits = d.get("credits") or {}
    cast = sorted(credits.get("cast") or [], key=lambda c: c.get("order", 99))[:PEOPLE_CAST]
    out = [(c["id"], c["name"], c.get("character") or "", c.get("profile_path")) for c in cast if c.get("id")]
    out += [(c["id"], c["name"], "Director", c.get("profile_path")) for c in credits.get("crew") or []
            if c.get("job") == "Director" and c.get("id")]
    return out


def recap(d):
    """A short plot recap: TMDB's overview, trimmed to two sentences so it fits a hover card."""
    text = (d.get("overview") or "").strip()
    parts = re.split(r"(?<=[.!?])\s+", text)
    short = " ".join(parts[:2])
    return short if len(short) <= 320 else short[:317].rsplit(" ", 1)[0] + "…"


def connectors(films_people, no_images):
    """People who turn up in two or more of the films, across both years, with where they turned up."""
    seen = {}
    for slug, year, people in films_people:
        for pid, name, role, profile in people:
            e = seen.setdefault(pid, {"id": pid, "name": name, "profile_path": profile, "films": []})
            if not any(x["slug"] == slug for x in e["films"]):
                e["films"].append({"slug": slug, "seen": year, "role": role})
            e["profile_path"] = e["profile_path"] or profile
    out = []
    for e in seen.values():
        if len(e["films"]) < 2:
            continue
        if e["profile_path"] and not no_images:
            e["profile"] = download(f"{TMDB_IMG}w185{e['profile_path']}", f"assets/cast/{e['id']}.jpg")
        e.pop("profile_path")
        out.append(e)
    return sorted(out, key=lambda e: (-len(e["films"]), e["name"]))


def build_previous(tmdb, cfg, src, year, until, no_images, notes, people=None):
    """Last year's films (up to the day this season starts), kept light: enough for the "Previously on" reel (scores, runtime, subgenre, franchise, poster)."""
    films, _ = read_letterboxd(src, f"{year}-01-01", until)
    overrides = cfg.get("tmdbOverrides") or {}
    out = []
    for f in films:
        tmdb_id, sure = tmdb.match(f["title"], f["year"], overrides.get(f["slug"]))
        d = (tmdb.details(tmdb_id) if tmdb_id else None) or {}
        if tmdb_id and not sure:
            notes.append(f"{year}: {f['title']} ({f['year']}) matched {d.get('title')} "
                         f"({(d.get('release_date') or '')[:4]}); fix with tmdbOverrides if wrong")
        film = {"slug": f["slug"], "title": f["title"], "year": f["year"], "date": f["date"], "official": f["official"],
                "runtime": d.get("runtime") or 90, "subgenre": subgenre_for(d) if d else "Horror",
                "franchise": franchise_of(d, f["slug"], cfg), "releaseDate": d.get("release_date") or None, "tmdbId": tmdb_id,
                "director": " & ".join(c["name"] for c in (d.get("credits") or {}).get("crew") or [] if c.get("job") == "Director") or None,
                "recap": recap(d) or None}
        if people is not None and d:
            people.append((f["slug"], year, people_of(d)))
        if d.get("poster_path") and not no_images:
            film["poster"] = download(f"{TMDB_IMG}w342{d['poster_path']}", f"assets/posters/{f['slug']}.jpg")
        out.append({k: v for k, v in film.items() if v is not None})
    return out


def read_outside(path):
    if not path.exists():
        return {}
    with path.open(newline="", encoding="utf-8-sig") as fh:
        return {r["slug"].strip(): r for r in csv.DictReader(fh) if (r.get("slug") or "").strip()}


def write_outside(path, films, existing):
    """Keep every filled-in value; add a row for any new film."""
    rows = [existing.get(f["slug"]) or {"slug": f["slug"], "title": f["title"], "year": f["year"]} for f in films]
    rows += [r for s, r in existing.items() if s not in {f["slug"] for f in films}]  # never drop someone's typing
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=OUTSIDE_COLUMNS, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def read_existing(path):
    if not path.exists():
        return None
    text = path.read_text(encoding="utf-8-sig")
    try:
        return json.loads(text[text.index(PREFIX) + len(PREFIX):].rstrip().rstrip(";"))
    except ValueError:
        return None


# ---------- main ----------
def main():
    sys.stdout.reconfigure(errors="replace")  # a title the terminal can't show shouldn't stop the run
    global REFRESH
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("letterboxd", help="unzipped Letterboxd export folder, or its diary.csv")
    ap.add_argument("--config", type=Path, default=ROOT / "wrapped.config.json")
    ap.add_argument("--outside", type=Path, default=ROOT / "data" / "outside.csv", help="hand-filled sheet")
    ap.add_argument("--out", type=Path, default=ROOT / "js" / "data.js")
    ap.add_argument("--no-images", action="store_true", help="skip downloading artwork")
    ap.add_argument("--refresh", action="store_true", help="ignore cached API answers and re-download artwork")
    ap.add_argument("--no-letterboxd", action="store_true", help="skip reading Letterboxd community averages")
    args = ap.parse_args()
    REFRESH = args.refresh

    load_env()
    cfg = json.loads(args.config.read_text(encoding="utf-8-sig"))
    tmdb_key = os.environ.get("TMDB_API_KEY", "").strip()
    if not tmdb_key:
        sys.exit("TMDB_API_KEY isn't set. Copy .env.example to .env and add your free TMDB key.")
    omdb_key = os.environ.get("OMDB_API_KEY", "").strip()
    fanart_key = os.environ.get("FANART_API_KEY", "").strip()
    tmdb = TMDB(tmdb_key)
    members = {m["id"]: m for m in cfg["members"]}
    by_name = {norm(m["name"]): m["id"] for m in cfg["members"]}
    prefix = cfg.get("pickTagPrefix", "picked-by-").lower()
    overrides = cfg.get("tmdbOverrides") or {}
    extras = cfg.get("filmExtras") or {}  # hand-entered fields for films TMDB doesn't have

    # Our year can start before January 1 (seasonStart): last year's show ended in early December.
    season = cfg.get("seasonStart") or f"{cfg['year']}-01-01"
    films, notes = read_letterboxd(args.letterboxd, season, f"{cfg['year'] + 1}-01-01")
    if not films:
        sys.exit(f"No rated films watched in {cfg['year']} found in the export.")
    outside = read_outside(args.outside)
    existing = read_existing(args.out)
    keep_votes = existing is not None and not existing.get("sample")
    old = {f.get("slug"): f for f in (existing or {}).get("films", [])} if keep_votes else {}

    lb_links = {} if args.no_letterboxd else letterboxd_links(args.letterboxd)
    film_people = []  # (slug, year seen, people) for the six degrees slide
    print(f"{len(films)} films watched in {cfg['year']}. Looking them up…")
    check, no_rt, out_films = [], [], []
    for i, f in enumerate(films, start=1):
        tmdb_id, sure = tmdb.match(f["title"], f["year"], overrides.get(f["slug"]))
        if not tmdb_id and f["slug"] in extras:
            d = {}
        elif not tmdb_id:
            notes.append(f"{f['title']} ({f['year']}): not found on TMDB. Add its id under tmdbOverrides in the config.")
            d = {}
        else:
            d = tmdb.details(tmdb_id) or {}
            if not sure:
                check.append(f"{f['title']} ({f['year']}) → {d.get('title')} ({(d.get('release_date') or '')[:4]}) "
                             f"https://www.themoviedb.org/movie/{tmdb_id}")
        print(f"  [{i:>2}/{len(films)}] {f['title']} ({f['year']})"
              + ("  ← not on TMDB" if not tmdb_id else "" if sure else "  ← check this match"))

        crew = (d.get("credits") or {}).get("crew") or []
        cast_raw = sorted((d.get("credits") or {}).get("cast") or [], key=lambda c: c.get("order", 99))[:6]
        imdb_id = d.get("imdb_id") or (d.get("external_ids") or {}).get("imdb_id")
        scores = omdb_scores(omdb_key, imdb_id)
        if "rt" not in scores:
            no_rt.append(f["title"])
        row = outside.get(f["slug"], {})

        picked = norm(row.get("picked_by"))
        picked = picked if picked in members else by_name.get(picked)
        if not picked:
            for t in f["tags"]:
                name = norm(t[len(prefix):]) if t.startswith(prefix) else None
                picked = name if name in members else by_name.get(name or "")
                if picked:
                    break

        art = {}
        if d and not args.no_images:
            if d.get("poster_path"):
                art["poster"] = download(f"{TMDB_IMG}w500{d['poster_path']}", f"assets/posters/{f['slug']}.jpg")
            if d.get("backdrop_path"):
                art["backdrop"] = download(f"{TMDB_IMG}w1280{d['backdrop_path']}", f"assets/backdrops/{f['slug']}.jpg")
            logo_url = fanart_logo(fanart_key, tmdb_id)
            if not logo_url:
                logos = sorted((d.get("images") or {}).get("logos") or [], key=lambda l: l.get("iso_639_1") != "en")
                logo_url = f"{TMDB_IMG}w500{logos[0]['file_path']}" if logos else None
            if logo_url:
                ext = Path(urllib.parse.urlsplit(logo_url).path).suffix or ".png"
                art["logo"] = download(logo_url, f"assets/logos/{f['slug']}{ext}")
        cast = []
        for c in cast_raw:
            person = {"name": c.get("name"), "character": c.get("character") or ""}
            if c.get("profile_path") and not args.no_images:
                person["profile"] = download(f"{TMDB_IMG}w185{c['profile_path']}", f"assets/cast/{c.get('id')}.jpg")
            cast.append(person)

        lb = letterboxd_rating(lb_links.get((norm(f["title"]), f["year"])))
        kills = to_int(row.get("kills"))
        film = {
            "id": f"f{i:02d}", "slug": f["slug"], "title": f["title"], "year": f["year"],
            "director": " & ".join(c["name"] for c in crew if c.get("job") == "Director") or "Unknown",
            "runtime": d.get("runtime") or 90,
            "subgenre": (row.get("subgenre") or "").strip() or (subgenre_for(d) if d else "Horror"),
            "date": f["date"], "pickedBy": picked, "official": f["official"],
            "rt": scores.get("rt"), "imdb": scores.get("imdb"), "metacritic": scores.get("metacritic"),
            "tmdbId": tmdb_id, "imdbId": imdb_id, "letterboxd": lb.get("lbUrl") or f["letterboxd"],
            "lbAvg": lb.get("lbAvg"), "lbCount": lb.get("lbCount"),
            "trailer": TRAILER_OVERRIDES.get(f["slug"]) or pick_trailer((d.get("videos") or {}).get("results") or []),
            "cast": cast, "budget": d.get("budget") or None, "revenue": d.get("revenue") or None,
            "recap": recap(d) or None, "tagline": (d.get("tagline") or "").strip() or None,
            "wikipedia": wikipedia_url(d, f["title"], f["year"]),
            "franchise": franchise_of(d, f["slug"], cfg),
            **{k: v for k, v in art.items() if v},
            # Ballot data is filled in by import_ballots.py; kept across rebuilds.
            "votes": old.get(f["slug"], {}).get("votes", {}),
            "quotes": old.get(f["slug"], {}).get("quotes", {}),
            "killGuesses": old.get(f["slug"], {}).get("killGuesses", {}),
        }
        if kills is not None:
            film.update(kills=kills, killSource=(row.get("kill_source") or "").strip() or "hand count")
        for col, key in (("jumps", "jumps"), ("major_jumps", "majorJumps")):
            if to_int(row.get(col)) is not None:
                film[key] = to_int(row.get(col))
        if to_bool(row.get("dog")) is not None:
            film["dog"] = to_bool(row.get("dog"))
        film.update({k: v for k, v in extras.get(f["slug"], {}).items() if not k.startswith("_")})
        if not film.get("recap") and film.get("wikipedia"):  # e.g. films TMDB doesn't list: borrow Wikipedia's summary
            try:
                summ = http_json("https://en.wikipedia.org/api/rest_v1/page/summary/" + film["wikipedia"].rsplit("/", 1)[1]) or {}
                film["recap"] = recap({"overview": summ.get("extract") or ""}) or None
            except RuntimeError:
                pass
        out_films.append({k: v for k, v in film.items() if v is not None or k in ("pickedBy",)})
        if d:
            film_people.append((f["slug"], cfg["year"], people_of(d)))

    old_awards = {a["category"]: a.get("ballots", {}) for a in (existing or {}).get("awards", [])} if keep_votes else {}
    prev_year = cfg.get("previousYear", cfg["year"] - 1)
    previous = build_previous(tmdb, cfg, args.letterboxd, prev_year, season, args.no_images, notes, film_people) if prev_year else []
    if previous:
        print(f"Plus {len(previous)} films from {prev_year} for the \"Previously on\" reel.")
    data = {
        "group": cfg["group"], "year": cfg["year"], "seasonStart": season, "sample": False, "members": cfg["members"],
        "films": out_films,
        "awards": [{**a, "ballots": old_awards.get(a["category"], {})} for a in cfg.get("awards", [])],
        "previous": {"year": prev_year, "films": previous} if previous else None,
        "connectors": connectors(film_people, args.no_images),
        "builtAt": time.strftime("%Y-%m-%d"),
    }
    if keep_votes and existing.get("summaries"):
        data["summaries"] = existing["summaries"]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("// Built by scripts/build_data.py from the Letterboxd export, TMDB, OMDb and fanart.tv.\n"
                        + PREFIX + json.dumps(data, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")
    survey = {
        "group": cfg["group"], "year": cfg["year"], "sample": False, "members": cfg["members"],
        # killCount false = no kill count yet, so the ballot skips the kill guess for it (the count itself stays secret).
        # recap / trailer / wikipedia feed the ballot's "Jog my memory" panel.
        "films": [{**{k: f.get(k) for k in ("slug", "title", "year", "date", "official", "poster", "recap", "wikipedia", "director", "runtime")},
                   "trailer": (f.get("trailer") or {}).get("key") if (f.get("trailer") or {}).get("site") == "YouTube" else None,
                   "killCount": "kills" in f,
                   # Films added after people had already sealed: extra.html asks about only these.
                   **({"addon": True} if f["slug"] in (cfg.get("addonFilms") or []) else {})}
                  for f in out_films],
        "awards": cfg.get("awards", []),
    }
    (args.out.parent / "survey-films.js").write_text(
        "// Built by scripts/build_data.py. Films for the survey; contains NO votes.\n"
        "window.SURVEY = " + json.dumps(survey, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")
    write_outside(args.outside, out_films, outside)

    # ---------- report ----------
    print(f"\nWrote {args.out.relative_to(ROOT) if args.out.is_relative_to(ROOT) else args.out} and js/survey-films.js "
          f"({len(out_films)} films{', votes kept' if keep_votes and any(f['votes'] for f in out_films) else ''}).")
    if check:
        print("\nCHECK THESE MATCHES (fix wrong ones with tmdbOverrides in wrapped.config.json):\n  " + "\n  ".join(check))
    no_pick = [f["title"] for f in out_films if not f.get("pickedBy")]
    if no_pick:
        print(f"\nNO PICKER ({len(no_pick)}): tag them '{prefix}<name>' in Letterboxd or fill picked_by in "
              f"{args.outside.name}:\n  " + ", ".join(no_pick))
    if not omdb_key:
        print("\nNo OMDB_API_KEY: IMDb, Rotten Tomatoes and Metacritic scores were skipped.")
    elif OMDB_REJECTED:
        print(f"\nOMDb REJECTED THE KEY ({OMDB_REJECTED[0]}): no critic scores this time. A new key only works after "
              "you click the activation link OMDb emailed you. Then run this again.")
    elif no_rt:
        print(f"\nNO ROTTEN TOMATOES SCORE ({len(no_rt)}): " + ", ".join(no_rt))
    if not fanart_key:
        print("\nNo FANART_API_KEY: title logos come from TMDB only (fewer of them).")
    no_lb = [f["title"] for f in out_films if "lbAvg" not in f]
    if no_lb and not args.no_letterboxd:
        print(f"\nNO LETTERBOXD AVERAGE ({len(no_lb)}): " + ", ".join(no_lb))
    no_trailer = [f["title"] for f in out_films if not f.get("trailer")]
    if no_trailer:
        print(f"\nNO TRAILER FOUND: " + ", ".join(no_trailer))
    blank = sum(1 for f in out_films if "kills" not in f)
    print(f"\nOutside data: {len(out_films) - blank} of {len(out_films)} films have kill counts. "
          f"Fill in {args.outside.relative_to(ROOT) if args.outside.is_relative_to(ROOT) else args.outside} and run this again.")
    if notes:
        print("\nNOTES:\n  " + "\n  ".join(notes))


if __name__ == "__main__":
    main()
