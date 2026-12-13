# Spookyboyz Wrapped (prototype)

A static "year in review" for the Spookyboyz horror movie night, built to be shown on the TV and argued over.
No build step: it's plain HTML/CSS/JS, so it can go straight onto GitHub Pages.

- **The show:** https://j0shra.github.io/spookyboyz-wrapped/
- **The ballot:** https://j0shra.github.io/spookyboyz-wrapped/survey.html

GitHub Pages republishes the site a minute or two after every push to `main`.
This repo is public, so don't push real votes before show night.

**Right now everything runs on FAKE sample data** (`js/data.js`, made by `scripts/make_sample_data.py`).

## Run it

```bash
python3 -m http.server 8417
```

Then open http://localhost:8417.

## Controls

| Key | Does |
|---|---|
| → / Space / Enter / clicker | Next reveal (each slide reveals in steps) |
| ← | Back |
| O | **OBJECTION!** |
| C | Courtroom: browse every film, every vote, every quote |
| F | Fullscreen |
| Home / End | First / last slide |

## Film pages

Every film has its own page at `#film/<title>-<year>`, for example `index.html#film/hereditary-2018`.
Open one by clicking a film title on a slide, double-clicking a row in the Courtroom, or using the Courtroom's "Open film page" button.
On a film page, ← → move to the previous/next film in watch order, and Esc goes back to where you were.

Until real data is in, pages show a made-up VHS-sleeve poster and a "NO SIGNAL" trailer slot.
Add `poster`, `backdrop`, `logo`, `trailer`, `cast`, `tmdbId`, `imdbId`, `letterboxd` and `metacritic` to a film and the page uses them.

Click the right side of the screen to go forward and the left third to go back.
Rehearse from the console: `wrapped.go(12, true)` jumps to slide 12 fully revealed.

## Build the real data

1. Get free API keys and put them in `.env` (copy `.env.example`; `.env` is git-ignored):
   - **TMDB** (required). Either the short API key or the long "Read Access Token" works.
   - **OMDb** (optional) for IMDb, Rotten Tomatoes and Metacritic.
   - **fanart.tv** (optional) for better title logos.
2. Put the real names in `wrapped.config.json`: members (id, name, color), the year, and the awards.
3. Export the group's Letterboxd data and unzip it into `data/letterboxd/`. This folder is git-ignored.
4. Run:

```bash
python3 scripts/build_data.py data/letterboxd/
```

It takes each rated film watched that year from `diary.csv` and looks it up on TMDB, OMDb and fanart.tv.
Artwork downloads into `assets/`. The script writes `js/data.js` for the show and `js/survey-films.js` for the survey.
Every API answer is cached in `.cache/`, so re-runs are quick; `--refresh` fetches everything again.

Then read the report it prints:
- **Check these matches:** a film whose title and year didn't match TMDB exactly. Remakes are the usual culprit.
  Fix one by adding `"<slug>": <tmdb id>` under `tmdbOverrides` in the config. The id is the number in the film's TMDB URL.
- **No picker:** tag films `picked-by-<name>` in Letterboxd, or fill the `picked_by` column described next.
- **Outside data:** the first run creates `data/outside.csv` with a row per film. Fill in:
  - `kills`, `kill_source`, `jumps`, `major_jumps`, `dog` (yes/no)
  - `picked_by`
  - `subgenre`, only to override the one guessed from TMDB keywords

  Then run the build again. Your typing is never overwritten.

Rebuilding keeps any votes already imported from ballots.
The show leaves out what it lacks:
- The critics reel needs Rotten Tomatoes scores for at least 3 films.
- The Body Count reel needs kill counts.
- The Recount and The Boyz need at least 2 ballots; until then a "waiting on ballots" card stands in.

TMDB asks for credit. The film pages and the end card carry its line; add TMDB's logo too before going public.

## The survey (`survey.html`)

The ballot lives on the site. Each person types their name, which must match a member, then:
- re-scores every film in half stars, or ticks "Didn't see it"
- optionally writes a one-line "defend your score"
- guesses each film's kill count
- picks the Spookies awards

Answers autosave in that browser. "Seal my ballot" sends them; people can seal again and the latest counts.

The survey page loads only `js/survey-films.js` (titles and official scores), never anyone's votes,
so it can go live before show night without spoiling anything. **Don't publish the real `js/data.js` until show night:**
the repo is public, so anything pushed is visible.

### Connect it to a Google Sheet (one time, about 5 minutes)

1. Make a new Google Sheet.
2. Extensions → Apps Script. Replace everything with `scripts/survey-endpoint.gs` and save.
3. Deploy → New deployment → type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, then approve the permissions.
4. Copy the web app URL into `js/survey-config.js` as `endpoint`. Optionally set the same `key` in both files, and a `deadline`.
5. Open the URL in a browser: it should answer `{"ok":true,...}`.

Each sealed ballot becomes a row in the **Ballots** tab: time received, member, films rated, and the ballot as JSON.
With no `endpoint` set, the page runs in demo mode and the ballot downloads as a `.json` file instead.

**This is honor system.** Anyone with the link can submit as anyone. The `key` only keeps out strangers; it's visible in the page source.

### Load the ballots into the show

When the ballots are in, download the Sheet's **Ballots** tab (File → Download → CSV), then:

```bash
python3 scripts/import_ballots.py ~/Downloads/Ballots.csv --dry-run
```

That prints a report without changing anything:
- who sealed, when, and how much they scored
- who hasn't sealed yet
- ballots ignored for being late
- films nobody scored
- problems such as unknown names, broken rows, or scores outside 0.5–5

Run it again without `--dry-run` to write the votes into `js/data.js`.
- Each person's **latest** ballot counts.
- Ballot files downloaded in demo mode can be passed too, or a whole folder of them.
- `--deadline 2027-01-09T23:59` ignores anything sealed after that time.
- After an import, every vote, quote, kill guess and award ballot comes from the ballots. Nothing else in the data file changes.
- A film nobody re-scored keeps the night's score.
- People with no ballot still count as group members but sit out the archetypes and leaderboards.

## Data shape (`window.WRAPPED`)

```js
{
  group, year, sample,
  members: [{ id, name, color }],
  films: [{
    id, title, year, director, runtime, subgenre,
    rt, imdb,                    // from OMDb
    date, pickedBy,              // from Letterboxd diary / tags
    official,                    // the group's Letterboxd score on the night
    votes: { memberId: 0.5–5 },  // survey re-score (missing = absent)
    quotes: { memberId: "defend your score" },
    // optional outside data; the Body Count reel only appears if kills exist
    kills, killSource,           // e.g. "Dead Meat Kill Count", "Movie Body Counts", "hand count", "group estimate"
    jumps, majorJumps,           // from Where's the Jump
    dog,                         // true/false from DoesTheDogDie
    killGuesses: { memberId: n }, // survey over/under game
    // optional film-page art and links (from TMDB / fanart.tv / OMDb)
    poster, backdrop, logo,      // image paths or URLs
    trailer: { site: "YouTube", key, name },
    cast: [{ name, character, profile }],
    tmdbId, imdbId, letterboxd, metacritic
  }],
  awards: [{ category, blurb, ballots: { memberId: "Film title" } }]
}
```

The real pipeline will write this same shape from the Letterboxd export, the survey CSV and TMDB/OMDb, so the site itself won't change.
