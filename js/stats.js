// Turns raw WRAPPED data (official Letterboxd score + per-person survey votes)
// into everything the slides need. Pure functions, no DOM.
function computeStats(D) {
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  const byId = Object.fromEntries(D.members.map(m => [m.id, m]));
  const yearStart = new Date(`${D.seasonStart || `${D.year}-01-01`}T00:00:00`); // our year can start in December
  const DAY = 864e5;
  const rank = xs => { const o = xs.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; };

  const films = D.films.map(f => {
    const voters = Object.keys(f.votes);
    // A film nobody re-scored keeps the night's score, so it still ranks and charts sensibly.
    const vals = voters.length ? voters.map(id => f.votes[id]) : [f.official];
    const date = new Date(f.date + 'T12:00:00');
    const recount = mean(vals);
    return {
      ...f, voters, date, recount,
      delta: recount - f.official,
      spread: sd(vals), min: Math.min(...vals), max: Math.max(...vals),
      week: Math.floor((date - yearStart) / DAY / 7),
      critic: f.official * 20,
      gapRT: f.official * 20 - f.rt,
      gapIMDb: f.official * 2 - f.imdb,
    };
  }).sort((a, b) => a.date - b.date);

  // ---- The year ----
  const minutes = films.reduce((s, f) => s + f.runtime, 0);
  const weeks = [...new Set(films.map(f => f.week))].sort((a, b) => a - b);
  let streak = 1, best = 1;
  for (let i = 1; i < weeks.length; i++) {
    streak = weeks[i] === weeks[i - 1] + 1 ? streak + 1 : 1;
    best = Math.max(best, streak);
  }
  const countBy = (arr, key) => {
    const c = {};
    arr.forEach(x => { const k = key(x); c[k] = (c[k] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0]));
  };
  const subgenres = countBy(films, f => f.subgenre);
  const decades = countBy(films, f => `${Math.floor(f.year / 10) * 10}s`)
    .sort((a, b) => a[0].localeCompare(b[0]));
  const directors = countBy(films, f => f.director);
  const oldest = films.reduce((a, b) => (b.year < a.year ? b : a));
  const longest = films.reduce((a, b) => (b.runtime > a.runtime ? b : a));

  // ---- Critics ----
  // Only films with a Rotten Tomatoes score take part; the reel is skipped if fewer than 3 have one.
  const rated = films.filter(f => typeof f.rt === 'number');
  const byGap = [...rated].sort((a, b) => b.gapRT - a.gapRT);
  // "We were right" only counts films we actually liked; "critics were right" only films critics loved.
  const weRight = byGap.filter(f => f.official >= 3).slice(0, 3);
  const criticsRight = byGap.filter(f => f.rt >= 80).slice(-3).reverse();
  const withImdb = rated.filter(f => typeof f.imdb === 'number');
  const avgOfficialPct = mean(rated.map(f => f.critic));
  const avgRT = mean(rated.map(f => f.rt));
  const avgIMDbPct = mean(withImdb.map(f => f.imdb * 10));
  const corr = (xs, ys) => {
    const mx = mean(xs), my = mean(ys);
    const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
    return num / Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0) * ys.reduce((s, y) => s + (y - my) ** 2, 0));
  };
  const corrRT = rated.length > 2 ? corr(rated.map(f => f.official), rated.map(f => f.rt)) : 0;
  const corrIMDb = withImdb.length > 2 ? corr(withImdb.map(f => f.official), withImdb.map(f => f.imdb)) : 0;

  // ---- The recount ----
  const rankBy = (key) => [...films].sort((a, b) => b[key] - a[key] || b.recount - a.recount || a.title.localeCompare(b.title));
  const officialRank = rankBy('official');
  const recountRank = rankBy('recount');
  films.forEach(f => {
    f.officialPos = officialRank.indexOf(f) + 1;
    f.recountPos = recountRank.indexOf(f) + 1;
  });
  const byDelta = [...films].sort((a, b) => a.delta - b.delta);
  const remorse = byDelta[0];
  const grower = byDelta[byDelta.length - 1];
  const reveals = [...films].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 6)
    .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta)); // save the biggest for last
  const overturned = films.filter(f => Math.abs(f.delta) >= 0.5);

  // ---- The boyz ----
  const allMembers = D.members.map(m => {
    const mine = films.filter(f => m.id in f.votes);
    const dev = mine.filter(f => f.voters.length > 1).map(f => {
      const others = f.voters.filter(id => id !== m.id).map(id => f.votes[id]);
      return f.votes[m.id] - mean(others);
    });
    const picks = films.filter(f => f.pickedBy === m.id);
    const sortedPicks = [...picks].sort((a, b) => b.recount - a.recount);
    return {
      ...m,
      attended: mine.length,
      missed: films.length - mine.length,
      avgVote: mean(mine.map(f => f.votes[m.id])),
      generosity: mean(dev),
      volatility: sd(dev),
      drift: mean(mine.map(f => Math.abs(f.votes[m.id] - f.official))),
      fives: mine.filter(f => f.votes[m.id] === 5).length,
      picks, pickAvg: picks.length ? mean(picks.map(f => f.recount)) : 0,
      bestPick: sortedPicks[0], worstPick: sortedPicks[sortedPicks.length - 1],
      draggedDown: [],
    };
  });
  const mById = Object.fromEntries(allMembers.map(m => [m.id, m]));
  // Only people who actually scored something get archetypes, pairings and leaderboards.
  const members = allMembers.filter(m => m.attended > 0);

  // Who dragged it down: lowest vote, strictly alone at the bottom, ≥1 star below everyone else's average.
  films.forEach(f => {
    if (f.voters.length < 3) return;
    const sorted = [...f.voters].sort((a, b) => f.votes[a] - f.votes[b]);
    const lo = sorted[0];
    if (f.votes[lo] === f.votes[sorted[1]]) return;
    const others = mean(sorted.slice(1).map(id => f.votes[id]));
    const gap = others - f.votes[lo];
    if (gap >= 1) mById[lo].draggedDown.push({ film: f, gap });
  });
  members.forEach(m => m.draggedDown.sort((a, b) => b.gap - a.gap));

  // Archetypes: greedy, one per person, in priority order.
  const ARCH = [
    { title: 'The Final Girl', blurb: 'Most generous rater. Sees the good in every masked maniac.', score: m => m.generosity,
      stat: m => `${Math.abs(m.generosity).toFixed(2)} stars above everyone else, on average` },
    { title: 'The Killer', blurb: 'Harshest rater. No film leaves alive.', score: m => -m.generosity,
      stat: m => `${Math.abs(m.generosity).toFixed(2)} stars below everyone else, on average` },
    { title: 'The Ghost', blurb: 'Missed the most movie nights. Here in spirit.', score: m => m.missed, ok: m => m.missed >= 2,
      stat: m => `Missed ${m.missed} of ${films.length} nights` },
    { title: 'The Jump Scare', blurb: 'Most unpredictable scores. Nobody saw that coming.', score: m => m.volatility,
      stat: m => `Swing of ±${m.volatility.toFixed(2)} stars from the group` },
    { title: 'The Cult Leader', blurb: 'Their picks scored the highest. The flock follows.', score: m => m.pickAvg, ok: m => m.picks.length >= 3,
      stat: m => `Picks averaged ${m.pickAvg.toFixed(2)}★` },
    { title: 'The Survivor', blurb: 'Closest to the group on everything. Suspiciously normal.', score: m => -Math.abs(m.generosity),
      stat: m => `Only ${Math.abs(m.generosity).toFixed(2)} stars from consensus` },
  ];
  const unassigned = new Set(members.map(m => m.id));
  for (const a of ARCH) {
    if (!unassigned.size) break;
    const pick = [...unassigned].map(id => mById[id]).filter(m => !a.ok || a.ok(m)).sort((x, y) => a.score(y) - a.score(x))[0];
    if (!pick) continue;
    pick.archetype = { title: a.title, blurb: a.blurb, stat: a.stat(pick) };
    unassigned.delete(pick.id);
  }
  // Anyone left (groups bigger than the archetype list) becomes a Survivor.
  unassigned.forEach(id => { mById[id].archetype = { title: 'The Survivor', blurb: ARCH[5].blurb, stat: ARCH[5].stat(mById[id]) }; });

  // Agreement matrix: mean absolute difference on shared films.
  const pairs = [];
  const gap = {};
  members.forEach(a => {
    gap[a.id] = {};
    members.forEach(b => {
      if (a.id === b.id) { gap[a.id][b.id] = null; return; }
      const shared = films.filter(f => a.id in f.votes && b.id in f.votes);
      const g = shared.length ? mean(shared.map(f => Math.abs(f.votes[a.id] - f.votes[b.id]))) : null;
      gap[a.id][b.id] = g;
      if (a.id < b.id && g != null) pairs.push({ a, b, gap: g, shared: shared.length });
    });
  });
  pairs.sort((x, y) => x.gap - y.gap);
  members.forEach(m => {
    const others = members.filter(o => o.id !== m.id && gap[m.id][o.id] != null);
    others.sort((x, y) => gap[m.id][x.id] - gap[m.id][y.id]);
    m.soulmate = others[0];
    m.nemesis = others[others.length - 1];
  });

  // Film superlatives
  const divisive = [...films].sort((a, b) => b.spread - a.spread)[0];
  const banger = [...films].sort((a, b) => b.min - a.min || b.recount - a.recount)[0];
  const dud = [...films].sort((a, b) => a.max - b.max || a.recount - b.recount)[0];

  // ---- Body count (outside data: kill counts, jump scares, dog deaths) ----
  const withKills = films.filter(f => typeof f.kills === 'number');
  let body = null;
  if (withKills.length) {
    const totalKills = withKills.reduce((s, f) => s + f.kills, 0);
    const killMinutes = withKills.reduce((s, f) => s + f.runtime, 0);
    const deadliest = [...withKills].sort((a, b) => b.kills - a.kills);
    const withJumps = films.filter(f => typeof f.jumps === 'number');
    const jumpiest = [...withJumps].sort((a, b) => b.jumps / b.runtime - a.jumps / a.runtime);
    // Over/under: everyone's kill-count guesses vs the real number.
    const guessers = D.members.map(m => {
      const g = withKills.filter(f => f.killGuesses && m.id in f.killGuesses)
        .map(f => ({ film: f, guess: f.killGuesses[m.id], err: f.killGuesses[m.id] - f.kills }));
      return { member: mById[m.id], n: g.length, avgErr: g.length ? mean(g.map(x => Math.abs(x.err))) : null,
        bias: g.length ? mean(g.map(x => x.err)) : 0, worst: [...g].sort((a, b) => Math.abs(b.err) - Math.abs(a.err))[0],
        bullseyes: g.filter(x => x.err === 0).length };
    }).filter(g => g.n).sort((a, b) => a.avgErr - b.avgErr);
    body = {
      totalKills, perHour: totalKills / (killMinutes / 60), everyMin: killMinutes / totalKills,
      deadliest, safest: deadliest[deadliest.length - 1],
      // Rank correlation, so a couple of action-movie massacres (John Wick) can't decide the verdict alone.
      corrKills: withKills.length > 2 ? corr(rank(withKills.map(f => f.kills)), rank(withKills.map(f => f.recount))) : 0,
      totalJumps: withJumps.reduce((s, f) => s + f.jumps, 0),
      totalMajor: withJumps.reduce((s, f) => s + (f.majorJumps || 0), 0),
      jumpiest, corrJumps: withJumps.length > 2 ? corr(withJumps.map(f => f.jumps), withJumps.map(f => f.recount)) : 0,
      dogs: films.filter(f => f.dog === true), dogKnown: films.filter(f => typeof f.dog === 'boolean').length,
      guessers, estimated: withKills.filter(f => f.killSource === 'group estimate').length,
      counted: withKills.length, minimums: withKills.filter(f => /minimum/i.test(f.killSource || '')).length,
      dogNo: films.filter(f => f.dog === false).length,
    };
  }

  // ---- Awards ----
  const titleMap = Object.fromEntries(films.map(f => [f.title, f]));
  // Awards nobody has voted on yet (e.g. before ballots are imported) are left out of the show.
  const awards = (D.awards || []).filter(a => a.ballots && Object.keys(a.ballots).length).map(a => {
    const tally = {};
    Object.entries(a.ballots).forEach(([id, t]) => { (tally[t] = tally[t] || []).push(id); });
    const ranked = Object.entries(tally).sort((x, y) => y[1].length - x[1].length);
    const top = ranked[0][1].length;
    const win = ranked.filter(r => r[1].length === top);
    // A tie can go to the recount: "tiebreak" says whether the highest or lowest score takes it. Compared as shown, to two decimals.
    let runoff = null;
    if (win.length > 1 && a.tiebreak && win.every(r => titleMap[r[0]])) {
      const sc = f => +f.recount.toFixed(2);
      const order = win.map(r => titleMap[r[0]]).sort((x, y) => (a.tiebreak === 'lowest' ? sc(x) - sc(y) : sc(y) - sc(x)));
      if (sc(order[0]) !== sc(order[1])) runoff = { order, champ: order[0] };
    }
    return { ...a, ranked, runoff, winners: a.type === 'person'
      ? win.map(r => ({ title: (mById[r[0]] || { name: r[0] }).name, member: mById[r[0]] }))
      : win.map(r => titleMap[r[0]] || { title: r[0] }) };
  });

  // ---- Previously on: last year's Letterboxd films (scores only; no ballots) ----
  let prev = null;
  const P = (D.previous && D.previous.films) || [];
  if (P.length >= 5) {
    const sortBy = (l, k) => [...l].sort((x, y) => y[k] - x[k]);
    const sum = l => {
      const sc = l.map(f => f.official);
      return {
        films: l.length, minutes: l.reduce((t, f) => t + (f.runtime || 0), 0), avg: mean(sc),
        fours: sc.filter(x => x >= 4).length / l.length,
        fives: l.filter(f => f.official === 5), notHorror: l.filter(f => f.subgenre === 'Not Even Horror').length,
        top: Math.max(...sc), bottom: Math.min(...sc),
      };
    };
    const hist = l => Array.from({ length: 10 }, (_, i) => l.filter(f => f.official === (i + 1) / 2).length);
    const then = sum(P), now = sum(films);
    const pool = {};
    P.forEach(f => f.franchise && (pool[f.franchise] = pool[f.franchise] || []).push({ ...f, seen: D.previous.year }));
    films.forEach(f => f.franchise && (pool[f.franchise] = pool[f.franchise] || []).push({ ...f, seen: D.year }));
    // Franchises we kept watching across both years, and how each fared.
    const sagas = Object.entries(pool).filter(([, l]) => new Set(l.map(f => f.seen)).size > 1).map(([name, l]) => {
      const entries = [...l].sort((x, y) => x.seen - y.seen || x.year - y.year);
      const a = mean(l.filter(f => f.seen !== D.year).map(f => f.official)), b = mean(l.filter(f => f.seen === D.year).map(f => f.official));
      return { name, entries, then: a, now: b, delta: b - a };
    }).sort((x, y) => y.entries.length - x.entries.length);
    // The biggest single-year franchise run (a marathon), from either year.
    const runs = Object.values(pool).flatMap(l => [D.previous.year, D.year].map(y => l.filter(f => f.seen === y))).filter(l => l.length >= 4);
    const binge = runs.sort((x, y) => y.length - x.length)[0] || null;
    prev = {
      year: D.previous.year, films: P, then, now, histThen: hist(P), histNow: hist(films), sagas,
      binge: binge && { name: binge[0].franchise, seen: binge[0].seen, films: binge, avg: mean(binge.map(f => f.official)) },
      champsThen: P.filter(f => f.official === then.top), champsNow: films.filter(f => f.official === now.top),
      floorThen: P.filter(f => f.official === then.bottom), floorNow: films.filter(f => f.official === now.bottom),
    };
  }

  // ---- The money (TMDB budgets and worldwide box office) ----
  let money = null;
  const built = D.builtAt ? new Date(D.builtAt + 'T12:00:00') : new Date();
  const funded = films.filter(f => f.budget >= 100000);
  if (funded.length >= 6) {
    const earned = funded.filter(f => f.revenue > 0).map(f => {
      // Anything released in the last 60 days is still earning, so it can't be called a flop yet.
      const fresh = f.releaseDate && (built - new Date(f.releaseDate + 'T12:00:00')) / DAY < 60;
      return { ...f, multiple: f.revenue / f.budget, fresh };
    });
    const settled = earned.filter(f => !f.fresh);
    const byMult = [...settled].sort((a, b) => b.multiple - a.multiple);
    const bombs = byMult.filter(f => f.multiple < 1);
    money = {
      funded, earned, fresh: earned.filter(f => f.fresh),
      totalBudget: funded.reduce((t, f) => t + f.budget, 0),
      totalRevenue: earned.reduce((t, f) => t + f.revenue, 0),
      priciest: [...funded].sort((a, b) => b.budget - a.budget)[0],
      cheapest: [...funded].sort((a, b) => a.budget - b.budget)[0],
      bestReturn: byMult[0], byMult,
      perStar: [...funded].map(f => ({ ...f, perStar: f.budget / f.official })).sort((a, b) => b.perStar - a.perStar),
      bombsLoved: bombs.filter(f => f.official >= 3.5),
      hitsHated: byMult.filter(f => f.multiple >= 3 && f.official <= 3),
      corr: funded.length > 2 ? corr(rank(funded.map(f => Math.log(f.budget))), rank(funded.map(f => f.official))) : 0,
    };
  }

  // ---- Us vs. Letterboxd: the night's score against the community average (same 5-star scale) ----
  let lbx = null;
  const lbFilms = films.filter(f => typeof f.lbAvg === 'number').map(f => ({ ...f, lbGap: f.official - f.lbAvg }));
  if (lbFilms.length >= 5) {
    const byGap = [...lbFilms].sort((a, b) => b.lbGap - a.lbGap);
    const avgGap = mean(lbFilms.map(f => f.lbGap));
    // "Hills": films we rated well above Letterboxd even after allowing for our usual generosity.
    lbx = {
      films: lbFilms, avgGap, byGap,
      hills: byGap.filter(f => f.lbGap - avgGap >= 0.5).slice(0, 5),
      colder: [...byGap].reverse().filter(f => f.lbGap - avgGap <= -0.5 && f.lbGap <= -0.25).slice(0, 5),
      agree: lbFilms.filter(f => Math.abs(f.lbGap) <= 0.25),
      corr: corr(lbFilms.map(f => f.official), lbFilms.map(f => f.lbAvg)),
      popular: [...lbFilms].filter(f => f.lbCount).sort((a, b) => b.lbCount - a.lbCount),
    };
  }

  // ---- Six degrees: people who link our films, across this year and last ----
  let degrees = null;
  const conns = D.connectors || [];
  if (conns.length) {
    const lastYear = D.previous ? D.previous.year : null;
    const all = {};
    (D.previous ? D.previous.films : []).forEach(f => (all[f.slug] = { ...f, seen: lastYear }));
    films.forEach(f => (all[f.slug] = { ...f, seen: D.year })); // this year's copy wins
    const thisYear = new Set(films.map(f => f.slug));
    const fr = slug => (all[slug] && all[slug].franchise) || slug;
    const people = conns.map(c => ({ ...c, films: c.films.filter(x => all[x.slug]).map(x => ({ ...x, film: all[x.slug] })) }))
      .filter(c => c.films.length >= 2);
    // Familiar faces: links between different films, not a franchise's regular cast, and touching this year.
    const faces = people.filter(c => new Set(c.films.map(x => fr(x.slug))).size > 1 && c.films.some(x => thisYear.has(x.slug)))
      .sort((a, b) => b.films.filter(x => thisYear.has(x.slug)).length - a.films.filter(x => thisYear.has(x.slug)).length
        || (b.profile ? 1 : 0) - (a.profile ? 1 : 0) || b.films.length - a.films.length);
    // The chain: the longest shortest path between two of this year's films, through shared people.
    const adj = {};
    people.forEach(c => c.films.forEach(x => c.films.forEach(y => {
      if (x.slug === y.slug) return;
      adj[x.slug] = adj[x.slug] || {};
      if (!adj[x.slug][y.slug]) adj[x.slug][y.slug] = c;
    })));
    let chain = null;
    Object.keys(adj).filter(sl => thisYear.has(sl)).sort().forEach(start => {
      const prevOf = { [start]: null }, q = [start];
      for (let i = 0; i < q.length; i++) Object.keys(adj[q[i]]).forEach(v => { if (!(v in prevOf)) { prevOf[v] = q[i]; q.push(v); } });
      q.filter(t => t !== start && thisYear.has(t)).forEach(t => {
        const path = [t];
        while (prevOf[path[path.length - 1]]) path.push(prevOf[path[path.length - 1]]);
        // Longest wins; among equals, the one with the best-known films at either end.
        const fame = pth => (all[pth[0]].lbCount || 0) + (all[pth[pth.length - 1]].lbCount || 0);
        if (!chain || path.length > chain.length || (path.length === chain.length && fame(path) > fame(chain))) chain = path;
      });
    });
    const steps = chain && chain.length >= 3 ? chain.map((sl, i) => ({ film: all[sl], via: i < chain.length - 1 ? adj[sl][chain[i + 1]] : null })) : null;
    degrees = {
      faces: faces.slice(0, 8), steps, lastYear, people,
      // for the "How this works" note
      scanned: Object.keys(all).length,
      linkedFilms: new Set(people.flatMap(c => c.films.map(x => x.slug))).size,
      crossLinks: faces.length,
      regulars: people.filter(c => new Set(c.films.map(x => fr(x.slug))).size === 1).length,
    };
  }

  return {
    group: D.group, year: D.year, sample: !!D.sample, prev, money, lbx, degrees,
    films, members, byId: mById,
    year_: { start: yearStart, weekCount: Math.max(52, weeks[weeks.length - 1] + 1), minutes, nights: films.length, streak: best, weeks, subgenres, decades, directors, oldest, longest },
    critics: rated.length >= 3 ? { rated, weRight, criticsRight, avgOfficialPct, avgRT, avgIMDbPct, corrRT, corrIMDb } : null,
    recount: { officialRank, recountRank, remorse, grower, reveals, overturned },
    boyz: { pairs, gap, divisive, banger, dud },
    body,
    awards,
  };
}

function signed(x, digits = 2) {
  const v = Math.abs(x).toFixed(digits);
  return (x > 0 ? '+' : x < 0 ? '−' : '±') + v;
}
