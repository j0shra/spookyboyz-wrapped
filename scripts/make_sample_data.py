"""Generate FAKE sample data for the Spookyboyz Wrapped prototype.

Everything here is invented: members, votes, quotes, and the RT/IMDb numbers.
The real pipeline will replace this with the Letterboxd export + survey CSV +
TMDB/OMDb lookups, writing the same shape to js/data.js.

Run:  python3 scripts/make_sample_data.py
"""
import json
import random
import re
from datetime import date, timedelta
from pathlib import Path
from statistics import mean

random.seed(13)

MEMBERS = [
    # bias = how generous vs. the film's "true" quality, noise = how erratic, attend = show-up rate
    {"id": "dex", "name": "Dex", "color": "#ff4d5a", "bias": 0.45, "noise": 0.35, "attend": 0.97},
    {"id": "mort", "name": "Mort", "color": "#7cff6b", "bias": -0.55, "noise": 0.35, "attend": 0.95},
    {"id": "ezra", "name": "Ezra", "color": "#ffd23f", "bias": 0.0, "noise": 0.95, "attend": 0.93},
    {"id": "gus", "name": "Gus", "color": "#5bc0ff", "bias": 0.05, "noise": 0.25, "attend": 0.97},
    {"id": "wren", "name": "Wren", "color": "#c77dff", "bias": -0.1, "noise": 0.5, "attend": 0.70},
]

# title, year, director, runtime, subgenre, rt%, imdb, "true" quality, hindsight drift
FILMS = [
    ("Sinners", 2025, "Ryan Coogler", 137, "Vampire", 97, 7.7, 4.4, 0.2),
    ("Weapons", 2025, "Zach Cregger", 128, "Supernatural", 94, 7.6, 4.3, 0.1),
    ("28 Years Later", 2025, "Danny Boyle", 115, "Creature", 89, 6.8, 3.6, -0.3),
    ("The Monkey", 2025, "Osgood Perkins", 98, "Horror Comedy", 78, 6.0, 3.1, -0.2),
    ("Bring Her Back", 2025, "Danny & Michael Philippou", 104, "Supernatural", 91, 7.0, 4.0, 0.3),
    ("Final Destination Bloodlines", 2025, "Zach Lipovsky & Adam B. Stein", 110, "Slasher", 92, 6.7, 3.9, 0.2),
    ("Together", 2025, "Michael Shanks", 102, "Body Horror", 90, 6.9, 3.7, 0.3),
    ("The Ugly Stepsister", 2025, "Emilie Blichfeldt", 109, "Body Horror", 92, 6.6, 3.2, 0.0),
    ("Companion", 2025, "Drew Hancock", 97, "Sci-Fi Horror", 93, 6.9, 3.6, -0.2),
    ("Heretic", 2024, "Scott Beck & Bryan Woods", 111, "Psychological", 91, 7.0, 3.8, -0.4),
    ("Longlegs", 2024, "Osgood Perkins", 101, "Psychological", 86, 6.7, 3.0, 0.3),
    ("The Substance", 2024, "Coralie Fargeat", 141, "Body Horror", 89, 7.3, 3.9, 0.4),
    ("Nosferatu", 2024, "Robert Eggers", 132, "Vampire", 85, 7.2, 3.6, 0.2),
    ("Terrifier 3", 2024, "Damien Leone", 125, "Slasher", 79, 6.2, 3.6, -1.2),
    ("Smile 2", 2024, "Parker Finn", 127, "Supernatural", 86, 6.8, 3.4, 0.5),
    ("Late Night with the Devil", 2023, "Cameron & Colin Cairnes", 93, "Found Footage", 97, 6.9, 3.8, 0.0),
    ("Talk to Me", 2022, "Danny & Michael Philippou", 95, "Possession", 94, 7.1, 4.0, -0.2),
    ("Barbarian", 2022, "Zach Cregger", 102, "Creature", 92, 7.0, 4.1, -0.7),
    ("X", 2022, "Ti West", 105, "Slasher", 95, 6.6, 3.5, 0.1),
    ("M3GAN", 2022, "Gerard Johnstone", 102, "Sci-Fi Horror", 93, 6.4, 3.7, -0.9),
    ("Cocaine Bear", 2023, "Elizabeth Banks", 95, "Horror Comedy", 67, 5.9, 3.2, -1.1),
    ("Night Swim", 2024, "Bryce McGuire", 98, "Supernatural", 22, 4.9, 1.7, -0.6),
    ("Hereditary", 2018, "Ari Aster", 127, "Possession", 90, 7.3, 3.5, 0.9),
    ("The Witch", 2015, "Robert Eggers", 92, "Folk Horror", 91, 6.9, 2.8, 1.0),
    ("It Follows", 2014, "David Robert Mitchell", 100, "Supernatural", 95, 6.8, 3.7, 0.0),
    ("The Descent", 2005, "Neil Marshall", 99, "Creature", 86, 7.2, 4.0, 0.2),
    ("Ringu", 1998, "Hideo Nakata", 96, "Supernatural", 97, 7.1, 3.3, 0.4),
    ("The Blair Witch Project", 1999, "Daniel Myrick & Eduardo Sánchez", 81, "Found Footage", 86, 6.5, 2.7, 0.7),
    ("Event Horizon", 1997, "Paul W.S. Anderson", 96, "Sci-Fi Horror", 36, 6.7, 3.1, 0.7),
    ("Scream", 1996, "Wes Craven", 111, "Slasher", 81, 7.4, 4.2, 0.0),
    ("The Thing", 1982, "John Carpenter", 109, "Creature", 85, 8.2, 4.6, 0.1),
    ("The Evil Dead", 1981, "Sam Raimi", 85, "Possession", 95, 7.4, 3.8, 0.2),
    ("Possession", 1981, "Andrzej Żuławski", 124, "Psychological", 89, 7.3, 2.6, 0.9),
    ("Halloween", 1978, "John Carpenter", 91, "Slasher", 96, 7.7, 4.1, -0.1),
    ("Suspiria", 1977, "Dario Argento", 98, "Supernatural", 92, 7.3, 3.3, 0.3),
    ("The Texas Chain Saw Massacre", 1974, "Tobe Hooper", 83, "Slasher", 89, 7.4, 3.6, 0.2),
]

