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
| G | Chapters: jump to any slide (or use the bar at the bottom: ◀ ▶, tap or drag along it) |
| F | Fullscreen |
| Home / End | First / last slide |

## Tied Spookies

When everyone picks a different film, the slide stamps HUNG JURY. In `wrapped.config.json`, an award can say what happens next:

- `"tiebreak": "highest"` or `"lowest"`: the recount score picks the winner. If the scores tie too, it stays split.
- `"tieStamp"` and `"tieNote"`: your own words for the stamp and the line under a split award.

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
python3 scripts/fetch_stills.py   # extra stills per film for the moving backgrounds (js/stills.js)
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

Answers autosave in that browser. **"Seal my ballot" gives a ballot code**: a block of text starting `SPOOKY1.` and ending `.END`.
They text that code to Josh (`collector` in `js/survey-config.js`); on a phone the **Send it** button opens the share sheet.
The code is the whole ballot, compressed. Nothing leaves the site any other way, and there is no server or form to set up.
People can seal again; the latest code counts. If a code won't paste, the page can download the ballot as a file instead.

The survey page loads only `js/survey-films.js` (titles and official scores), never anyone's votes,
so it can go live before show night without spoiling anything. **Don't publish the real `js/data.js` with votes until show night:**
the repo is public, so anything pushed is visible.

**This is honor system.** Anyone with the link can make a ballot for anyone, but only codes Josh actually receives count.

(Optional, not used: `scripts/survey-endpoint.gs` can collect ballots in a Google Sheet instead. Set its web app URL as `endpoint`.)

### Summaries of the comments

`data/summaries.json` (ignored by git) holds written summaries of what people said. The import adds it to the show:

```json
{ "overall": "…", "people": { "josh": "…" }, "films": { "heart-eyes-2025": "…" } }
```

`overall` and `people` make the "What everyone said" slide. `films` makes "The word on the couch" (the six most talked-about) and shows on each film's page.

### The add-on ballot (late tapes)

`extra.html` is a short ballot for films added after people had sealed the full one: the slugs in `addonFilms` in `wrapped.config.json`.
It asks for those scores and lets people switch any Spookies pick to one of the new films. Its code is imported like any other,
and gets merged into that person's full ballot. Keep both codes; the add-on alone doesn't count.

Our year doesn't have to start on January 1: `seasonStart` in the config sets the first day. Earlier films from the year before go to "Previously on".

### Load the ballots into the show

When the codes are in, paste them all at once. Whole text threads are fine: it finds the codes and ignores the chatter,
and a code that got split across lines still works.

```bash
python3 scripts/import_ballots.py - --dry-run
```

Paste, then press Ctrl-D. Or save the texts into a file such as `data/ballots/codes.txt`, which git ignores, and pass that:

```bash
python3 scripts/import_ballots.py data/ballots/codes.txt --dry-run
```

That prints a report without changing anything:
- who sealed, when, and how much they scored
- who hasn't sealed yet
- ballots ignored for being late
- films nobody scored
- problems such as unknown names, broken rows, or scores outside 0.5–5

Run it again without `--dry-run` to write the votes into `js/data.js`.
- Each person's **latest** ballot counts.
- Downloaded ballot files (`.json`) can be passed too, or a whole folder of files.
- A code that was cut off is reported under PROBLEMS; ask that person to send it again.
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