UP = [
    "It grew on me like a mold.",
    "I was wrong that night. I was hungry.",
    "Haven't stopped thinking about it. Bumping it.",
    "Rewatched it alone. Different movie entirely.",
    "We undersold this and we all know it.",
    "Lived in my head rent-free all year.",
]
DOWN = [
    "The vibes in the room were carrying it.",
    "Fun night, mid movie. Sorry.",
    "I can't remember a single scene. That's a verdict.",
    "Peer pressure got me last time.",
    "Pizza was good. Movie was not.",
    "I was three drinks deep. I see clearly now.",
]
SAME = [
    "Same score. I don't do takebacks.",
    "Nothing has changed. I was right then.",
    "Locked in. Don't ask again.",
]

AWARDS = [
    {"category": "Best Kill", "blurb": "You know the one.",
     "ballots": {"dex": "Final Destination Bloodlines", "mort": "The Thing", "ezra": "Terrifier 3",
                 "gus": "Final Destination Bloodlines", "wren": "Final Destination Bloodlines"}},
    {"category": "Best Villain", "blurb": "Most iconic menace of the year.",
     "ballots": {"dex": "Sinners", "mort": "Heretic", "ezra": "Nosferatu", "gus": "Heretic", "wren": "Weapons"}},
    {"category": "Most Likely to Haunt Your Dreams", "blurb": "Lights stayed on.",
     "ballots": {"dex": "Hereditary", "mort": "Bring Her Back", "ezra": "Hereditary", "gus": "Hereditary", "wren": "Longlegs"}},
    {"category": "Erase From Memory", "blurb": "Two hours we're never getting back.",
     "ballots": {"dex": "Cocaine Bear", "mort": "Night Swim", "ezra": "Night Swim", "gus": "Terrifier 3", "wren": "Night Swim"}},
    {"category": "Force On a Non-Horror Friend", "blurb": "The gateway drug.",
     "ballots": {"dex": "Sinners", "mort": "Scream", "ezra": "Companion", "gus": "Sinners", "wren": "Together"}},
]


# Rough FAKE ranges per subgenre: (kills lo, hi), (jump scares lo, hi)
BODY = {
    "Slasher": ((7, 22), (6, 14)), "Creature": ((6, 16), (8, 18)), "Vampire": ((8, 25), (5, 12)),
    "Supernatural": ((1, 7), (12, 26)), "Possession": ((2, 8), (9, 20)), "Psychological": ((1, 5), (3, 10)),
    "Body Horror": ((1, 6), (2, 8)), "Folk Horror": ((1, 4), (2, 6)), "Found Footage": ((1, 6), (8, 16)),
    "Sci-Fi Horror": ((3, 12), (6, 14)), "Horror Comedy": ((4, 14), (4, 10)),
}
SOURCES = ["Dead Meat Kill Count", "Movie Body Counts", "hand count", "group estimate"]


def slugify(title, year):
    s = re.sub(r"[^a-z0-9]+", "-", title.lower().replace("&", "and")).strip("-")
    return f"{s}-{year}"


def half(x):
    return max(0.5, min(5.0, round(x * 2) / 2))


def main():
    films = FILMS[:]
    random.shuffle(films)

    # Friday movie nights in 2026; skip some weeks so there are gaps (but keep October packed).
    fridays = []
    d = date(2026, 1, 9)
    while d <= date(2026, 12, 11):
        fridays.append(d)
        d += timedelta(days=7)
    skippable = [i for i, f in enumerate(fridays) if f.month != 10]
    skip = set(random.sample(skippable, len(fridays) - len(films)))
    nights = [f for i, f in enumerate(fridays) if i not in skip]

    out_films = []
    for n, (night, film) in enumerate(zip(nights, films)):
        title, year, director, runtime, sub, rt, imdb, q, drift = film
        picker = MEMBERS[n % len(MEMBERS)]["id"]
        attended = [m for m in MEMBERS if m["id"] == picker or random.random() < m["attend"]]
        night_votes = {m["id"]: half(q + m["bias"] + random.gauss(0, m["noise"])) for m in attended}
        official = half(mean(night_votes.values()))
        survey = {mid: half(v + drift + random.gauss(0, 0.35)) for mid, v in night_votes.items()}
        quotes = {}
        talk = 0.45 if abs(drift) >= 0.5 else 0.12
        for mid, v in survey.items():
            if random.random() < talk:
                delta = v - official
                pool = UP if delta >= 0.5 else DOWN if delta <= -0.5 else SAME
                quotes[mid] = random.choice(pool)
        (klo, khi), (jlo, jhi) = BODY[sub]
        kills = random.randint(klo, khi)
        jumps = random.randint(jlo, jhi)
        # Survey game: everyone guesses the kill count before the reveal.
        lean = {"dex": 1.35, "mort": 0.75, "ezra": 1.0, "gus": 1.0, "wren": 0.9}  # who over/under-guesses
        kill_guesses = {mid: max(0, round(kills * lean[mid] * random.uniform(0.7, 1.3) + random.randint(-2, 2)))
                        for mid in survey}
        out_films.append({
            "id": f"f{n + 1:02d}", "slug": slugify(title, year), "title": title, "year": year, "director": director,
            "runtime": runtime, "subgenre": sub, "rt": rt, "imdb": imdb,
            "date": night.isoformat(), "pickedBy": picker,
            "official": official, "votes": survey, "quotes": quotes,
            "kills": kills, "killSource": random.choices(SOURCES, weights=[5, 2, 2, 1])[0],
            "jumps": jumps, "majorJumps": max(0, round(jumps * random.uniform(0.15, 0.45))),
            "dog": random.random() < 0.2,
            "killGuesses": kill_guesses,
        })

    data = {
        "group": "Spookyboyz", "year": 2026, "sample": True,
        "members": [{k: m[k] for k in ("id", "name", "color")} for m in MEMBERS],
        "films": out_films, "awards": AWARDS,
    }
    out = Path(__file__).resolve().parent.parent / "js" / "data.js"
    out.write_text("// GENERATED by scripts/make_sample_data.py. FAKE SAMPLE DATA.\n"
                   "window.WRAPPED = " + json.dumps(data, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"wrote {out} ({len(out_films)} films)")

    # The survey page loads ONLY this file: films and official scores, never anyone's votes,
    # so it can go live before show night without spoiling the recount.
    survey = {
        "group": data["group"], "year": data["year"], "sample": True,
        "members": data["members"],
        "films": [{k: f.get(k) for k in ("slug", "title", "year", "date", "official", "poster")} for f in out_films],
        "awards": [{"category": a["category"], "blurb": a["blurb"]} for a in AWARDS],
    }
    sout = out.parent / "survey-films.js"
    sout.write_text("// GENERATED by scripts/make_sample_data.py. Films for the survey; contains NO votes.\n"
                    "window.SURVEY = " + json.dumps(survey, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"wrote {sout}")


if __name__ == "__main__":
    main()
