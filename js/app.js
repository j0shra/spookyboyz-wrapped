// Spookyboyz Wrapped: presenter-mode slides + Courtroom browser.
// Every slide is static HTML; elements with data-step="n" reveal on the nth press.
(() => {
  const D = window.WRAPPED;
  const S = computeStats(D);
  const $ = s => document.querySelector(s);
  // A browser can hold an older cached index.html for a few minutes after an update: add anything this code needs that it lacks.
  if (!$('#deck')) document.body.insertAdjacentHTML('afterbegin', '<div id="deck" aria-hidden="true"></div>');
  if (!$('#nav')) $('#stage').insertAdjacentHTML('afterend', '<nav id="nav" aria-label="Find your place"><button id="navPrev" type="button" aria-label="Back">◀</button><div id="track" title="Jump to any slide"></div><button id="navNext" type="button" aria-label="Next">▶</button><button id="navMenu" type="button" aria-label="All chapters">☰</button></nav>');
  if (!$('#menu')) document.body.insertAdjacentHTML('beforeend', '<section id="menu" hidden aria-label="Chapters"></section>');
  if (!$('#more')) document.body.insertAdjacentHTML('beforeend', '<button id="more" type="button" hidden aria-label="Scroll down">▼ more below</button>');
  if (!$('#soundBtn')) $('.osd').insertAdjacentHTML('beforeend', '<button id="soundBtn" type="button" aria-label="Sound on or off">🔊</button>');
  if (!document.querySelector('link[href*="Archivo"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,300..900;1,62..125,300..900&family=VT323&display=swap">');
  document.querySelector('#progress')?.remove();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = id => S.byId[id];
  const who = id => (M(id) ? `<span class="who" style="--c:${M(id).color}">${esc(M(id).name)}</span>` : '<span class="dim">nobody remembers</span>');
  const stars = r => { const f = Math.floor(r + 1e-9); return '★'.repeat(f) + (r - f >= 0.5 - 1e-9 ? '½' : ''); };
  const starsHtml = r => `<span class="stars">${stars(r)}</span>`;
  // Dates outside the show's year carry their year: the season starts the December before.
  const day = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === D.year ? {} : { year: 'numeric' }) });
  const chg = (x, d = 1) => x >= 0.05 ? `<span class="up">▲${x.toFixed(d)}</span>` : x <= -0.05 ? `<span class="down">▼${Math.abs(x).toFixed(d)}</span>` : `<span class="dim">＝</span>`;
  const pickedBy = f => (M(f.pickedBy) ? ` · picked by ${who(f.pickedBy)}` : '');
  // Someone with no ballot at all didn't miss the film; they just never voted.
  const missLabel = id => (S.byId[id] && S.byId[id].attended ? 'absent' : 'no ballot');
  const filmMeta = f => `${f.year} · ${esc(f.director)} · watched ${day(f.date)}${pickedBy(f)}`;
  const slugify = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  S.films.forEach(f => (f.slug = f.slug || `${slugify(f.title)}-${f.year}`));
  const bySlug = Object.fromEntries(S.films.map(f => [f.slug, f]));
  // A film title that opens its page. Clicks on links never advance the show.
  const hue = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const fl = f => `<a class="filmlink" href="#film/${f.slug}">${esc(f.title)}</a>`;
  // Image paths are relative to the page, but a url() inside a CSS variable resolves against the stylesheet (css/), so make them absolute.
  const cssUrl = u => `url('${esc(new URL(u, document.baseURI).href)}')`;
  // Hover cards: anything with data-film shows that film's poster and recap (last year's films too).
  const lastYearFilms = Object.fromEntries(((D.previous && D.previous.films) || []).map(f => [f.slug, { ...f, seen: D.previous.year }]));
  const hov = (f, note) => `data-film="${esc(f.slug)}" data-seen="${f.seen || S.year}"${note ? ` data-note="${esc(note)}"` : ''}`;
  // Artwork helpers. pimg: one poster (or a coloured stand-in). wall: a dim mosaic of posters.
  const pimg = (f, cls = 'pth') => f && f.poster ? `<img class="${cls}" src="${esc(f.poster)}" alt="" loading="lazy" ${hov(f)}>` : `<span class="${cls} ph" style="--h:${hue(f ? f.title : 'x')}" ${f ? hov(f) : ''}></span>`;
  const svgPoster = (f, x, y, w = 30) => f && f.poster ? `<image ${hov(f)} href="${esc(f.poster)}" x="${x - w / 2}" y="${y - w * 0.75}" width="${w}" height="${w * 1.5}" preserveAspectRatio="xMidYMid slice"/><rect x="${x - w / 2}" y="${y - w * 0.75}" width="${w}" height="${w * 1.5}" fill="none" stroke="#fff" stroke-width="1.5"/>` : '';
  const prow = (list, cls = '') => `<div class="prow ${cls}">${list.map(f => pimg(f, 'pmd')).join('')}</div>`;
  const chip = (f, text) => `<span class="chip">${pimg(f, 'pth')}<span>${text}</span></span>`;
  const ytSrc = (key, sound) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0&playsinline=1&modestbranding=1${sound ? `&enablejsapi=1${muted ? '&mute=1' : ''}` : `&mute=1&controls=0&loop=1&playlist=${encodeURIComponent(key)}&start=8`}`;
  // A film's trailer, playing with sound once its step is revealed (see applySteps).
  const tv = (f, stepN) => f.trailer && f.trailer.site === 'YouTube'
    ? `<div class="tv" data-step="${stepN}" data-yt="${esc(f.trailer.key)}" style="--bd:${cssUrl(f.backdrop || f.poster || '')}"></div>` : '';

  // Written summaries of the ballots' comments (data/summaries.json, loaded by import_ballots.py).
  const SAID = D.summaries || {};

  // Most people open this on their phone: taps instead of keys, and long slides scroll instead of shrinking.
  const phone = matchMedia('(max-width: 640px)');
  const touch = phone.matches || matchMedia('(hover: none)').matches;
  // A chart label reads rightwards from its dot unless that would run it off the chart.
  const LBL = phone.matches ? 26 : 19, CH = LBL * 0.62; // chart label size and rough width per character, as set in style.css
  const fitsRight = (x, text, width) => x + 28 + String(text).length * CH <= width;
  // Push labels on the same side apart so none sit on top of each other.
  const spread = ls => {
    const ext = l => { const w = 28 + String(l.f.title).length * CH; return l.end ? [l.x - w, l.x] : [l.x, l.x + w]; };
    ls.sort((a, b) => a.y - b.y).forEach((l, i) => ls.slice(0, i).forEach(o => {
      const [a1, a2] = ext(l), [b1, b2] = ext(o);
      if (a1 < b2 && b1 < a2 && l.y - o.y < LBL + 6) l.y = o.y + LBL + 6;
    }));
    return ls;
  };
  document.body.classList.toggle('touch', touch);

  // ---------- Slide builders ----------
  const slides = [];
  // bg: { film, video } puts the film's backdrop (and optionally its muted trailer) behind the slide;
  // { wall: films } puts a poster mosaic there. The film in bg is also what T plays.
  const add = (chapter, html, cls = '', bg = null, hooks = {}) => slides.push({ chapter, html, cls, bg, ...hooks });
  const reel = (n, title, lede, bg) => add(`REEL ${n}`, `
    <div class="reel" data-n="${String(n).padStart(2, '0')}"><div class="kicker">Reel ${n}</div><h2 class="chroma">${title}</h2>${lede ? `<p class="lede">${lede}</p>` : ''}
    ${bg && bg.film && bg.video ? `<div class="now-showing">NOW SHOWING: ${esc(bg.film.title)}</div>` : ''}</div>`, 'center', bg);
  const bgHtml = bg => {
    if (!bg) return '';
    if (bg.wall) return `<div class="slide-bg wallbg" aria-hidden="true"><div class="pwall">${bg.wall.filter(f => f.poster).map(f => `<img src="${esc(f.poster)}" alt="" loading="lazy">`).join('')}</div></div>`;
    const f = bg.film;
    if (!f) return '';
    const vid = bg.video && f.trailer && f.trailer.site === 'YouTube'
      ? `<iframe src="${ytSrc(f.trailer.key, false)}" allow="autoplay; encrypted-media" tabindex="-1" title=""></iframe>` : '';
    return `<div class="slide-bg ${vid ? 'video' : ''}" aria-hidden="true" style="--bd:${cssUrl(f.backdrop || f.poster || '')}">${vid}</div>`;
  };

  // Warm the cache so the countdown's posters are on screen, not loading, when they flash by.
  const leaderPosters = S.films.filter(f => f.poster).map(f => f.poster).sort(() => Math.random() - 0.5);
  leaderPosters.forEach(src => { const im = new Image(); im.src = src; });
  // Leader: press once and a film-leader countdown flashes every poster of the year, then rolls into the title.
  add('', `
    <div class="leader">
      <div class="lc-screen"><div class="lc-poster"></div><div class="lc-sweep"></div>
        <div class="lc-ring"><span class="lc-num">10</span></div><div class="lc-tracking"></div>
        <div class="lc-corner tl">SPOOKYBOYZ · ${S.year}</div><div class="lc-corner tr">LEADER</div></div>
      <div class="lc-idle"><button class="lc-play" type="button" aria-label="Play: start the countdown"></button></div>
      <div class="lc-press blink">${touch ? 'TAP' : 'PRESS ►'} TO ROLL TAPE</div>
      <i data-step="1" class="lc-go"></i>
    </div>`, 'center leader-slide', null, {
    rerun: true, // coming back to it starts it over, so the play button always plays
    onStep(st, live) {
      if (st < 1 && slideCleanup) { slideCleanup(); slideCleanup = null; } // backed out: stop the countdown
      if (st < 1 || !live) return;
      const posters = leaderPosters;
      const box = stage.querySelector('.lc-poster'), num = stage.querySelector('.lc-num');
      stage.querySelector('.leader').classList.add('rolling');
      const total = 10000;
      let t0 = performance.now(), seenAt = t0, last = -1, pi = 0;
      const timer = setInterval(() => {
        const now = performance.now(), covered = [menu, court, filmEl, cardEl, tvEl].some(e => !e.hidden);
        if (covered) t0 += now - seenAt; // hold the count while something is open on top of it
        seenAt = now;
        if (covered) return;
        const el = now - t0, left = Math.ceil((total - el) / 1000);
        box.style.backgroundImage = `url('${posters[pi++ % posters.length]}')`;
        if (left !== last) { last = left; num.textContent = Math.max(left, 1); sfx.leader(left); }
        if (el >= total) { clearInterval(timer); slideCleanup = null; render(cur + 1); sfx.sting(); }
      }, 230);
      slideCleanup = () => {
        clearInterval(timer);
        stage.querySelector('.leader').classList.remove('rolling');
        box.style.backgroundImage = ''; num.textContent = '10';
      };
    },
  });

  // Title
  add('', `
    <div class="title-card">
      <div class="kicker">${S.sample ? 'Sample data · ' : ''}A Spookyboyz Production</div>
      <h1 class="chroma">${esc(S.group)}</h1>
      <div class="sub">WRAPPED ${S.year}</div>
      <p class="lede">${S.films.length} tapes. ${D.members.length} boyz. One recount.</p>
      <div class="blink">${touch ? 'TAP TO PLAY' : 'PRESS ► TO PLAY'}</div>
      <p class="dim small">${touch ? 'Tap or swipe to go on, tap the left edge to go back. Tap a film’s name for its full page.' : 'Click to go on.'} Use the bar at the bottom to jump around.</p>
    </div>`, 'center', { wall: S.films });

  // ---- Reel 1: the year
  const Y = S.year_;
  let n = 1; // reel counter (Body Count is optional)
  reel(n++, 'The Year in Screams', 'Every Friday we said "one more." Here’s what that added up to.', { film: S.films[0], video: true });

  add('THE YEAR', `
    <div class="kicker">The damage</div>
    <h2>${S.year} by the numbers</h2>
    <div class="stats">
      <div class="stat" data-step="1"><div class="num">${Y.nights}</div><div class="lbl">movie nights</div></div>
      <div class="stat" data-step="2"><div class="num">${Math.round(Y.minutes / 60)}<span class="dim">h</span></div><div class="lbl">${Y.minutes.toLocaleString()} minutes of screaming</div></div>
      <div class="stat" data-step="3"><div class="num">${Y.streak}</div><div class="lbl">week longest streak</div></div>
      <div class="stat" data-step="4"><div class="num">${S.year - Y.oldest.year}</div><div class="lbl">year-old relic</div></div>
    </div>
    <p class="lede chips" data-step="5">${chip(Y.oldest, `Oldest relic: <b>${fl(Y.oldest)}</b> (${Y.oldest.year})`)}
      ${chip(Y.longest, `Longest sit: <b>${fl(Y.longest)}</b>, ${Y.longest.runtime} minutes. Bladders were tested.`)}</p>`, '', { film: Y.oldest });

  const hit = new Set(Y.weeks);
  const weekDate = w => new Date(Y.start.getFullYear(), Y.start.getMonth(), Y.start.getDate() + w * 7);
  const octFridays = Array.from({ length: 31 }, (_, d) => new Date(S.year, 9, d + 1)).filter(d => d.getDay() === 5).length;
  const octNights = new Set(S.films.filter(f => f.date.getMonth() === 9).map(f => f.week)).size;
  const octLine = octNights >= octFridays ? `October? <b style="color:#ff8a1f">${octNights} for ${octFridays}.</b> We are professionals.`
    : octNights ? `October? <b style="color:#ff8a1f">${octNights} of ${octFridays} Fridays.</b> ${octFridays - octNights === 1 ? 'One night off. We’re only human.' : 'Spooky season deserved better.'}`
    : 'October? <b class="down">Zero.</b> We need to talk.';
  add('THE YEAR', `
    <div class="kicker">The calendar</div>
    <h2>Every Friday, lit up</h2>
    <div class="cal" style="--weeks:${Y.weekCount}" data-step="1">${Array.from({ length: Y.weekCount }, (_, w) => {
      const d = weekDate(w);
      const wf = S.films.find(f => f.week === w);
      return `<div class="wk ${hit.has(w) ? 'hit' : ''} ${d.getMonth() === 9 ? 'oct' : ''}" ${wf && wf.poster ? `style="--p:${cssUrl(wf.poster)}" ${hov(wf, `Week ${w + 1}`)}` : ''}></div>`;
    }).join('')}</div>
    <div class="months" style="--weeks:${Y.weekCount}" data-step="1">${Array.from({ length: Y.weekCount }, (_, w) => w)
      .filter(w => !w || weekDate(w).getMonth() !== weekDate(w - 1).getMonth())
      .map(w => `<span style="grid-column-start:${w + 1}">${weekDate(w).toLocaleDateString('en-US', { month: 'short' })}</span>`).join('')}</div>
    <p class="lede" data-step="2">${Y.weekCount - Y.weeks.length} weeks off. ${octLine}</p>`);

  // Mood by month: the average score of each month's films.
  {
    // From the month the season starts through December, so last December gets its own column.
    const first = Y.start.getMonth() - (S.year - Y.start.getFullYear()) * 12;
    const months = Array.from({ length: 12 - first }, (_, k) => {
      const d = new Date(S.year, first + k, 1), i = d.getMonth(), y = d.getFullYear();
      const name = d.toLocaleDateString('en-US', { month: 'short' }) + (y === S.year ? '' : ` ’${String(y).slice(2)}`);
      const list = S.films.filter(f => f.date.getMonth() === i && f.date.getFullYear() === y);
      return { name, i, list, avg: list.length ? list.reduce((t, f) => t + f.official, 0) / list.length : null };
    });
    const rated = months.filter(m => m.list.length);
    if (rated.length >= 4) {
      const best = [...rated].sort((a, b) => b.avg - a.avg || b.list.length - a.list.length)[0];
      const worst = [...rated].sort((a, b) => a.avg - b.avg || b.list.length - a.list.length)[0];
      const oct = months.find(m => m.i === 9);
      const yearAvg = S.films.reduce((t, f) => t + f.official, 0) / S.films.length;
      add('THE YEAR', `
        <div class="kicker">Mood ring</div>
        <h2>How each month treated us</h2>
        <div class="mood" style="--months:${months.length}">${months.map(m => `
          <div class="mcol ${m === best ? 'best' : m === worst ? 'worst' : ''}" data-step="1">
            <div class="mbar" style="--h:${m.avg ? Math.max(4, ((m.avg - 2) / 3) * 100) : 0}%"><b>${m.avg ? m.avg.toFixed(1) : '—'}</b></div>
            <span class="mname">${m.name}</span>
            <div class="mposts">${m.list.map(f => pimg(f, 'pxs')).join('')}</div>
          </div>`).join('')}</div>
        <p class="dim small" data-step="1">Bars start at 2★ so the gaps show.</p>
        <p class="lede" data-step="2">Best month: <b class="up">${best.name}</b> (${best.avg.toFixed(2)}★). Worst: <b class="down">${worst.name}</b> (${worst.avg.toFixed(2)}★).
          ${oct.avg == null ? '' : oct.avg >= yearAvg + 0.1 ? ` October came through at ${oct.avg.toFixed(2)}★.` : oct.avg > yearAvg - 0.1 ? ` October held steady at ${oct.avg.toFixed(2)}★, right on our average.` : ` October? ${oct.avg.toFixed(2)}★, below our ${yearAvg.toFixed(2)} average. Spooky season let us down.`}</p>`);
    }
  }

  const barList = (rows, max, filmsFor) => rows.map(([k, v], i) =>
    `<div class="bar ${filmsFor ? 'withp' : ''}" data-step="${i + 1}" style="--w:${(v / max) * 100}%"><span>${esc(k)}</span><div class="track"><div class="fill"></div>${filmsFor ? `<div class="pstrip">${filmsFor(k).slice(0, 12).map(f => pimg(f, 'pxs')).join('')}</div>` : ''}</div><span class="val">${v}</span></div>`).join('');
  add('THE YEAR', `
    <div class="kicker">The flavor</div>
    <h2>What kind of scared</h2>
    <div class="bars">${barList(Y.subgenres, Y.subgenres[0][1], k => S.films.filter(f => f.subgenre === k))}</div>`);

  const maxDec = Math.max(...Y.decades.map(d => d[1]));
  const topDir = Y.directors[0];
  const dirTied = Y.directors.filter(d => d[1] === topDir[1]).map(d => d[0]);
  add('THE YEAR', `
    <div class="kicker">The archive</div>
    <h2>Decades raided</h2>
    <div class="bars">${barList(Y.decades, maxDec, k => S.films.filter(f => `${Math.floor(f.year / 10) * 10}s` === k))}</div>
    <p class="lede" data-step="${Y.decades.length + 1}">Most-booked director${dirTied.length > 1 ? 's' : ''}: <b>${dirTied.map(esc).join(', ')}</b> (${topDir[1]} films${dirTied.length > 1 ? ' each' : ''}).</p>`);

  // Fresh vs. vintage: do new releases beat the classics?
  {
    const ages = [
      { name: 'Fresh', blurb: `released ${S.year - 1}–${S.year}`, test: f => S.year - f.year <= 1 },
      { name: 'Recent', blurb: `${S.year - 10}–${S.year - 2}`, test: f => S.year - f.year >= 2 && S.year - f.year <= 10 },
      { name: 'Vintage', blurb: `before ${S.year - 10}`, test: f => S.year - f.year > 10 },
    ].map(a => { const list = S.films.filter(a.test); return { ...a, list, avg: list.length ? list.reduce((t, f) => t + f.official, 0) / list.length : null }; })
      .filter(a => a.list.length);
    if (ages.length >= 2) {
      const win = [...ages].sort((a, b) => b.avg - a.avg)[0];
      add('THE YEAR', `
        <div class="kicker">Fresh vs. vintage</div>
        <h2>New blood or old classics?</h2>
        <div class="ages">${ages.map((a, i) => `
          <div class="card agecard ${a === win ? 'win' : ''}" data-step="${i + 1}">
            <div class="kicker">${a.name} <span class="dim">· ${a.blurb}</span></div>
            <div class="num">${a.avg.toFixed(2)}<span class="dim">★</span></div>
            <div class="dim">${a.list.length} film${a.list.length > 1 ? 's' : ''}</div>
            <div class="prow sm">${[...a.list].sort((x, y) => y.official - x.official).slice(0, 8).map(f => pimg(f, 'pmd')).join('')}</div>
          </div>`).join('')}</div>
        <p class="lede" data-step="${ages.length + 1}">${win.name === 'Fresh' ? 'We like it fresh out of the theater.' : win.name === 'Vintage' ? 'They really don’t make them like they used to.' : 'The sweet spot: old enough to be cult, young enough to be good.'}
          ${ages[0].name === 'Fresh' ? `<span class="dim">${Math.round((ages[0].list.length / S.films.length) * 100)}% of our year was brand new.</span>` : ''}</p>`);
    }
  }

  // ---- Previously on: this year vs. last year's Letterboxd ----
  const PV = S.prev;
  if (PV) {
    const ly = PV.year, T = PV.then, N = PV.now;
    // Films from last year have no film page; this year's link to theirs.
    const pt = f => (f.seen === ly || !S.films.includes(f) ? esc(f.title) : fl(f));
    const names = l => l.map(f => `<b>${pt(f)}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const arrow = (a, b, fmt, higherIs = '') => {
      const d = b - a, cls = !d ? 'dim' : (d > 0) === (higherIs !== 'down') ? 'up' : 'down';
      return `<td>${fmt(a)}</td><td>${fmt(b)}</td><td class="${cls}">${d > 0 ? '▲' : d < 0 ? '▼' : '='}</td>`;
    };
    reel(n++, `Previously on ${esc(S.group)}`, `We dug up ${ly} from the Letterboxd archive. Let’s see if we got better or just older.`, { wall: PV.films || [] });

    const rows = [
      ['Films watched', T.films, N.films, v => v],
      ['Hours in the dark', T.minutes / 60, N.minutes / 60, v => Math.round(v)],
      ['Average score', T.avg, N.avg, v => `${v.toFixed(2)}★`],
      ['Rated 4★ or better', T.fours, N.fours, v => `${Math.round(v * 100)}%`],
      ['Perfect 5s', T.fives.length, N.fives.length, v => v],
      ['“Not Even Horror” detours', T.notHorror, N.notHorror, v => v, 'down'],
    ];
    const harsher = N.avg < T.avg - 0.05, softer = N.avg > T.avg + 0.05;
    add('PREVIOUSLY ON', `
      <div class="kicker">Tale of the tape</div>
      <h2>${ly} vs. ${S.year}</h2>
      <table class="tape"><tr><th></th><th>${ly}</th><th>${S.year}</th><th></th></tr>
        ${rows.map(([label, a, b, fmt, hi], i) => `<tr data-step="${i + 1}"><th>${label}</th>${arrow(a, b, fmt, hi)}</tr>`).join('')}
      </table>
      <p class="lede" data-step="${rows.length + 1}">${harsher ? `We got <b class="down">harsher</b>: ${(T.avg - N.avg).toFixed(2)} stars meaner per film.` : softer ? `We got <b class="up">softer</b>: ${(N.avg - T.avg).toFixed(2)} stars kinder per film.` : 'Same scores, same couch. We are nothing if not consistent.'}
        ${N.notHorror < T.notHorror ? ` And ${T.notHorror - N.notHorror} fewer non-horror detours. Focus.` : ''}</p>`);

    const hmax = Math.max(...PV.histThen, ...PV.histNow, 1);
    add('PREVIOUSLY ON', `
      <div class="kicker">The curve</div>
      <h2>How we hand out stars</h2>
      <div class="hist">${PV.histThen.map((a, i) => `
        <div class="hcol"><div class="hbars">
          <i class="then" data-step="1" style="--h:${(a / hmax) * 100}%" title="${ly}: ${a}"><b>${a || ''}</b></i>
          <i class="now" data-step="2" style="--h:${(PV.histNow[i] / hmax) * 100}%" title="${S.year}: ${PV.histNow[i]}"><b>${PV.histNow[i] || ''}</b></i>
        </div><span>${i === 0 ? '½' : ((i + 1) / 2).toString().replace('.5', '½')}</span></div>`).join('')}</div>
      <p class="lede"><span class="key then"></span> ${ly} &nbsp; <span class="key now" data-step="2"></span><span data-step="2"> ${S.year}</span></p>`);

    if (PV.binge) {
      const B = PV.binge;
      add('PREVIOUSLY ON', `
        <div class="kicker">${B.seen === ly ? 'Never forget' : 'The binge'}</div>
        <h2>The ${esc(B.name)} binge of ${B.seen}</h2>
        <div class="big" data-step="1">${B.films.length}<span class="dim" style="font-size:.35em"> films</span></div>
        <p class="lede" data-step="2">Averaging <b>${B.avg.toFixed(2)}★</b>. Best: ${names(B.films.filter(f => f.official === Math.max(...B.films.map(x => x.official))))}. Worst: ${names(B.films.filter(f => f.official === Math.min(...B.films.map(x => x.official))))}.</p>
        <div data-step="2">${prow(B.films, 'center')}</div>
        ${B.films.every(f => f.subgenre === 'Not Even Horror') ? '<p class="lede" data-step="3">Number of those that were horror movies: <b class="red">zero</b>.</p>' : ''}`, 'center');
    }

    if (PV.sagas.length) {
      add('PREVIOUSLY ON', `
        <div class="kicker">The saga continues</div>
        <h2>Unfinished business from ${ly}</h2>
        <div class="sagas">${PV.sagas.map((g, i) => `
          <div class="saga" data-step="${i + 1}">
            <div class="sg-name">${esc(g.name)}</div>
            <div class="sg-run">${g.entries.map(f => `
              <div class="sg-film ${f.seen === S.year ? 'now' : ''}" title="${esc(f.title)} (${f.year})">
                ${f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy" ${hov(f)}>` : `<div class="ph" style="--h:${hue(f.title)}"></div>`}
                <span>${f.official.toFixed(1)}★</span><small>${f.seen}</small></div>`).join('')}</div>
            <div class="sg-verdict ${g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : 'dim'}">${g.delta > 0 ? '▲' : g.delta < 0 ? '▼' : '='} ${Math.abs(g.delta).toFixed(1)}</div>
          </div>`).join('')}</div>
        <p class="lede" data-step="${PV.sagas.length + 1}">${(() => {
          const worst = [...PV.sagas].sort((x, y) => x.delta - y.delta)[0];
          return worst.delta < 0 ? `Biggest letdown: <b>${esc(worst.name)}</b>, down ${Math.abs(worst.delta).toFixed(1)} stars on last year.` : 'Every franchise held up. Suspicious.';
        })()}</p>`);
    }

    add('PREVIOUSLY ON', `
      <div class="kicker">Title defense</div>
      <h2>Then vs. now</h2>
      <div class="cards2">
        <div class="card" data-step="1"><div class="kicker">${ly}’s best (${T.top}★)</div>${prow(PV.champsThen.slice(0, 6), 'sm')}<p>${names(PV.champsThen)}</p></div>
        <div class="card" data-step="2"><div class="kicker">${S.year}’s best (${N.top}★)</div>${prow(PV.champsNow.slice(0, 6), 'sm')}<p>${names(PV.champsNow)}</p></div>
        <div class="card" data-step="3"><div class="kicker">${ly}’s floor (${T.bottom}★)</div>${prow(PV.floorThen.slice(0, 6), 'sm')}<p>${names(PV.floorThen)}</p></div>
        <div class="card" data-step="4"><div class="kicker">${S.year}’s floor (${N.bottom}★)</div>${prow(PV.floorNow.slice(0, 6), 'sm')}<p>${names(PV.floorNow)}</p></div>
      </div>
      ${N.bottom < T.bottom ? `<p class="lede" data-step="5">New low. ${names(PV.floorNow)} went where no ${ly} film dared.</p>` : ''}`);
  }

  // ---- Six degrees of Spookyboyz: people who link our films ----
  const DG = S.degrees;
  if (DG && DG.faces.length >= 3) {
    const face = (c, cls = 'face') => c.profile ? `<img class="${cls}" src="${esc(c.profile)}" alt="">` : `<span class="${cls} noface">${esc(c.name.split(' ').map(w => w[0]).join('').slice(0, 2))}</span>`;
    add('SIX DEGREES', `
      <div class="kicker">Six degrees of ${esc(S.group)}</div>
      <h2>Familiar faces</h2>
      <p class="lede">The people who kept turning up on our TV${DG.lastYear ? `, this year and ${DG.lastYear}` : ''}. <span class="how" data-how="faces">ⓘ How this works</span></p>
      <div class="faces">${DG.faces.map((c, i) => `
        <div class="facecard" data-step="${i + 1}" data-person="${c.id}">
          ${face(c)}
          <div><div class="fname">${esc(c.name)}</div>
          <div class="frow">${c.films.map(x => `<span class="fpost">${pimg(x.film, 'pxs')}<small>${x.film.seen === S.year ? '' : x.film.seen}</small></span>`).join('')}</div>
          <div class="fwhere">${c.films.map(x => esc(x.role === 'Director' ? `directed ${x.film.title}` : x.film.title)).join(' · ')}</div></div>
        </div>`).join('')}</div>`);

    if (DG.steps) {
      const st = DG.steps, a = st[0].film, z = st[st.length - 1].film;
      let k = 0;
      add('SIX DEGREES', `
        <div class="kicker">Six degrees of ${esc(S.group)}</div>
        <h2>${esc(a.title)} to ${esc(z.title)} in ${st.length - 1} moves</h2>
        <div class="chain">${st.map(x => `
          <div class="link film" data-step="${++k}">${pimg(x.film, 'pmd')}<b>${esc(x.film.title)}</b><small>${x.film.seen === S.year ? 'this year' : x.film.seen}</small></div>
          ${x.via ? `<div class="link person" data-step="${++k}" data-person="${x.via.id}" data-from="${esc(x.film.slug)}" data-to="${esc(st[st.indexOf(x) + 1].film.slug)}"><span class="arrow">→</span>${face(x.via)}<b>${esc(x.via.name)}</b></div>` : ''}`).join('')}</div>
        <p class="lede" data-step="${k + 1}">Every one of those people was on our couch, in a way. Kevin Bacon not required.</p>
        <p class="dim"><span class="how" data-how="chain">ⓘ How this works</span> · hover anyone in the chain to see who they played.</p>`);
    }
  }

  // ---- Reel 2: critics
  const C = S.critics;
  if (C) {
  reel(n++, 'Us vs. The Critics', 'Our official Letterboxd scores, scaled to 100, against Rotten Tomatoes and IMDb.', { film: C.weRight[0], video: true });

  const W = phone.matches ? 600 : 900, H = phone.matches ? 640 : 520, P = 60; // phones get a taller, narrower chart so the labels stay readable
  const sx = v => P + (v / 100) * (W - 2 * P), sy = v => H - P - (v / 100) * (H - 2 * P);
  const labelled = new Set([...C.weRight, ...C.criticsRight].map(f => f.id));
  // Half-star scores stack on the same x: spread identical points sideways.
  const pos = {}, groups = {};
  C.rated.forEach(f => (groups[`${f.critic}|${f.rt}`] = groups[`${f.critic}|${f.rt}`] || []).push(f));
  Object.values(groups).forEach(g => g.forEach((f, i) => (pos[f.id] = { x: sx(f.critic) + (i - (g.length - 1) / 2) * 14, y: sy(f.rt) })));
  // Labels: put them on the open side, then nudge apart vertically so none overlap.
  const labels = C.rated.filter(f => labelled.has(f.id)).map(f => {
    const left = f.critic > 70 || !fitsRight(pos[f.id].x, f.title, W);
    return { f, left, px: pos[f.id].x, py: pos[f.id].y, x: pos[f.id].x + (left ? -24 : 24), y: pos[f.id].y + 6 };
  }).sort((a, b) => a.y - b.y);
  labels.forEach(l => (l.end = l.left));
  spread(labels);
  add('THE CRITICS', `
    <div class="kicker">Every film, plotted</div>
    <h2>Do we agree with Rotten Tomatoes?</h2>
    <svg class="scatter" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scatter plot of our scores vs Rotten Tomatoes">
      <line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(100)}" y2="${sy(100)}" stroke="rgba(255,255,255,.25)" stroke-dasharray="6 6"/>
      <line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(100)}" y2="${sy(0)}" stroke="rgba(255,255,255,.3)"/>
      <line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(0)}" y2="${sy(100)}" stroke="rgba(255,255,255,.3)"/>
      ${[0, 25, 50, 75, 100].map(v => `<text x="${sx(v)}" y="${H - P + 26}" text-anchor="middle">${v}</text><text x="${P - 12}" y="${sy(v) + 6}" text-anchor="end">${v}</text>`).join('')}
      <text x="${W / 2}" y="${H - 6}" text-anchor="middle">SPOOKYBOYZ (official ★ × 20)</text>
      <text x="16" y="${H / 2}" text-anchor="middle" transform="rotate(-90 16 ${H / 2})">ROTTEN TOMATOES %</text>
      <text x="${sx(phone.matches ? 3 : 14)}" y="${sy(phone.matches ? 70 : 92)}" fill="#5bc0ff">critics liked it more ↖</text>
      <text x="${sx(98)}" y="${sy(8)}" text-anchor="end" fill="#ff4d5a">↘ we liked it more</text>
      <g data-step="1">${C.rated.map(f => `<circle class="dot" ${hov(f, `Us ${f.critic} · Rotten Tomatoes ${f.rt}%`)} cx="${pos[f.id].x}" cy="${pos[f.id].y}" r="7" fill="${f.gapRT >= 0 ? '#ff4d5a' : '#5bc0ff'}" fill-opacity=".85"></circle>`).join('')}</g>
      <g data-step="2">${labels.map(l => `<line x1="${l.px}" y1="${l.py}" x2="${l.x}" y2="${l.y - 6}" stroke="rgba(255,255,255,.3)"/><text class="lbl" x="${l.x + (l.left ? -4 : 4)}" y="${l.y}" text-anchor="${l.left ? 'end' : 'start'}">${esc(l.f.title)}</text>${svgPoster(l.f, l.px, l.py)}`).join('')}</g>
    </svg>
    <p class="lede" data-step="3">On average we score films <b>${C.avgOfficialPct.toFixed(0)}</b>. RT says <b>${C.avgRT.toFixed(0)}</b>, IMDb <b>${C.avgIMDbPct.toFixed(0)}</b>.
      We track IMDb ${Math.abs(C.corrIMDb) > Math.abs(C.corrRT) ? '<b>closer</b> than' : 'less closely than'} the critics (r = ${C.corrIMDb.toFixed(2)} vs ${C.corrRT.toFixed(2)}).</p>`);

  const cmpRows = films => films.map((f, i) => `
    <div class="cmp-row" data-step="${i + 1}">
      <div class="cmp-t">${pimg(f, 'pmd')}<div><h3>${fl(f)}</h3><div class="dim">${f.year} · ${esc(f.director)}</div></div></div>
      <div class="cmp-bars">
        <div style="--c:var(--tape);--w:${f.critic}%"><span>US</span><i></i><span>${f.critic}</span></div>
        <div style="--c:#ff4d5a;--w:${f.rt}%"><span>RT</span><i></i><span>${f.rt}</span></div>
        ${f.imdb != null ? `<div style="--c:#5bc0ff;--w:${f.imdb * 10}%"><span>IMDb</span><i></i><span>${f.imdb}</span></div>` : ''}
      </div>
    </div>`).join('');
  add('THE CRITICS', `<div class="kicker">Vindicated</div><h2>We were right</h2><p class="lede">Films we rated way above the critics.</p><div class="cmp">${cmpRows(C.weRight)}</div>`, '', { film: C.weRight[0] });
  add('THE CRITICS', `<div class="kicker">Humbled</div><h2>The critics were right</h2><p class="lede">Films the critics loved and we… did not.</p><div class="cmp">${cmpRows(C.criticsRight)}</div>`, '', { film: C.criticsRight[0] });
  }

  // ---- Us vs. Letterboxd (part of the critics reel; gets its own title card if there were no critic scores) ----
  const LB = S.lbx;
  if (LB) {
    if (!C) reel(n++, 'Us vs. the Internet', 'Our scores against everyone else on Letterboxd.', { film: LB.byGap[0], video: true });
    const g = LB.avgGap;
    const big = v => v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : v.toLocaleString();
    add('THE CRITICS', `
      <div class="kicker">Us vs. Letterboxd</div>
      <h2>Same app. Different planet?</h2>
      <div class="stats">
        <div class="stat" data-step="1"><div class="num ${g > 0 ? 'up' : 'down'}">${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(2)}★</div><div class="lbl">${g > 0 ? 'more generous' : 'harsher'} than the average Letterboxd user</div></div>
        <div class="stat" data-step="2"><div class="num">${LB.agree.length}<span class="dim" style="font-size:.5em">/${LB.films.length}</span></div><div class="lbl">films we scored within a quarter star of the crowd</div></div>
      </div>
      <p class="lede chips" data-step="3">${chip(LB.popular[0], `Most-rated film we watched: <b>${fl(LB.popular[0])}</b>, ${big(LB.popular[0].lbCount)} ratings.`)}
        ${chip(LB.popular[LB.popular.length - 1], `Least: <b>${fl(LB.popular[LB.popular.length - 1])}</b>. We are among just ${LB.popular[LB.popular.length - 1].lbCount.toLocaleString()} people who rated it.`)}</p>`, '', { film: LB.popular[0] });

    const gmax = Math.max(...LB.films.map(f => Math.abs(f.lbGap)), 0.5);
    const gapRows = (list, cls) => list.map((f, i) => `
      <div class="lbrow ${cls}" data-step="${i + 1}" style="--w:${(Math.abs(f.lbGap) / gmax) * 100}%">
        ${pimg(f, 'pxs')}<span class="t">${fl(f)}</span><span class="us">${f.official}★</span><div class="track"><i></i></div><span class="lb">${f.lbAvg.toFixed(2)}★</span>
        <b>${f.lbGap > 0 ? '+' : '−'}${Math.abs(f.lbGap).toFixed(1)}</b></div>`).join('');
    if (LB.hills.length) add('THE CRITICS', `
      <div class="kicker">Hills we will die on</div>
      <h2>We loved them. Letterboxd didn’t.</h2>
      <div class="lbhead"><span></span><span>US</span><span></span><span>LETTERBOXD</span><span></span></div>
      <div class="lbrows">${gapRows(LB.hills, 'up')}</div>
      <p class="lede" data-step="${LB.hills.length + 1}">Even allowing for our usual +${Math.max(g, 0).toFixed(1)}, these are the movies we’ll be defending in the replies.</p>`, '', { film: LB.hills[0] });
    if (LB.colder.length) add('THE CRITICS', `
      <div class="kicker">Cold-blooded</div>
      <h2>The internet liked them more.</h2>
      <div class="lbhead"><span></span><span>US</span><span></span><span>LETTERBOXD</span><span></span></div>
      <div class="lbrows">${gapRows(LB.colder, 'down')}</div>
      <p class="lede" data-step="${LB.colder.length + 1}">${LB.colder.some(f => f.year < 2000) ? 'Even the classics aren’t safe on this couch.' : 'The internet can keep these.'}</p>`, '', { film: LB.colder[0] });
  }

  // ---- Follow the money: TMDB budgets and worldwide box office ----
  const MO = S.money;
  if (MO) {
    const usd = v => v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(v < 1e7 && v % 1e6 ? 1 : 0)}M` : `$${Math.round(v / 1e3)}K`;
    const mult = m => (m >= 10 ? Math.round(m) : m.toFixed(m < 1 ? 2 : 1)) + '×';
    reel(n++, 'Follow the Money', `Hollywood spent ${usd(MO.totalBudget)} making our Friday nights. Was it worth it?`, { film: MO.priciest, video: true });

    const B = MO.bestReturn;
    add('THE MONEY', `
      <div class="kicker">The receipts</div>
      <h2>Our year, in dollars</h2>
      <div class="stats">
        <div class="stat" data-step="1"><div class="num">${usd(MO.totalBudget)}</div><div class="lbl">to make ${MO.funded.length} of our films</div></div>
        <div class="stat" data-step="2"><div class="num">${usd(MO.totalRevenue)}</div><div class="lbl">they made back worldwide</div></div>
        <div class="stat" data-step="3">${pimg(MO.priciest, 'pstat')}<div class="num">${usd(MO.priciest.budget)}</div><div class="lbl">priciest: ${esc(MO.priciest.title)}</div></div>
        <div class="stat" data-step="4">${pimg(MO.cheapest, 'pstat')}<div class="num">${usd(MO.cheapest.budget)}</div><div class="lbl">cheapest: ${esc(MO.cheapest.title)}</div></div>
      </div>
      ${B ? `<p class="lede chips" data-step="5">${chip(B, `Best investment: <b>${fl(B)}</b> turned ${usd(B.budget)} into ${usd(B.revenue)}. That’s <b class="up">${mult(B.multiple)}</b> its budget.`)}</p>` : ''}`, '', { film: B });

    // Budget (log scale) vs the night's score
    const W3 = phone.matches ? 600 : 900, H3 = phone.matches ? 600 : 470, P3 = 64;
    const lo = Math.log10(MO.cheapest.budget), hi = Math.log10(MO.priciest.budget);
    const bx = v => P3 + ((Math.log10(v) - lo) / (hi - lo || 1)) * (W3 - 2 * P3), by = v => H3 - P3 - ((v - 0.5) / 4.5) * (H3 - 2 * P3);
    const ticks = [1e5, 1e6, 1e7, 1e8, 1e9].filter(v => Math.log10(v) >= lo - 0.01 && Math.log10(v) <= hi + 0.01);
    const lab = [...new Set([MO.priciest, MO.cheapest, B, ...MO.bombsLoved.slice(0, 1)].filter(Boolean))];
    const mverdict = MO.corr > 0.25 ? 'Bigger budget, better night. We are easily bought.' : MO.corr < -0.25 ? 'The cheaper the movie, the more we loved it. Indie kings.' : 'Money can’t buy our stars. Budget had nothing to do with it.';
    add('THE MONEY', `
      <div class="kicker">Money can’t buy stars?</div>
      <h2>Budget vs. our score</h2>
      <svg class="scatter" viewBox="0 0 ${W3} ${H3}" role="img" aria-label="Budget vs official score">
        <line x1="${P3}" y1="${H3 - P3}" x2="${W3 - P3}" y2="${H3 - P3}" stroke="rgba(255,255,255,.3)"/>
        <line x1="${P3}" y1="${H3 - P3}" x2="${P3}" y2="${P3}" stroke="rgba(255,255,255,.3)"/>
        ${[1, 2, 3, 4, 5].map(v => `<text x="${P3 - 12}" y="${by(v) + 6}" text-anchor="end">${v}★</text>`).join('')}
        ${ticks.map(v => `<text x="${bx(v)}" y="${H3 - P3 + 26}" text-anchor="middle">${usd(v)}</text>`).join('')}
        <text x="${W3 / 2}" y="${H3 - 6}" text-anchor="middle">BUDGET (each step is 10× more)</text>
        <g data-step="1">${MO.funded.map(f => `<circle class="dot" ${hov(f, `Budget ${usd(f.budget)}`)} cx="${bx(f.budget)}" cy="${by(f.official)}" r="7" fill="#7cff6b" fill-opacity=".8"></circle>`).join('')}</g>
        <g data-step="2">${spread(lab.map(f => { const end = bx(f.budget) > W3 * 0.7 || !fitsRight(bx(f.budget), f.title, W3); return { f, end, x: bx(f.budget), y: by(f.official) + 6 }; })).map(({ f, end: right, y }) => { return `${svgPoster(f, bx(f.budget), by(f.official))}<text class="lbl" x="${bx(f.budget) + (right ? -24 : 24)}" y="${y}" text-anchor="${right ? 'end' : 'start'}">${esc(f.title)}</text>`; }).join('')}</g>
      </svg>
      <p class="lede" data-step="3"><b>${mverdict}</b> <span class="dim">(r = ${MO.corr.toFixed(2)})</span></p>`);

    const pricey = MO.perStar[0];
    const row = f => `<li>${pimg(f, 'pxs')}<span><b>${fl(f)}</b> <span class="dim">${usd(f.budget)} → ${usd(f.revenue)} (${mult(f.multiple)})</span> · ${f.official}★</span></li>`;
    add('THE MONEY', `
      <div class="kicker">Out of step with America</div>
      <h2>Bombs we loved, hits we hated</h2>
      <div class="cards2">
        <div class="card" data-step="1"><div class="kicker">💣 Flopped, but we loved it</div>
          ${MO.bombsLoved.length ? `<ul class="plain">${MO.bombsLoved.map(row).join('')}</ul>` : '<p class="dim">Nothing. Every film we liked made its money back.</p>'}</div>
        <div class="card" data-step="2"><div class="kicker">💰 Smash hit, we shrugged</div>
          ${MO.hitsHated.length ? `<ul class="plain">${MO.hitsHated.map(row).join('')}</ul>` : '<p class="dim">Nothing. America and us agree on the hits.</p>'}</div>
      </div>
      <p class="lede" data-step="3">Most expensive star: <b>${fl(pricey)}</b> cost ${usd(pricey.perStar)} per star we gave it.
        ${MO.fresh.length ? `<span class="dim">(${MO.fresh.map(f => esc(f.title)).join(', ')} ${MO.fresh.length > 1 ? 'are' : 'is'} still in theaters, so ${MO.fresh.length > 1 ? 'they’re' : 'it’s'} not judged yet.)</span>` : ''}</p>`, '', { film: MO.bombsLoved[0] || pricey });
  }

  // ---- Reel: the body count (outside data) ----
  const BC = S.body;
  if (BC) {
    reel(n++, 'The Body Count', 'Outside data: kill counts, jump scares, and the most important question in cinema.', { film: BC.deadliest[0], video: true });
    const mins = BC.everyMin;
    // Jump-scare slides need counts for a decent share of the films, or they'd mislead.
    const jumpsOK = BC.jumpiest.length >= Math.max(5, S.films.length / 3);
    add('BODY COUNT', `
      <div class="kicker">The carnage</div>
      <h2>Bodies on the floor</h2>
      <div class="stats">
        <div class="stat" data-step="1"><div class="num red">${BC.totalKills}</div><div class="lbl">on-screen kills</div></div>
        <div class="stat" data-step="2"><div class="num">${mins.toFixed(1)}<span class="dim">m</span></div><div class="lbl">someone died every ${mins.toFixed(1)} minutes</div></div>
        ${jumpsOK ? `<div class="stat" data-step="3"><div class="num">${BC.totalJumps}</div><div class="lbl">jump scares survived</div></div>
        <div class="stat" data-step="4"><div class="num">${BC.totalMajor}</div><div class="lbl">“major” ones (we screamed)</div></div>` : ''}
      </div>
      <p class="lede" data-step="${jumpsOK ? 5 : 3}">That’s <b>${BC.perHour.toFixed(1)} kills an hour</b>. ${BC.estimated ? `<span class="dim">(${BC.estimated} film${BC.estimated > 1 ? 's' : ''} had no published count, so we used the group’s estimate.)</span>` : ''}
        ${BC.counted < S.films.length || BC.minimums ? `<span class="dim">Counted for ${BC.counted} of ${S.films.length} films${BC.minimums ? `; ${BC.minimums} of those are minimums, so the real toll is higher` : ''}.</span>` : ''}</p>`, '', { film: BC.deadliest[0] });

    const top = BC.deadliest.slice(0, 8);
    const kmax = top[0].kills;
    add('BODY COUNT', `
      <div class="kicker">Countdown</div>
      <h2>The deadliest nights</h2>
      <div class="bars kills">${top.map((f, i) => `
        <div class="bar" data-step="${top.length - i}" style="--w:${(f.kills / kmax) * 100}%">
          <span class="withthumb">${pimg(f, 'pxs')}${i + 1}. ${fl(f)}${f.killSource === 'group estimate' ? '<sup class="dim">est</sup>' : ''}</span><div class="track"><div class="fill"></div></div><span class="val">${f.kills}</span></div>`).join('')}</div>
      <p class="lede" data-step="${top.length + 1}">Gentlest night: <b>${esc(BC.safest.title)}</b>, ${BC.safest.kills ? `with just ${BC.safest.kills} ${BC.safest.kills === 1 ? 'death' : 'deaths'}.` : 'with <b>zero</b> deaths. Somehow.'}</p>`);

    // Kills vs how much we liked it
    const W2 = phone.matches ? 600 : 900, H2 = phone.matches ? 600 : 470, P2 = 60;
    const kx = v => P2 + (v / (kmax * 1.05)) * (W2 - 2 * P2), ky = v => H2 - P2 - ((v - 0.5) / 4.5) * (H2 - 2 * P2);
    const best = [...S.films].sort((a, b) => b.recount - a.recount)[0];
    const lab = [...new Set([BC.deadliest[0], best, BC.safest])];
    const verdict = BC.corrKills > 0.25 ? 'More blood, more stars. Obviously.' : BC.corrKills < -0.25 ? 'The more people die, the less we like it. Soft.' : 'Basically no link. We judge the movie, not the mess.';
    add('BODY COUNT', `
      <div class="kicker">The big question</div>
      <h2>Does more blood make it better?</h2>
      <svg class="scatter" viewBox="0 0 ${W2} ${H2}" role="img" aria-label="Kills vs recount score">
        <line x1="${P2}" y1="${H2 - P2}" x2="${W2 - P2}" y2="${H2 - P2}" stroke="rgba(255,255,255,.3)"/>
        <line x1="${P2}" y1="${H2 - P2}" x2="${P2}" y2="${P2}" stroke="rgba(255,255,255,.3)"/>
        ${[1, 2, 3, 4, 5].map(v => `<text x="${P2 - 12}" y="${ky(v) + 6}" text-anchor="end">${v}★</text>`).join('')}
        ${(() => { const st = [5, 10, 20, 25, 50, 100].find(x => kmax / x <= 6) || 200; return Array.from({ length: Math.floor(kmax / st) + 1 }, (_, i) => i * st); })().map(v => `<text x="${kx(v)}" y="${H2 - P2 + 26}" text-anchor="middle">${v}</text>`).join('')}
        <text x="${W2 / 2}" y="${H2 - 6}" text-anchor="middle">KILLS</text>
        <text x="16" y="${H2 / 2}" text-anchor="middle" transform="rotate(-90 16 ${H2 / 2})">RECOUNT SCORE</text>
        <g data-step="1">${S.films.filter(f => typeof f.kills === 'number').map(f => `<circle class="dot" ${hov(f, `${f.kills} kills`)} cx="${kx(f.kills)}" cy="${ky(f.recount)}" r="7" fill="#ff2e3a" fill-opacity=".8"></circle>`).join('')}</g>
        <g data-step="2">${lab.map((f, i) => { const left = f.kills > kmax * 0.7 || !fitsRight(kx(f.kills), f.title, W2); return `${svgPoster(f, kx(f.kills), ky(f.recount))}<text class="lbl" x="${kx(f.kills) + (left ? -24 : 24)}" y="${ky(f.recount) + 6 + (i === 2 ? 18 : 0)}" text-anchor="${left ? 'end' : 'start'}">${esc(f.title)}</text>`; }).join('')}</g>
      </svg>
      <p class="lede" data-step="3"><b>${verdict}</b> <span class="dim">(r = ${BC.corrKills.toFixed(2)})</span></p>`);

    const jtop = BC.jumpiest.slice(0, 5);
    if (jumpsOK) {
    const jmax = jtop[0].jumps / jtop[0].runtime * 60;
    add('BODY COUNT', `
      <div class="kicker">Heart rate</div>
      <h2>Jumpiest films, per hour</h2>
      <div class="bars">${jtop.map((f, i) => { const ph = f.jumps / f.runtime * 60; return `
        <div class="bar" data-step="${jtop.length - i}" style="--w:${(ph / jmax) * 100}%"><span>${esc(f.title)}</span><div class="track"><div class="fill" style="background:var(--tape)"></div></div><span class="val">${ph.toFixed(1)}</span></div>`; }).join('')}</div>
      <p class="lede" data-step="${jtop.length + 1}">${BC.corrJumps < -0.2 ? 'More jump scares = lower scores. You’re not fooled by loud noises.' : BC.corrJumps > 0.2 ? 'More jump scares = higher scores. Cheap thrills, rich hearts.' : 'Jump scares didn’t move our scores either way.'} <span class="dim">(r = ${BC.corrJumps.toFixed(2)})</span></p>`);
    }

    if (BC.guessers.length) {
      const gl = BC.guessers;
      const gmax = gl[gl.length - 1].avgErr || 1;
      const wild = gl.map(g => ({ ...g.worst, member: g.member })).sort((a, b) => Math.abs(b.err) - Math.abs(a.err))[0];
      add('BODY COUNT', `
        <div class="kicker">The over/under</div>
        <h2>Who can count bodies?</h2>
        <p class="lede">Before the reveal, everyone guessed each film’s kill count. Average miss, best to worst:</p>
        <div class="leader">${gl.map((g, i) => `
          <div class="row" data-step="${i + 1}" style="--c:${g.member.color};--w:${(g.avgErr / gmax) * 100}%">
            <div class="name">${esc(g.member.name)}</div>
            <div><div class="track"><div class="fill">±${g.avgErr.toFixed(1)}</div></div>
            <div class="note">${g.bullseyes} bullseye${g.bullseyes === 1 ? '' : 's'} · tends to guess ${g.bias > 0.5 ? 'high (sees death everywhere)' : g.bias < -0.5 ? 'low (an optimist)' : 'about right'}</div></div>
          </div>`).join('')}</div>
        <p class="lede" data-step="${gl.length + 1}">Wildest guess: ${who(wild.member.id)} said <b>${wild.guess}</b> for <b>${esc(wild.film.title)}</b>. Real answer: ${wild.film.kills}.</p>`);
    }

    if (BC.dogKnown) {
      add('BODY COUNT', `
        <div class="center"><div class="kicker">The most important stat</div>
        <h2>Does the dog die?</h2>
        <div class="big" data-step="1">${BC.dogs.length}${BC.dogNo ? `<span class="dim" style="font-size:.4em"> / ${BC.dogKnown}</span>` : ''}</div>
        ${BC.dogNo ? '' : `<p class="lede" data-step="1">dog${BC.dogs.length === 1 ? '' : 's'} died on screen this year that we know of.</p>`}
        ${BC.dogs.length ? `<div data-step="2">${prow(BC.dogs, 'center rip')}</div>` : ''}
        <p class="lede" data-step="2">${BC.dogs.length ? `Rest in peace to the good boys of ${BC.dogs.map(f => `<b>${fl(f)}</b>`).join(', ')}.` : 'Every dog survived. A perfect year.'}</p>
        </div>`);
    }
  }

  // The Recount and The Boyz compare people's ballots, so they need at least two.
  const READY = S.members.length >= 2;
  const R = S.recount;
  if (!READY) {
    add('THE RECOUNT', `
      <div class="center"><div class="kicker">The recount</div>
      <h2>Waiting on ballots</h2>
      <div class="big">${S.members.length}<span class="dim" style="font-size:.4em"> / ${D.members.length}</span></div>
      <p class="lede">sealed so far. The Recount and The Boyz unlock once at least two ballots are in.</p></div>`, 'center', { wall: S.films });
  } else {
  // ---- Reel 3: the recount
  reel(n++, 'The Recount', `On the night, we voted together. This month, everyone re-scored every film <b>alone</b>. ${R.overturned.length} verdicts moved by half a star or more. Let’s see.`, { film: R.reveals[0], video: true });

  R.reveals.forEach((f, idx) => {
    let step = 0;
    // Each vote is a tape: a label in the voter's colour with their score, a sticker for how far it moved,
    // and a window onto the spools. Face down it's a sealed tape with their name on it.
    const shell = (label, cls = '') => `<div class="face vhs ${cls}"><div class="vhs-label">${label}</div><div class="vhs-window"><i class="spool full"></i><i class="spool"></i></div></div>`;
    const band = m => `<div class="vhs-band"><span>${esc(m.name)}</span><span class="vhs-brand">SB·120</span></div>`;
    const cards = D.members.map(m => {
      if (!(m.id in f.votes)) {
        return `<div class="vote absent" style="--c:${m.color}"><div class="flip"><div class="inner">
          ${shell(`${band(m)}<div class="score">—</div><div class="sticker same">${missLabel(m.id).toUpperCase()}</div>`)}
        </div></div><q class="none"></q></div>`;
      }
      const v = f.votes[m.id], d = v - f.official;
      step++;
      return `<div class="vote" style="--c:${m.color}">
        <div class="flip" data-step="${step}"><div class="inner">
          ${shell(`${band(m)}<div class="score">${v.toFixed(1)}</div><div class="sticker ${d >= 0.05 ? 'up' : d <= -0.05 ? 'down' : 'same'}">${d >= 0.05 ? '▲' + d.toFixed(1) : d <= -0.05 ? '▼' + Math.abs(d).toFixed(1) : 'SAME'}</div>`)}
          ${shell(`${band(m)}<div class="sealed">SEALED<small>Do not open before the recount</small></div>`, 'back')}
        </div></div>
        ${f.quotes[m.id] ? `<q>${esc(f.quotes[m.id])}</q>` : '<q class="none"></q>'}</div>`;
    }).join('');
    const kind = f.delta <= -0.5 ? ['VERDICT OVERTURNED', ''] : f.delta >= 0.5 ? ['UPGRADED ON APPEAL', 'rise'] : ['VERDICT UPHELD', 'upheld'];
    add('THE RECOUNT', `
      <div class="trial-head">
        <div class="cmp-t">${pimg(f, 'pmd')}<div><div class="kicker">The Spookyboyz v. · Case ${idx + 1} of ${R.reveals.length}</div><h2>${fl(f)}</h2><div class="meta">${filmMeta(f)}</div></div></div>
        <div class="verdict"><div class="lbl">ORIGINAL VERDICT</div><div class="v">${f.official.toFixed(1)} ${starsHtml(f.official)}</div></div>
      </div>
      <div class="votes">${cards}</div>
      <div class="outcome">
        <div class="newavg" data-step="${step + 1}">NEW SCORE ${f.recount.toFixed(2)} ${chg(f.delta, 2)}</div>
        <div class="stamp ${kind[1]}" data-step="${step + 2}">${kind[0]}</div>
      </div>`, '', { film: f });
  });

  if (R.remorse.delta < 0 || R.grower.delta > 0) add('THE RECOUNT', `
    <div class="kicker">Hindsight is 20/20</div>
    <h2>Biggest swings of the year</h2>
    <div class="cols">
      ${R.remorse.delta < 0 ? `<div class="card withp" data-step="1">${pimg(R.remorse, 'pcard')}<div class="kicker">Buyer’s remorse</div><h3>${fl(R.remorse)}</h3>
        <div class="big down">▼${Math.abs(R.remorse.delta).toFixed(1)}</div><div class="meta">${R.remorse.official.toFixed(1)} on the night → ${R.remorse.recount.toFixed(2)} now</div></div>` : ''}
      ${R.grower.delta > 0 ? `<div class="card withp" data-step="2">${pimg(R.grower, 'pcard')}<div class="kicker">The grower</div><h3>${fl(R.grower)}</h3>
        <div class="big up">▲${R.grower.delta.toFixed(1)}</div><div class="meta">${R.grower.official.toFixed(1)} on the night → ${R.grower.recount.toFixed(2)} now</div></div>` : ''}
    </div>`);

  // ---- Reel 4: the boyz
  const B = S.boyz;
  reel(n++, 'The Boyz', 'Every one of you has a type. The data knows what it is.', { wall: S.films });

  add('THE BOYZ', `
    <div class="kicker">Casting call</div>
    <h2>Who you are in the horror movie</h2>
    <div class="arch">${S.members.map((m, i) => `
      <div class="card" data-step="${i + 1}" style="--c:${m.color}">
        <div class="t">${m.archetype.title}</div><div class="n">${esc(m.name)}</div>
        <p>${m.archetype.blurb}</p><div class="s">${m.archetype.stat}</div>
      </div>`).join('')}</div>`);

  const gaps = B.pairs.map(p => p.gap);
  const gMin = Math.min(...gaps), gMax = Math.max(...gaps);
  const heat = g => { const t = (g - gMin) / (gMax - gMin || 1); return `rgba(${Math.round(60 + 195 * t)},${Math.round(200 - 160 * t)},${Math.round(90 - 40 * t)},${0.35 + 0.5 * t})`; };
  const soul = B.pairs[0], nem = B.pairs[B.pairs.length - 1];
  add('THE BOYZ', `
    <div class="kicker">Chemistry</div>
    <h2>Horror soulmates & nemeses</h2>
    <div class="cols">
      <table class="matrix" data-step="1"><tr><th></th>${S.members.map(m => `<th style="--c:${m.color}">${esc(m.name)}</th>`).join('')}</tr>
        ${S.members.map(a => `<tr><th style="--c:${a.color}">${esc(a.name)}</th>${S.members.map(b => {
          const g = B.gap[a.id][b.id];
          return g == null ? '<td class="self">·</td>' : `<td style="background:${heat(g)}" title="Avg gap ${g.toFixed(2)}★">${g.toFixed(2)}</td>`;
        }).join('')}</tr>`).join('')}
      </table>
      <div>
        <p class="dim">Average gap between two people’s scores on films they both saw. Lower = same brain.</p>
        ${B.pairs.length > 1 ? `<p class="pairline" data-step="2">💀 Soulmates: ${who(soul.a.id)} & ${who(soul.b.id)}, only <b>${soul.gap.toFixed(2)}★</b> apart</p>
        <p class="pairline" data-step="3">🔪 Nemeses: ${who(nem.a.id)} & ${who(nem.b.id)}, <b>${nem.gap.toFixed(2)}★</b> apart</p>`
        : `<p class="pairline" data-step="2">${soul.gap <= 0.6 ? '💀' : '🔪'} ${who(soul.a.id)} & ${who(soul.b.id)}: <b>${soul.gap.toFixed(2)}★</b> apart. ${soul.gap <= 0.6 ? 'Same brain.' : 'Different movies, apparently.'}</p>`}
      </div>
    </div>`);

  const dd = [...S.members].sort((a, b) => b.draggedDown.length - a.draggedDown.length);
  const ddMax = Math.max(1, dd[0].draggedDown.length);
  // Needs three voters on a film to single someone out; with fewer ballots everyone has a clean record, so skip it.
  if (dd[0].draggedDown.length) add('THE BOYZ', `
    <div class="kicker">Named and shamed</div>
    <h2>Who dragged it down</h2>
    <p class="lede">Times you were the lone lowest vote, a full star below everyone else.</p>
    <div class="leader">${[...dd].reverse().map((m, i) => `
      <div class="row" data-step="${i + 1}" style="--c:${m.color};--w:${(m.draggedDown.length / ddMax) * 100}%">
        <div class="name">${esc(m.name)}</div>
        <div><div class="track"><div class="fill">${m.draggedDown.length}</div></div>
        <div class="note">${m.draggedDown[0] ? `Worst offense: ${esc(m.draggedDown[0].film.title)}, gave it ${m.draggedDown[0].film.votes[m.id].toFixed(1)} while everyone else averaged ${(m.draggedDown[0].film.votes[m.id] + m.draggedDown[0].gap).toFixed(1)}` : 'Clean record.'}</div></div>
      </div>`).join('')}</div>`);

  const dr = [...S.members].sort((a, b) => a.drift - b.drift);
  const drMax = dr[dr.length - 1].drift || 1;
  add('THE BOYZ', `
    <div class="kicker">Flip-floppers</div>
    <h2>Stubbornest → flakiest</h2>
    <p class="lede">How far your recount scores drifted from the official verdicts.</p>
    <div class="leader">${dr.map((m, i) => `
      <div class="row" data-step="${i + 1}" style="--c:${m.color};--w:${(m.drift / drMax) * 100}%">
        <div class="name">${esc(m.name)}</div>
        <div><div class="track"><div class="fill">${m.drift.toFixed(2)}★</div></div>
        <div class="note">${i === 0 ? 'Stubbornest. Does not do takebacks.' : i === dr.length - 1 ? 'Flakiest. Changes their mind like a possessed weathervane.' : ''}</div></div>
      </div>`).join('')}</div>`);

  const pk = [...S.members].filter(m => m.picks.length).sort((a, b) => a.pickAvg - b.pickAvg);
  if (pk.length >= 2) add('THE BOYZ', `
    <div class="kicker">Programming director</div>
    <h2>Whose picks hit</h2>
    <p class="lede">Average recount score of the films each person chose.</p>
    <div class="leader">${pk.map((m, i) => `
      <div class="row" data-step="${i + 1}" style="--c:${m.color};--w:${(m.pickAvg / 5) * 100}%">
        <div class="name">${esc(m.name)}</div>
        <div><div class="track"><div class="fill">${m.pickAvg.toFixed(2)}★</div></div>
        <div class="note">${m.picks.length} picks · best: ${esc(m.bestPick.title)} (${m.bestPick.recount.toFixed(1)}) · worst: ${esc(m.worstPick.title)} (${m.worstPick.recount.toFixed(1)})</div></div>
      </div>`).join('')}</div>`);

  const votesLine = f => f.voters.map(id => `${who(id)} ${f.votes[id].toFixed(1)}`).join(' · ');
  add('THE BOYZ', `
    <div class="kicker">Superlatives</div>
    <h2>Agreement, or lack of it</h2>
    <div class="cols" style="grid-template-columns:repeat(3,1fr)">
      <div class="card withp" data-step="1">${pimg(B.divisive, 'pcard')}<div class="kicker">Most divisive</div><h3>${fl(B.divisive)}</h3><p class="meta">${votesLine(B.divisive)}</p></div>
      <div class="card withp" data-step="2">${pimg(B.banger, 'pcard')}<div class="kicker">Unanimous banger</div><h3>${fl(B.banger)}</h3><p class="meta">Nobody went below ${B.banger.min.toFixed(1)}. ${votesLine(B.banger)}</p></div>
      <div class="card withp" data-step="3">${pimg(B.dud, 'pcard')}<div class="kicker">Unanimous dud</div><h3>${fl(B.dud)}</h3><p class="meta">Nobody went above ${B.dud.max.toFixed(1)}. ${votesLine(B.dud)}</p></div>
    </div>`);

  // What everyone said, in summary.
  const saidBy = D.members.filter(m => (SAID.people || {})[m.id]);
  if (SAID.overall || saidBy.length) {
    add('THE BOYZ', `
      <div class="kicker">In their own words, more or less</div>
      <h2>What everyone said</h2>
      ${SAID.overall ? `<p class="lede wide">${esc(SAID.overall)}</p>` : ''}
      <div class="arch">${saidBy.map((m, i) => `<div class="card" data-step="${i + 1}" style="--c:${m.color}">
        <div class="t">${esc(m.name)}</div><p class="said">${esc(SAID.people[m.id])}</p></div>`).join('')}</div>`);
  }
  // Film by film, the most talked-about first. Every film's summary is also on its own page.
  const talked = S.films.filter(f => (SAID.films || {})[f.slug])
    .sort((a, b) => Object.values(b.quotes).filter(Boolean).length - Object.values(a.quotes).filter(Boolean).length || b.spread - a.spread).slice(0, 6);
  if (talked.length) {
    add('THE BOYZ', `
      <div class="kicker">Film by film</div>
      <h2>The word on the couch</h2>
      <div class="takes">${talked.map((f, i) => `<div class="take" data-step="${i + 1}" style="--c:var(--tape)">${pimg(f, 'pth')}
        <div><b>${fl(f)}</b><div class="said">${esc(SAID.films[f.slug])}</div></div></div>`).join('')}</div>`);
  }

  // Hot takes: ballot one-liners, spiciest first (furthest from the night's verdict).
  const takes = S.films.flatMap(f => Object.entries(f.quotes || {}).filter(([id, q]) => q && id in f.votes)
    .map(([id, q]) => ({ f, id, q, v: f.votes[id], spice: Math.abs(f.votes[id] - f.official) })))
    .sort((a, b) => b.spice - a.spice);
  if (takes.length) {
    const hot = takes.slice(0, 6);
    add('THE BOYZ', `
      <div class="kicker">Defend your score</div>
      <h2>Hot takes</h2>
      <div class="takes">${hot.map((t, i) => `
        <div class="take" data-step="${i + 1}" style="--c:${M(t.id) ? M(t.id).color : '#fff'}">
          ${pimg(t.f, 'pth')}
          <div><q>${esc(t.q)}</q>
          <div class="meta">${who(t.id)} on <b>${fl(t.f)}</b> · gave it ${t.v.toFixed(1)} ${chg(t.v - t.f.official)}</div></div>
        </div>`).join('')}</div>
      <p class="lede" data-step="${hot.length + 1}">Spiciest take of the year: ${who(hot[0].id)}, ${hot[0].spice.toFixed(1)} stars away from the room on <b>${esc(hot[0].f.title)}</b>.</p>`);
  }

  } // end READY

  // ---- Reel 5: the spookies
  if (S.awards.length) {
    reel(n++, 'The Spookies', 'Ballots were secret. Until now.', { wall: S.films });
    S.awards.forEach(a => {
      let step = 0;
      const isPerson = a.type === 'person';
      const cards = D.members.map(m => {
        const raw = a.ballots[m.id];
        if (!raw) return '';
        const t = isPerson ? (M(raw) ? M(raw).name : raw) : raw;
        step++;
        return `<div class="vote" style="--c:${m.color}"><div class="name">${esc(m.name)}</div>
          <div class="flip" data-step="${step}"><div class="inner"><div class="face"><div class="score">${esc(t).replace(/\//g, '/<wbr>')}</div></div><div class="face back">?</div></div></div></div>`;
      }).join('');
      const w = a.winners;
      const n = a.ranked[0][1].length;
      const head = `<div class="center"><div class="kicker">And the Spookie goes to…</div><h2>${esc(a.category)}</h2><p class="lede">${esc(a.blurb)}</p>${a.note ? `<p class="dim">${esc(a.note)}</p>` : ''}</div>
        <div class="ballots">${cards}</div>`;
      if (w.length > 1 && !isPerson) {
        // Nobody agreed: the jury is hung. Some awards then go to the recount score; the rest stay split.
        const run = a.runoff, films = w;
        add('THE SPOOKIES', `${head}
        <div class="hung"><div class="stamp" data-step="${step + 1}">${esc(a.tieStamp || 'HUNG JURY')}</div></div>
        <div class="runoff" data-step="${step + 2}"${!run && bySlug[films[0].slug] ? ` data-scene="${esc(films[0].slug)}"` : ''}>
          ${run ? `<div class="kicker">Tiebreaker: ${a.tiebreak} recount score wins</div>` : ''}
          <div class="ro-films">${films.map(f => `<div class="ro-film ${run && f === run.champ ? 'champ' : ''}">${pimg(f, 'pmd')}<div>${run ? `<b>${f.recount.toFixed(2)}★</b>` : ''}<span>${esc(f.title)}</span></div></div>`).join('')}</div>
          ${run ? '' : `<p class="lede">${esc(a.tieNote || 'The jury is hung.')}</p>`}
        </div>
        ${run ? `<div class="winner" data-step="${step + 3}" data-scene="${esc(run.champ.slug)}"><h2>🏆 ${esc(run.champ.title)}</h2></div>` : ''}`);
        return;
      }
      add('THE SPOOKIES', `${head}
        <div class="winner" data-step="${step + 1}"${(() => { const wf = !isPerson && w.map(x => S.films.find(f => f.title.toLowerCase() === String(x.title).toLowerCase())).find(Boolean); return wf ? ` data-scene="${esc(wf.slug)}"` : ''; })()}>${isPerson ? '' : prow(w.map(x => S.films.find(f => f.title.toLowerCase() === String(x.title).toLowerCase())).filter(Boolean), 'center')}<div class="trophy">${isPerson ? '🍅' : '🏆'}</div>
          <h2${w.length > 1 ? ' class="tie"' : ''}>${isPerson ? w.map(x => (x.member ? `<span style="color:${x.member.color}">${esc(x.title)}</span>` : esc(x.title))).join(' & ') : w.map(x => esc(x.title)).join(' & ')}</h2>
          <p class="dim">${w.length > 1 ? `A ${w.length === 2 ? '' : w.length === 3 ? 'three-way ' : `${w.length}-way `}tie · ${n} vote${n > 1 ? 's' : ''} each` : `${n} vote${n > 1 ? 's' : ''}`}</p></div>`);
    });
  }

  // ---- Final recount
  const top = Math.min(10, S.films.length);
  const offTop = R.officialRank.slice(0, top), recTop = R.recountRank.slice(0, top);
  add('THE FINAL RECOUNT', `
    <div class="kicker">The final recount</div>
    <h2>Top ${top}: then vs. now</h2>
    <div class="final">
      <div><h3 class="dim">On the night</h3><ol>${offTop.map((f, i) => `<li class="${i === 0 ? 'top' : ''}"><span class="pos">${i + 1}</span>${pimg(f, 'pxs')}<span class="t">${fl(f)}</span><span class="mv">${f.official.toFixed(1)}</span></li>`).join('')}</ol></div>
      <div><h3 class="red">After the recount</h3><ol>${recTop.map((f, i) => {
        const mv = f.officialPos - f.recountPos;
        const mvs = mv > 0 ? `<span class="up">▲${mv}</span>` : mv < 0 ? `<span class="down">▼${-mv}</span>` : '<span class="dim">＝</span>';
        return `<li class="${i === 0 ? 'top' : ''}" data-step="${top - i}"><span class="pos">${i + 1}</span>${pimg(f, 'pxs')}<span class="t">${fl(f)}</span><span class="mv">${f.recount.toFixed(2)} ${f.officialPos > top ? '<span class="gold">NEW</span>' : mvs}</span></li>`;
      }).join('')}</ol></div>
    </div>`);

  // Feature presentation: the year's top film, logo, then its trailer with sound.
  const fy = R.recountRank[0];
  if (fy) {
    const tied = (READY ? R.recountRank.filter(f => f !== fy && f.recount === fy.recount) : R.officialRank.filter(f => f !== fy && f.official === fy.official));
    add('FEATURE PRESENTATION', `
      <div class="fy">
        <div class="kicker">${READY ? 'After the recount, your film of the year' : 'The feature presentation: the top of the pile'}</div>
        ${fy.logo ? `<img class="fy-logo" src="${esc(fy.logo)}" alt="${esc(fy.title)}">` : `<h2 class="chroma">${esc(fy.title)}</h2>`}
        <p class="lede">${fl(fy)} · ${fy.year} · ${esc(fy.director)} · <b>${(READY ? fy.recount : fy.official).toFixed(READY ? 2 : 1)}★</b>
          ${tied.length ? `<span class="dim">(tied with ${tied.map(f => esc(f.title)).join(', ')})</span>` : ''}</p>
        ${tv(fy, 1) || `<div data-step="1">${pimg(fy, 'pbig')}</div>`}
        ${touch ? '' : '<p class="dim small" data-step="1">Press T on any slide to play that film’s trailer.</p>'}
      </div>`, 'center', { film: fy });
  }

  // End
  add('', `
    <div class="title-card">
      <div class="kicker">End of tape</div>
      <h1 class="chroma">Be Kind,<br>Rewind</h1>
      <p class="lede">See you next Friday. Same couch. New nightmare.</p>
      ${S.films.some(f => f.tmdbId) ? '<p class="dim small">Film data and artwork from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>' : ''}
      <div class="btnrow"><button class="btn" data-act="court">⚖ Open the Courtroom</button><button class="btn" data-act="rewind">⏪ Rewind</button></div>
      <div class="btnrow share"><span class="dim">Wrapped cards for the group chat:</span>
        <button class="btn small" data-act="card" data-who="">📸 Group</button>
        ${S.members.filter(m => m.attended).map(m => `<button class="btn small" data-act="card" data-who="${esc(m.id)}" style="--c:${m.color}">📸 ${esc(m.name)}</button>`).join('')}</div>
    </div>`, 'center', { wall: S.films });

  // ---------- Sound (WebAudio, no files) ----------
  let ctx;
  let muted = (() => { try { return localStorage.getItem('spookyboyz-muted') === '1'; } catch { return false; } })();
  const audio = () => (ctx = ctx || new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, dur, type = 'square', vol = 0.06, slideTo, delay = 0) {
    if (muted) return;
    const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  // A short horror-synth stinger: low drone, a minor arpeggio through a closing filter, and a sub hit.
  function sting() {
    if (muted) return;
    const a = audio(), t = a.currentTime, f = a.createBiquadFilter(), g = a.createGain();
    f.type = 'lowpass'; f.Q.value = 8; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(300, t + 2.2);
    g.gain.value = 0.5; f.connect(g).connect(a.destination);
    const note = (hz, at, dur, type = 'sawtooth', vol = 0.06) => {
      [0, 7].forEach(cents => {
        const o = a.createOscillator(), og = a.createGain();
        o.type = type; o.frequency.value = hz; o.detune.value = cents;
        og.gain.setValueAtTime(0.0001, t + at); og.gain.exponentialRampToValueAtTime(vol, t + at + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        o.connect(og).connect(f); o.start(t + at); o.stop(t + at + dur + 0.05);
      });
    };
    note(55, 0, 2.4, 'sawtooth', 0.09);                      // A1 drone
    [220, 261.6, 329.6, 415.3].forEach((hz, i) => note(hz, 0.12 + i * 0.16, 0.9)); // A C E G#: minor with a sour top
    tone(60, 0.6, 'sine', 0.5, 30);                          // sub hit
    noise(0.35, 0.12, 900);
  }
  function noise(dur, vol = 0.15, freq = 800) {
    if (muted) return;
    const a = audio(), n = a.sampleRate * dur, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start();
  }
  const sfx = {
    clunk: () => { tone(110, 0.18, 'sine', 0.25, 50); noise(0.08, 0.12, 1200); },
    tick: () => tone(880, 0.05, 'square', 0.03),
    flip: () => tone(320, 0.12, 'triangle', 0.08, 720),
    stamp: () => { tone(70, 0.35, 'sine', 0.4, 35); noise(0.25, 0.3, 500); },
    sting,
    // Film-leader countdown: a soft tick each second, the classic 1 kHz pop on "2".
    leader: n => (n === 2 ? tone(1000, 0.09, 'sine', 0.25) : n > 0 ? tone(600, 0.04, 'square', 0.04) : null),
    objection: () => { [220, 277, 330].forEach(f => tone(f, 0.7, 'sawtooth', 0.07, f * 0.7)); noise(0.3, 0.2, 2000); },
  };

  // ---------- Presenter ----------
  const stage = $('#stage');
  let cur = 0, step = 0;
  const maxStep = () => Math.max(0, ...[...stage.querySelectorAll('[data-step]')].map(e => +e.dataset.step));

  let slideCleanup = null;
  let hideHover = () => {};
  // Slides already watched open fully revealed when you jump back to them.
  // Slides already watched (so jumping back shows them whole). Storage can be off or full: then it just isn't remembered.
  const seen = new Set((() => { try { return JSON.parse(localStorage.getItem('spookyboyz-seen') || '[]'); } catch { return []; } })());
  function render(i, atEnd = false) {
    if (slideCleanup) { slideCleanup(); slideCleanup = null; }
    hideHover();
    cur = Math.max(0, Math.min(slides.length - 1, i));
    seen.add(cur);
    try { localStorage.setItem('spookyboyz-seen', JSON.stringify([...seen])); } catch {}
    const s = slides[cur];
    stage.innerHTML = `<div class="slide ${s.cls}">${s.html}</div>`;
    closeTrailer();
    setScene(sceneFor(cur), /\bcenter\b/.test(s.cls));
    step = atEnd && !s.rerun ? maxStep() : 0;
    stage.scrollTop = 0;
    applySteps(false);
    fit();
    $('#chapter').textContent = s.chapter ? `${s.chapter} · ` : '';
    $('#chapter').textContent += `CH ${String(cur + 1).padStart(2, '0')}/${slides.length}`;
    drawTrack();
    history.replaceState(null, '', `#${cur + 1}`);
  }
  // ---------- The deck: a film's trailer (muted, looping) over its drifting stills, behind every slide ----------
  // Each chapter has a film and its trailer keeps rolling across the chapter's slides; a slide with its own film
  // (a recount case, the feature) swaps in that one. Poster walls drift instead. The stills show at once and the
  // trailer fades in over them only once YouTube says it's playing, so there's never a black box or a loading spinner.
  const deck = $('#deck');
  const STILLS = window.STILLS || {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasTrailer = f => f && f.trailer && f.trailer.site === 'YouTube';
  let chapterFilm = null;
  function sceneFor(i) {
    if (i === 0) return { wall: S.films }; // the year's posters behind the tape; the countdown brings its own pictures
    const bg = slides[i].bg;
    if (bg && bg.wall) return { wall: bg.wall };
    if (bg && bg.film) return { film: bg.film };
    if (!chapterFilm) {
      // A chapter's film: the first film any of its slides uses; chapters without one get a well-liked film not used elsewhere.
      chapterFilm = {};
      groups.forEach(g => { const f = g.idx.map(j => slides[j].bg && slides[j].bg.film).find(Boolean); if (f) chapterFilm[g.name] = f; });
      const used = new Set(Object.values(chapterFilm));
      const spare = [...S.films].filter(f => hasTrailer(f) && !used.has(f)).sort((a, b) => (b.official || 0) - (a.official || 0));
      groups.forEach(g => { if (!chapterFilm[g.name]) chapterFilm[g.name] = spare.shift() || S.films[0]; });
    }
    return { film: chapterFilm[group[i]] };
  }
  let sceneKey = '', sceneFilm = null, stillTimer = null;
  function setScene(sc, centered) {
    deck.classList.toggle('centered', !!centered);
    const key = !sc ? 'none' : sc.wall ? 'wall' : sc.film ? sc.film.slug : 'none';
    sceneFilm = sc && sc.film || null;
    if (key === sceneKey) return;
    sceneKey = key;
    const old = [...deck.children];
    const el = document.createElement('div');
    el.className = 'scene';
    if (sc && sc.wall) {
      el.classList.add('wall');
      const posters = sc.wall.filter(f => f.poster);
      el.innerHTML = `<div class="pwall">${[...posters, ...posters, ...posters].map(f => `<img src="${esc(f.poster)}" alt="">`).join('')}</div>`;
    } else if (sc && sc.film) {
      const f = sc.film;
      const pics = [f.backdrop, ...(STILLS[f.slug] || [])].filter(Boolean);
      if (!pics.length && f.poster) pics.push(f.poster);
      el.innerHTML = `<div class="stills">${pics.map((p, k) => `<img src="${esc(p)}" alt="" class="${k ? '' : 'on'}" style="--kx:${k % 2 ? -3 : 3}%;--ky:${k % 3 - 1}%">`).join('')}</div>`;
      if (hasTrailer(f) && !calm) {
        // Start somewhere in the middle of the trailer, past the studio logos, and a different place for each film.
        const at = 12 + ([...f.slug].reduce((h, c) => h + c.charCodeAt(0), 0) % 40);
        const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(f.trailer.key)}?autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&rel=0&playsinline=1&loop=1&playlist=${encodeURIComponent(f.trailer.key)}&start=${at}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
        const fr = document.createElement('iframe');
        fr.startAt = at;
        fr.src = src; fr.tabIndex = -1; fr.title = ''; fr.allow = 'autoplay; encrypted-media';
        fr.addEventListener('load', () => fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: key, channel: 'widget' }), '*'));
        // Only start the trailer once this scene has stayed put for a moment (not while scrubbing past it).
        setTimeout(() => {
          if (!el.isConnected || sceneKey !== key) return;
          el.append(fr); // shown only once YouTube says it's playing; until then (or if it never does) the stills carry on
        }, 700);
      }
    }
    deck.append(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    setTimeout(() => old.forEach(o => o.remove()), 1200);
    // Cross-fade the stills every few seconds while the trailer loads (and underneath it, in case it never does).
    clearInterval(stillTimer);
    const imgs = [...el.querySelectorAll('.stills img')];
    if (imgs.length > 1 && !calm) {
      let k = 0;
      stillTimer = setInterval(() => { imgs[k].classList.remove('on'); k = (k + 1) % imgs.length; imgs[k].classList.add('on'); }, 6500);
    }
  }
  window.addEventListener('message', e => {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    const fr = [...deck.querySelectorAll('iframe')].find(x => x.contentWindow === e.source);
    // A trailer YouTube won't play here (age-restricted, embedding off, removed): drop it and keep the stills.
    if (d && d.event === 'onError') { if (fr) fr.remove(); return; }
    const state = d && (d.event === 'onStateChange' ? d.info : d.info && d.info.playerState);
    if (!fr || !d) return;
    // YouTube captions muted clips by itself (cc_load_policy=0 doesn't stop it), so switch its captions off once they load.
    if (state === 1 || d.event === 'apiInfoDelivery') tell(fr, 'unloadModule', 'captions');
    if (state === 1) showClip(fr); else if (typeof state === 'number') hideClip(fr);
    // Loop it ourselves just before the end: YouTube's own loop goes black, shows its buttons and starts from the logos.
    const info = d.info && typeof d.info === 'object' ? d.info : {};
    if (info.duration) fr.duration = info.duration;
    if (!fr.looping && fr.duration > fr.startAt + 15 && info.currentTime > fr.duration - 5) {
      fr.looping = true;
      hideClip(fr);
      setTimeout(() => { // once it has faded out
        if (!fr.isConnected) return;
        tell(fr, 'seekTo', fr.startAt, true);
        showClip(fr);
        setTimeout(() => { fr.looping = false; }, 3000); // ignore times reported from before the jump
      }, 1900);
    }
  });
  function tell(fr, func, ...args) { fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), '*'); }
  // YouTube flashes its own play/pause buttons for a few seconds whenever a clip starts or stalls, so the stills
  // stand in until it has been playing for a moment.
  function showClip(fr) {
    if (!fr.reveal) fr.reveal = setTimeout(() => fr.parentElement && fr.parentElement.classList.add('playing'), 3500);
  }
  function hideClip(fr) {
    clearTimeout(fr.reveal); fr.reveal = 0;
    fr.parentElement.classList.remove('playing');
  }

  // Jump straight to a slide: from the tracker, the chapter list or the keyboard.
  function jump(i) { render(i, seen.has(i)); }

  // ---------- Where am I: the tracker under the show, and the chapter list ----------
  // A reel's title card belongs to the chapter after it; the untitled slides are the opening and the end.
  const group = slides.map((s, i) => {
    if (/^REEL /.test(s.chapter)) { const n = slides.slice(i + 1).find(x => x.chapter && !/^REEL /.test(x.chapter)); return n ? n.chapter : s.chapter; }
    return s.chapter || (i < slides.length / 2 ? 'OPENING' : 'THE END');
  });
  const titleOf = (() => {
    const box = document.createElement('div');
    return slides.map(s => {
      box.innerHTML = s.html;
      box.querySelectorAll('br').forEach(b => b.replaceWith(' '));
      if (box.querySelector('.lc-num')) return 'Countdown';
      const h = box.querySelector('h2') || box.querySelector('h1') || box.querySelector('.kicker');
      return (h ? h.textContent : '').replace(/\s+/g, ' ').trim() || 'Untitled';
    });
  })();
  const track = $('#track');
  const groups = [...new Set(group)].map(name => ({ name, idx: group.flatMap((g, i) => g === name ? [i] : []) }));
  track.innerHTML = groups.map(g => `<div class="tgroup" style="flex-grow:${g.idx.length}" data-name="${esc(g.name)}">${g.idx.map(i =>
    `<i data-i="${i}" title="${i + 1}. ${esc(titleOf[i])}"></i>`).join('')}</div>`).join('');
  const ticks = [...track.querySelectorAll('i')];
  function drawTrack() {
    ticks.forEach((t, i) => { t.className = i === cur ? 'now' : seen.has(i) ? 'seen' : ''; });
    track.setAttribute('aria-label', `Slide ${cur + 1} of ${slides.length}: ${titleOf[cur]}`);
  }
  // Tap a spot, or drag along the bar, to scrub through the show.
  const tickAt = x => {
    const best = ticks.reduce((b, t) => { const r = t.getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)); return d < b.d ? { d, t } : b; }, { d: Infinity });
    return best.t ? +best.t.dataset.i : cur;
  };
  let scrubbing = false;
  track.addEventListener('pointerdown', e => { scrubbing = true; track.setPointerCapture(e.pointerId); const i = tickAt(e.clientX); if (i !== cur) jump(i); });
  track.addEventListener('pointermove', e => { if (!scrubbing) return; const i = tickAt(e.clientX); if (i !== cur) jump(i); });
  ['pointerup', 'pointercancel'].forEach(ev => track.addEventListener(ev, () => { scrubbing = false; }));
  $('#navPrev').addEventListener('click', () => prev());
  $('#navNext').addEventListener('click', () => next());

  const menu = $('#menu');
  function openMenu(show = menu.hidden) {
    menu.hidden = !show;
    if (!show) return;
    hideHover();
    menu.innerHTML = `<div class="menu-head"><h2>Chapters</h2><button class="menu-close" type="button">✕ Back to the show</button></div>
      <div class="menu-body"><div class="menu-cols">${groups.map(g => `<section><h3>${esc(g.name)}</h3><ol>${g.idx.map(i =>
        `<li><button type="button" data-i="${i}" class="${i === cur ? 'now' : seen.has(i) ? 'seen' : ''}"><span>${String(i + 1).padStart(2, '0')}</span>${esc(titleOf[i])}</button></li>`).join('')}</ol></section>`).join('')}</div></div>`;
    const now = menu.querySelector('button.now');
    if (now) { now.scrollIntoView({ block: 'center' }); now.focus({ preventScroll: true }); } // arrow/Tab from where you are, Enter to jump
  }
  menu.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if (b) { openMenu(false); jump(+b.dataset.i); }
    else if (e.target.closest('.menu-close') || e.target === menu) openMenu(false);
  });
  $('#navMenu').addEventListener('click', () => openMenu());
  $('#chapter').addEventListener('click', () => openMenu());
  // Shrink a slide that is taller than the screen, so nothing is revealed below the bottom edge.
  function fit() {
    const sl = stage.querySelector('.slide');
    if (!sl) return;
    sl.style.zoom = '';
    if (phone.matches) return; // phones scroll
    // Measure the slide as it will finally sit: a stamp waiting to slam down is drawn 3× its size and would
    // otherwise make every recount slide shrink. Transitions stay off until the real transforms are back.
    sl.classList.add('measuring', 'notrans');
    const avail = stage.clientHeight - 24, h = sl.scrollHeight;
    sl.classList.remove('measuring'); void sl.offsetHeight; sl.classList.remove('notrans');
    if (h > avail) sl.style.zoom = String(Math.max(0.55, avail / h));
  }
  window.addEventListener('resize', fit);
  // The feature's logo sets the slide's height, and the first time it's still loading when the slide is measured.
  stage.addEventListener('load', e => { if (e.target.matches('.fy-logo')) fit(); }, true);
  // Phones: long slides scroll, so say so once everything on the slide is out and some of it is still below the fold.
  const more = $('#more');
  function moreCue() {
    more.hidden = !(phone.matches && step >= maxStep() && stage.scrollTop + stage.clientHeight < stage.scrollHeight - 40);
  }
  stage.addEventListener('scroll', moreCue, { passive: true });
  window.addEventListener('resize', moreCue);
  more.addEventListener('click', e => { e.stopPropagation(); stage.scrollBy({ top: stage.clientHeight * 0.7, behavior: 'smooth' }); });
  // Clicking a YouTube player moves keyboard focus into it, and then the arrow keys would drive YouTube
  // instead of the show. Take focus straight back (the click on the player still goes through).
  window.addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement && document.activeElement.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); }
  }, 0));
  // A revealed .tv starts its trailer (with sound: the key press counts as the user's go-ahead). Hiding it, or covering
  // the slide with the full-screen trailer, a film page or the Courtroom, stops it, so nothing plays out of sight.
  function syncTv() {
    const covered = !tvEl.hidden || !filmEl.hidden || !court.hidden;
    stage.querySelectorAll('.tv[data-yt]').forEach(e => {
      const want = e.classList.contains('on') && !covered, playing = e.querySelector('iframe');
      if (want && !playing) e.innerHTML = `<iframe src="${ytSrc(e.dataset.yt, true)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Trailer"></iframe>`;
      if (!want && playing) e.innerHTML = '';
    });
  }
  function applySteps(withSound) {
    let newest = null;
    stage.querySelectorAll('[data-step]').forEach(e => {
      const on = +e.dataset.step <= step;
      if (on && !e.classList.contains('on') && +e.dataset.step === step) newest = e;
      e.classList.toggle('on', on);
    });
    syncTv();
    hideHover();
    // A revealed [data-scene] (an award winner, say) swaps in that film's trailer; a playing trailer with sound quiets the deck.
    const sc = [...stage.querySelectorAll('[data-scene]')].filter(e => e.classList.contains('on') || !e.dataset.step).pop();
    setScene(sc ? { film: bySlug[sc.dataset.scene] } : sceneFor(cur), /\bcenter\b/.test(slides[cur].cls));
    deck.classList.toggle('hush', !!stage.querySelector('.tv.on'));
    if (slides[cur].onStep) slides[cur].onStep(step, withSound);
    if (withSound && newest && phone.matches) newest.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    requestAnimationFrame(moreCue);
    if (withSound && newest && !slides[cur].onStep) {
      if (newest.classList.contains('stamp')) { sfx.stamp(); shake(); }
      else if (newest.classList.contains('flip')) sfx.flip();
      else sfx.tick();
    }
  }
  // A step number with nothing on it would make a tap look dead, so stepping skips over any gaps.
  const hasStep = k => k === 0 || !!stage.querySelector(`[data-step="${k}"]`);
  function next() {
    if (step < maxStep()) { do step++; while (step < maxStep() && !hasStep(step)); applySteps(true); }
    else if (cur < slides.length - 1) { render(cur + 1); /^REEL /.test(slides[cur].chapter) ? sfx.sting() : sfx.clunk(); }
  }
  function prev() {
    if (step > 0) { do step--; while (step > 0 && !hasStep(step)); applySteps(false); }
    else if (cur > 0) render(cur - 1, true);
  }
  // T: play the current slide's film trailer full screen, with sound. T or Esc again closes it.
  const tvEl = document.createElement('div');
  tvEl.id = 'trailerbox'; tvEl.hidden = true;
  document.body.appendChild(tvEl);
  function closeTrailer() { tvEl.hidden = true; tvEl.innerHTML = ''; syncTv(); }
  function openTrailer(f) {
    if (!f || !f.trailer || f.trailer.site !== 'YouTube') return false;
    tvEl.innerHTML = `<div class="tb-head"><b>${esc(f.title)}</b> <span class="dim">· T or Esc to close</span></div><iframe src="${ytSrc(f.trailer.key, true)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="${esc(f.title)} trailer"></iframe>`;
    tvEl.hidden = false;
    syncTv();
    return true;
  }
  tvEl.addEventListener('click', closeTrailer);
  function shake() { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); }
  let objTimer;
  function objection() {
    const o = $('#objection');
    o.hidden = false; o.firstElementChild.style.animation = 'none'; void o.offsetWidth; o.firstElementChild.style.animation = '';
    sfx.objection(); shake();
    clearTimeout(objTimer); objTimer = setTimeout(() => (o.hidden = true), 1300);
  }

  // ---------- Courtroom ----------
  const court = $('#court');
  let sortKey = 'date', selected = null;
  const sorters = {
    date: (a, b) => a.date - b.date,
    official: (a, b) => b.official - a.official || b.recount - a.recount,
    recount: (a, b) => b.recount - a.recount,
    delta: (a, b) => Math.abs(b.delta) - Math.abs(a.delta),
    spread: (a, b) => b.spread - a.spread,
  };
  function renderCourt() {
    const rows = [...S.films].sort(sorters[sortKey]);
    selected = selected || rows[0];
    court.querySelector('.court-list').innerHTML = `<table>
      <tr><th>Film</th><th>Night</th><th class="num">Official</th><th class="num">Recount</th><th class="num">Δ</th><th>Votes</th></tr>
      ${rows.map(f => `<tr class="film ${f === selected ? 'sel' : ''}" data-id="${f.id}">
        <td><b>${esc(f.title)}</b> <span class="dim">${f.year}</span></td><td class="dim">${day(f.date)}</td>
        <td class="num">${f.official.toFixed(1)}</td><td class="num">${f.recount.toFixed(2)}</td><td class="num">${chg(f.delta)}</td>
        <td><div class="dots">${D.members.map(m => `<span title="${esc(m.name)}: ${m.id in f.votes ? f.votes[m.id] : missLabel(m.id)}" style="--c:${m.color};--o:${m.id in f.votes ? 0.25 + 0.75 * f.votes[m.id] / 5 : 0.08}"></span>`).join('')}</div></td></tr>`).join('')}
    </table>`;
    const f = selected;
    court.querySelector('.court-detail').innerHTML = `
      <div class="kicker">Exhibit ${f.id.slice(1)}</div><h2>${fl(f)}</h2>
      <p><a class="btn small" href="#film/${f.slug}">Open film page →</a></p>
      <p class="dim">${filmMeta(f)} · ${f.runtime} min · ${esc(f.subgenre)}</p>
      <div class="facts">
        <div><b>${f.official.toFixed(1)}</b><span>OFFICIAL</span></div>
        <div><b>${f.recount.toFixed(2)}</b><span>RECOUNT ${chg(f.delta)}</span></div>
        <div><b>#${f.recountPos}</b><span>RANK (was #${f.officialPos})</span></div>
        ${f.rt != null ? `<div><b>${f.rt}%</b><span>ROTTEN TOMATOES</span></div>` : ''}
        ${f.imdb != null ? `<div><b>${f.imdb}</b><span>IMDb</span></div>` : ''}
        <div><b>±${f.spread.toFixed(2)}</b><span>SPREAD</span></div>
        ${typeof f.kills === 'number' ? `<div><b>${f.kills}</b><span>KILLS${f.killSource === 'group estimate' ? ' (EST)' : ''}</span></div>` : ''}
        ${typeof f.jumps === 'number' ? `<div><b>${f.jumps}</b><span>JUMP SCARES</span></div>` : ''}
        ${typeof f.dog === 'boolean' ? `<div><b>${f.dog ? '🐕💀' : '🐕👍'}</b><span>${f.dog ? 'DOG DIES' : 'DOG LIVES'}</span></div>` : ''}
      </div>
      <div class="kicker">The votes <span class="dim">(white line = official)</span></div>
      ${D.members.map(m => m.id in f.votes
        ? `<div class="vrow" style="--c:${m.color}"><span class="who">${esc(m.name)}</span><div class="track" style="--x:${f.official * 20}%"><i style="width:${f.votes[m.id] * 20}%"></i><b></b></div><span class="num">${f.votes[m.id].toFixed(1)}</span></div>`
        : `<div class="vrow" style="--c:${m.color}"><span class="who">${esc(m.name)}</span><span class="dim">${missLabel(m.id)}</span><span></span></div>`).join('')}
      <div class="quotes">${Object.entries(f.quotes).map(([id, q]) => `<div>${who(id)}: <q>${esc(q)}</q></div>`).join('') || '<div class="dim">No statements entered into the record.</div>'}</div>`;
  }
  function toggleCourt(show = court.hidden) {
    court.hidden = !show;
    syncTv();
    if (show) renderCourt();
  }
  court.addEventListener('click', e => {
    const b = e.target.closest('[data-sort]');
    if (b) {
      sortKey = b.dataset.sort;
      selected = null; // jump to the top of the new order
      court.querySelectorAll('[data-sort]').forEach(x => x.classList.toggle('active', x === b));
      renderCourt();
    }
    const r = e.target.closest('tr.film');
    if (r) {
      const f = S.films.find(x => x.id === r.dataset.id);
      if (e.detail > 1) { location.hash = `#film/${f.slug}`; return; } // double-click opens the page
      selected = f; renderCourt();
    }
    if (e.target.closest('.court-close')) toggleCourt(false);
  });

  // ---------- Film pages (#film/<slug>) ----------
  const filmEl = $('#film');
  let filmCur = null, filmFromApp = false;
  const attr = u => esc(String(u));

  function posterHtml(f) {
    if (f.poster) return `<img class="poster" src="${attr(f.poster)}" alt="${esc(f.title)} poster">`;
    // Placeholder: a home-made VHS sleeve until TMDB art is in.
    return `<div class="poster ph" style="--h:${hue(f.title)}"><span class="ph-label">${S.sample ? 'SAMPLE' : 'NO POSTER'}</span>
      <span class="ph-title">${esc(f.title)}</span><span class="ph-year">${f.year}</span><span class="ph-stripe"></span></div>`;
  }
  function trailerHtml(f) {
    const t = f.trailer;
    if (t && t.site === 'YouTube' && t.key) {
      return `<div class="trailer"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(t.key)}?rel=0" title="${esc(t.name || f.title + ' trailer')}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
    }
    return `<div class="trailer nosignal"><div><div class="ns-big">NO SIGNAL</div><div class="ns-small">${S.sample ? 'The trailer will load from TMDB once the real data is in.' : 'No trailer for this one. You had to be there.'}</div></div></div>`;
  }
  const scoreBar = (label, val, max, shown, c) => val == null ? '' :
    `<div class="sbar" style="--c:${c};--w:${(val / max) * 100}%"><span>${label}</span><div class="track"><i></i></div><b>${shown}</b></div>`;

  function filmHtml(f) {
    const i = S.films.indexOf(f), prev = S.films[i - 1], next = S.films[i + 1];
    const kind = f.delta <= -0.5 ? ['OVERTURNED', ''] : f.delta >= 0.5 ? ['UPGRADED', 'rise'] : ['UPHELD', 'upheld'];
    const links = [
      f.letterboxd && `<a href="${attr(f.letterboxd)}" target="_blank" rel="noopener">Letterboxd</a>`,
      f.imdbId && `<a href="https://www.imdb.com/title/${attr(f.imdbId)}/" target="_blank" rel="noopener">IMDb</a>`,
      f.wikipedia && `<a href="${attr(f.wikipedia)}" target="_blank" rel="noopener">Wikipedia</a>`,
      f.tmdbId && `<a href="https://www.themoviedb.org/movie/${attr(f.tmdbId)}" target="_blank" rel="noopener">TMDB</a>`,
    ].filter(Boolean).join('');
    const votes = D.members.map(m => {
      if (!(m.id in f.votes)) return `<div class="vrow absent" style="--c:${m.color}"><span class="who">${esc(m.name)}</span><span class="dim">${missLabel(m.id)}</span><span></span></div>`;
      const v = f.votes[m.id];
      return `<div class="vrow" style="--c:${m.color}"><span class="who">${esc(m.name)}</span>
        <div class="track" style="--x:${f.official * 20}%"><i style="width:${v * 20}%"></i><b></b></div>
        <span class="num">${v.toFixed(1)} ${chg(v - f.official)}</span></div>
        ${f.quotes[m.id] ? `<div class="vquote"><q>${esc(f.quotes[m.id])}</q></div>` : ''}`;
    }).join('');
    const guesses = f.killGuesses && typeof f.kills === 'number' ? Object.entries(f.killGuesses)
      .map(([id, g]) => ({ id, g, err: Math.abs(g - f.kills) })).sort((a, b) => a.err - b.err) : [];
    const cast = (f.cast || []).slice(0, 6);
    return `
      <div class="film-hero" style="--h:${hue(f.title)};${f.backdrop ? `--bd:${cssUrl(f.backdrop)}` : ''}">
        <nav class="film-nav">
          <button class="film-back" title="Back (Esc)">← Back</button>
          <span class="dim">TAPE ${String(i + 1).padStart(2, '0')} / ${S.films.length}</span>
          <span class="spacer"></span>
          ${prev ? `<a href="#film/${prev.slug}" class="film-step" data-replace>◀ ${esc(prev.title)}</a>` : ''}
          ${next ? `<a href="#film/${next.slug}" class="film-step" data-replace>${esc(next.title)} ▶</a>` : ''}
        </nav>
        <div class="film-head">
          ${posterHtml(f)}
          <div class="film-titles">
            <div class="kicker">${esc(f.subgenre)} · watched ${day(f.date)}${pickedBy(f)}</div>
            ${f.logo ? `<img class="film-logo" src="${attr(f.logo)}" alt="${esc(f.title)}">` : `<h1 class="chroma">${esc(f.title)}</h1>`}
            <div class="film-meta">${f.year} · ${esc(f.director)} · ${f.runtime} min</div>
            <div class="film-verdict">
              <div><div class="lbl">ON THE NIGHT</div><div class="v">${f.official.toFixed(1)} ${starsHtml(f.official)}</div></div>
              <div><div class="lbl">THE RECOUNT</div><div class="v">${f.recount.toFixed(2)} ${chg(f.delta, 2)}</div></div>
              <div class="stamp on mini ${kind[1]}">${kind[0]}</div>
            </div>
            ${links ? `<div class="film-links">${links}</div>` : ''}
          </div>
        </div>
      </div>
      <div class="film-body">
        <div class="film-main">
          ${trailerHtml(f)}
          <section class="card"><div class="kicker">The votes <span class="dim">(white line = the night's verdict)</span></div>${votes}</section>
        </div>
        <aside class="film-side">
          <section class="card"><div class="kicker">Us vs. the world</div>
            ${scoreBar('Us', f.recount, 5, f.recount.toFixed(2) + '★', 'var(--tape)')}
            ${scoreBar('Letterboxd', f.lbAvg, 5, f.lbAvg != null ? f.lbAvg.toFixed(2) + '★' : '', '#ff8000')}
            ${scoreBar('RT', f.rt, 100, f.rt + '%', '#ff4d5a')}
            ${scoreBar('IMDb', f.imdb, 10, f.imdb, '#5bc0ff')}
            ${scoreBar('Metacritic', f.metacritic, 100, f.metacritic, '#7cff6b')}
            <p class="dim small">Ranked #${f.recountPos} of ${S.films.length} after the recount (was #${f.officialPos}). Vote spread ±${f.spread.toFixed(2)}.</p>
          </section>
          ${Object.values(f.quotes || {}).some(Boolean) ? `<section class="card takecard"><div class="kicker">Hot takes</div>
            ${(SAID.films || {})[f.slug] ? `<p class="said">${esc(SAID.films[f.slug])}</p>` : ''}
            ${Object.entries(f.quotes).filter(([, q]) => q).map(([id, q]) => `<div><q>${esc(q)}</q><div class="dim small">${who(id)}${id in f.votes ? `, ${f.votes[id].toFixed(1)}★` : ''}</div></div>`).join('')}</section>` : ''}
          ${typeof f.kills === 'number' ? `<section class="card"><div class="kicker">Body count</div>
            <div class="film-facts">
              <div><b class="red">${f.kills}</b><span>KILLS${f.killSource === 'group estimate' ? ' (EST)' : ''}</span></div>
              ${typeof f.jumps === 'number' ? `<div><b>${f.jumps}</b><span>JUMP SCARES</span></div>` : ''}
              ${typeof f.majorJumps === 'number' ? `<div><b>${f.majorJumps}</b><span>MAJOR</span></div>` : ''}
              ${typeof f.dog === 'boolean' ? `<div><b>${f.dog ? '🐕💀' : '🐕👍'}</b><span>${f.dog ? 'DOG DIES' : 'DOG LIVES'}</span></div>` : ''}
            </div>
            ${f.killSource ? `<p class="dim small">Kill count source: ${esc(f.killSource)}</p>` : ''}
            ${guesses.length ? `<div class="guesses"><div class="lbl">THE OVER/UNDER</div>${guesses.map((g, k) => `<div>${who(g.id)} guessed <b>${g.g}</b> <span class="dim">(${g.err === 0 ? 'bullseye 🎯' : k === 0 ? `closest, off by ${g.err}` : `off by ${g.err}`})</span></div>`).join('')}</div>` : ''}
          </section>` : ''}
          ${cast.length ? `<section class="card"><div class="kicker">Starring</div><div class="cast">${cast.map(c => `<div>${c.profile ? `<img src="${attr(c.profile)}" alt="">` : '<span class="nohead"></span>'}<b>${esc(c.name)}</b><span class="dim">${esc(c.character || '')}</span></div>`).join('')}</div></section>` : ''}
        </aside>
      </div>
      <footer class="film-foot">${f.tmdbId ? 'This product uses the TMDB API but is not endorsed or certified by TMDB.' : 'Posters, backdrops, cast and trailers will come from TMDB.'} ${S.sample ? ' · SAMPLE DATA' : ''}</footer>`;
  }

  function showFilm(f) {
    filmCur = f;
    filmEl.innerHTML = filmHtml(f);
    filmEl.hidden = false;
    syncTv();
    filmEl.scrollTop = 0;
    document.title = `${f.title} · Spookyboyz Wrapped`;
  }
  function closeFilm() {
    if (filmFromApp) history.back();
    else location.hash = `#${cur + 1}`;
  }
  function route(fromApp) {
    const m = location.hash.match(/^#film\/(.+)$/);
    let slug = m && m[1];
    try { slug = m && decodeURIComponent(slug); } catch {} // a mangled link is just an unknown film
    const f = m && bySlug[slug];
    if (f) { if (fromApp && filmEl.hidden) filmFromApp = true; showFilm(f); return; }
    if (!filmEl.hidden) { filmEl.hidden = true; filmEl.innerHTML = ''; syncTv(); filmCur = null; filmFromApp = false; document.title = 'Spookyboyz Wrapped'; }
    const n = parseInt(location.hash.slice(1), 10);
    if (n && n - 1 !== cur) render(n - 1);
  }
  window.addEventListener('hashchange', () => route(true));
  filmEl.addEventListener('click', e => {
    if (e.target.closest('.film-back')) return closeFilm();
    const step = e.target.closest('a[data-replace]');
    if (step) { e.preventDefault(); location.replace(step.getAttribute('href')); } // prev/next don't pile up history
  });

  // ---------- Input ----------
  let tabbed = false; // focus was last moved with Tab, not the mouse
  document.addEventListener('pointerdown', () => { tabbed = false; }, true);
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'Tab') tabbed = true;
    if (!tvEl.hidden && k !== 'f' && k !== 'F') { // the full-screen trailer covers the show, so the show gets no other keys
      if (k === 't' || k === 'T' || k === 'Escape') closeTrailer();
      if (k === ' ' || k === 'Enter') e.preventDefault();
      return;
    }
    if (k === 'm' || k === 'M') return toggleMute();
    if (!cardEl.hidden) { if (k === 'Escape') closeCard(); return; }
    if (!menu.hidden) { if (k === 'Escape' || k === 'g' || k === 'G') openMenu(false); return; }
    if ((k === 'g' || k === 'G') && court.hidden && filmEl.hidden) return openMenu(true);
    if (k === 'o' || k === 'O') return objection();
    if (!filmEl.hidden) {
      const i = S.films.indexOf(filmCur);
      if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); closeFilm(); }
      else if (k === 'ArrowRight' && S.films[i + 1]) location.replace(`#film/${S.films[i + 1].slug}`);
      else if (k === 'ArrowLeft' && S.films[i - 1]) location.replace(`#film/${S.films[i - 1].slug}`);
      return;
    }
    if ((k === 't' || k === 'T') && court.hidden) {
      const s = slides[cur];
      if (!openTrailer(sceneFilm)) { const pl = stage.querySelector('.tv'); if (pl) { step = Math.max(step, +pl.dataset.step); applySteps(false); } }
      return;
    }
    if (k === 'c' || k === 'C') return toggleCourt();
    if (k === 'Escape' && !court.hidden) return toggleCourt(false);
    if (k === 'f' || k === 'F') return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    if (!court.hidden) {
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        const rows = [...S.films].sort(sorters[sortKey]);
        const i = rows.indexOf(selected) + (k === 'ArrowDown' ? 1 : -1);
        if (rows[i]) { selected = rows[i]; renderCourt(); court.querySelector('tr.sel')?.scrollIntoView({ block: 'nearest' }); }
        e.preventDefault();
      }
      return;
    }
    // Someone who tabbed to a button or link means to press it. (A clicked button keeps focus too, but then the keys drive the show.)
    if (tabbed && document.activeElement.matches(k === 'Enter' ? 'button, a' : k === ' ' ? 'button' : ':not(*)')) return;
    if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') jump(0);
    else if (k === 'End') jump(slides.length - 1);
  });
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('spookyboyz-muted', muted ? '1' : '0'); } catch {}
    showMute();
    document.querySelectorAll('.tv iframe, #trailerbox iframe').forEach(fr => tell(fr, muted ? 'mute' : 'unMute')); // trailers too
  }
  function showMute() { $('#muteTag').hidden = !muted; $('#soundBtn').textContent = muted ? '🔇' : '🔊'; }
  $('#soundBtn').addEventListener('click', toggleMute);
  showMute();
  stage.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'card') return void openCard(act.dataset.who);
      act.dataset.act === 'court' ? toggleCourt(true) : render(0); return;
    }
    if (e.target.closest('.lc-play')) return next(); // the opening's play button starts the countdown
    if (e.target.closest('a, button')) return;
    (e.clientX < window.innerWidth * 0.3 ? prev : next)();
  });

  let touch0 = null;
  stage.addEventListener('touchstart', e => { const t = e.touches[0]; touch0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: Date.now() } : null; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!touch0) return;
    const t = e.changedTouches[0], dx = t.clientX - touch0.x, dy = t.clientY - touch0.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - touch0.at < 800) { e.preventDefault(); (dx < 0 ? next : prev)(); }
    touch0 = null;
  });

  // ---------- Hover card: poster + recap for any [data-film] (look, don't click) ----------
  const card = document.createElement('div');
  card.id = 'hovercard'; card.hidden = true;
  document.body.appendChild(card);
  const filmFor = el => (+el.dataset.seen === S.year ? bySlug[el.dataset.film] : lastYearFilms[el.dataset.film]) || bySlug[el.dataset.film] || lastYearFilms[el.dataset.film];
  const anyFilm = slug => bySlug[slug] || lastYearFilms[slug];
  const personFor = id => S.degrees && S.degrees.people.find(c => String(c.id) === String(id));
  function personCard(el) {
    const c = personFor(el.dataset.person);
    if (!c) return false;
    const from = el.dataset.from, to = el.dataset.to;
    // In the chain, show the two films this person links first.
    const films = [...c.films].sort((a, b) => (b.slug === from || b.slug === to) - (a.slug === from || a.slug === to));
    const line = x => {
      const f = anyFilm(x.slug) || x.film;
      const role = x.role === 'Director' ? 'Directed' : x.role ? `Played <b>${esc(x.role.replace(/\s*\(voice\)/i, ' (voice)'))}</b> in` : 'In';
      const hl = x.slug === from || x.slug === to;
      return `<li class="${hl ? 'hl' : ''}">${f && f.poster ? `<img src="${esc(f.poster)}" alt="">` : ''}<span>${role} <i>${esc(f ? f.title : x.slug)}</i> <span class="dim">${x.seen === S.year ? 'this year' : x.seen}</span></span></li>`;
    };
    card.innerHTML = `${c.profile ? `<img class="hc-face" src="${esc(c.profile)}" alt="">` : ''}
      <div class="hc-body">
        <div class="hc-title">${esc(c.name)}</div>
        <div class="hc-meta">In ${c.films.length} of our films${from ? ` · links ${esc(anyFilm(from).title)} → ${esc(anyFilm(to).title)}` : ''}</div>
        <ul class="hc-roles">${films.slice(0, 7).map(line).join('')}</ul>
        ${films.length > 7 ? `<div class="dim">…and ${films.length - 7} more</div>` : ''}
      </div>`;
    return true;
  }
  function howCard(el) {
    const G = S.degrees, y = S.year, ly = G.lastYear;
    const base = `We pulled the top 20 billed actors and the directors of all <b>${G.scanned}</b> films we watched${ly ? ` in ${ly} and ${y}` : ''} from TMDB. Anyone credited in two or more of them is a <b>link</b>: <b>${G.people.length}</b> people tie together <b>${G.linkedFilms}</b> of our films.`;
    const text = el.dataset.how === 'faces'
      ? `${base}<br><br>Familiar faces skips franchise regulars (the ${G.regulars} people who only link a series to itself, like the Star Wars cast) and keeps the ${G.crossLinks} who connect different films, at least one of them from ${y}.`
      : `${base}<br><br>The chain is like Six Degrees of Kevin Bacon: start at one of ${y}’s films, hop to a shared actor or director, then to another film they’re in, and so on. We tried every pair of ${y} films and kept the one whose shortest route is the longest, so this is as far apart as two of our films get. Each arrow is one hop.`;
    card.innerHTML = `<div class="hc-body"><div class="hc-title">How six degrees works</div><p>${text}</p></div>`;
    return true;
  }
  function showCard(el, x, y) {
    if (el.dataset.person || el.dataset.how) {
      if (el.dataset.person ? personCard(el) : howCard(el)) { card.hidden = false; moveCard(x, y); }
      return;
    }
    const f = filmFor(el);
    if (!f) return;
    const watched = f.date instanceof Date ? day(f.date) : f.date ? day(new Date(f.date + 'T12:00:00')) : '';
    const score = typeof f.official === 'number' ? `${f.official.toFixed(1)}★ on the night` : '';
    card.innerHTML = `${f.poster ? `<img src="${esc(f.poster)}" alt="">` : ''}
      <div class="hc-body">
        <div class="hc-title">${esc(f.title)} <span class="dim">${f.year}</span></div>
        <div class="hc-meta">${[f.director && f.director !== 'Unknown' ? esc(f.director) : '', f.runtime ? `${f.runtime} min` : '', esc(f.subgenre || '')].filter(Boolean).join(' · ')}</div>
        ${f.tagline ? `<div class="hc-tag">“${esc(f.tagline)}”</div>` : ''}
        <p>${esc(f.recap || 'No recap on file. You had to be there.')}</p>
        <div class="hc-foot">${[watched && `Watched ${watched}`, score, el.dataset.note && esc(el.dataset.note)].filter(Boolean).join(' · ')}</div>
      </div>`;
    card.hidden = false;
    moveCard(x, y);
  }
  function moveCard(x, y) {
    const w = card.offsetWidth, h = card.offsetHeight, pad = 18;
    card.style.left = `${x + pad + w > innerWidth ? Math.max(8, x - pad - w) : x + pad}px`;
    card.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, y - h / 3))}px`;
  }
  let hovered = null;
  hideHover = () => { card.hidden = true; hovered = null; };
  if (!touch) document.addEventListener('mouseover', e => {
    let el = e.target.closest && e.target.closest('[data-film], [data-person], [data-how]');
    if (el && el.closest('[data-step]:not(.on)')) el = null; // not revealed yet: no peeking
    if (el && !menu.hidden) el = null;
    if (el === hovered) return;
    hovered = el;
    if (el) showCard(el, e.clientX, e.clientY); else card.hidden = true;
  });
  document.addEventListener('mousemove', e => { if (hovered && !card.hidden) moveCard(e.clientX, e.clientY); });
  document.addEventListener('keydown', () => { card.hidden = true; hovered = null; }, true);

  // ---------- Share cards: a 1080×1350 PNG per person (and one for the group) ----------
  const cardEl = document.createElement('div');
  cardEl.id = 'cardbox'; cardEl.hidden = true;
  document.body.appendChild(cardEl);
  function closeCard() { cardEl.hidden = true; cardEl.innerHTML = ''; }
  cardEl.addEventListener('click', e => { if (e.target === cardEl || e.target.closest('[data-close]')) closeCard(); });
  const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  async function drawCard(memberId) {
    await Promise.all(['80px Anton', '40px VT323', '600 30px Inter', '800 30px Inter'].map(f => document.fonts.load(f).catch(() => null)));
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const m = memberId ? S.members.find(x => x.id === memberId) : null;
    const accent = m ? m.color : '#ff2e3a';
    // background: dark, a scanline wash, an accent glow
    g.fillStyle = '#0b0710'; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * 0.8, 120, 50, W * 0.8, 120, 900);
    glow.addColorStop(0, accent + '55'); glow.addColorStop(1, 'transparent');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.025)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    const text = (t, x, y, font, color = '#f3ecdf', align = 'left', max) => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y, max); };
    const poster = async (f, x, y, w) => {
      const im = await loadImg(f && f.poster); const h = w * 1.5;
      if (im) g.drawImage(im, x, y, w, h); else { g.fillStyle = '#222'; g.fillRect(x, y, w, h); }
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    };
    text(`${S.group.toUpperCase()} WRAPPED ${S.year}`, 70, 110, '44px VT323', '#ffd23f');
    text(m ? m.name.toUpperCase() : 'THE GROUP', 70, 215, '120px Anton', accent, 'left', 940);
    if (m && m.archetype) text(m.archetype.title.toUpperCase(), 70, 285, '58px Anton', '#f3ecdf', 'left', 940);
    else text(`${S.films.length} FILMS. ${D.members.length} BOYZ.`, 70, 285, '58px Anton', '#f3ecdf', 'left', 940);
    const statsRow = (items, y) => items.forEach(([big, small], i) => {
      const x = 70 + i * 320;
      text(big, x, y, '96px Anton', '#f3ecdf'); text(small.toUpperCase(), x, y + 44, '34px VT323', '#a89fb0', 'left', 290);
    });
    if (m) {
      const mine = S.films.filter(f => m.id in f.votes);
      const ranked = [...mine].sort((a, b) => b.votes[m.id] - a.votes[m.id] || b.official - a.official);
      const top = ranked[0], low = ranked[ranked.length - 1];
      const pair = S.boyz && S.boyz.pairs.filter(p => p.a.id === m.id || p.b.id === m.id).sort((a, b) => a.gap - b.gap)[0];
      statsRow([[String(mine.length), 'films re-scored'], [`${m.avgVote.toFixed(2)}★`, 'average score'], [String(m.fives), 'perfect fives']], 430);
      text('YOUR #1', 70, 560, '40px VT323', '#ffd23f'); await poster(top, 70, 580, 300);
      text(top.title.toUpperCase(), 70, 1040, '44px Anton', '#f3ecdf', 'left', 300); text(`${top.votes[m.id].toFixed(1)}★`, 70, 1090, '44px VT323', accent);
      text('YOUR FLOOR', 560, 560, '40px VT323', '#ffd23f'); await poster(low, 560, 580, 300);
      text(low.title.toUpperCase(), 560, 1040, '44px Anton', '#f3ecdf', 'left', 450); text(`${low.votes[m.id].toFixed(1)}★`, 560, 1090, '44px VT323', accent);
      const other = pair ? (pair.a.id === m.id ? pair.b : pair.a) : null;
      text(other ? `HORROR SOULMATE: ${other.name.toUpperCase()}` : '', 70, 1190, '52px Anton', '#f3ecdf', 'left', 940);
      text(`Drifted ${m.drift.toFixed(2)}★ from the official verdicts`, 70, 1245, '600 32px Inter', '#a89fb0');
    } else {
      const Y = S.year_, fy = R.recountRank[0], bc = S.body && S.body.deadliest[0];
      const avg = S.films.reduce((t, f) => t + f.official, 0) / S.films.length;
      statsRow([[String(Y.nights), 'movie nights'], [`${Math.round(Y.minutes / 60)}h`, 'in the dark'], [`${avg.toFixed(2)}★`, 'average score']], 430);
      text(READY ? 'FILM OF THE YEAR' : 'TOP OF THE PILE', 70, 560, '40px VT323', '#ffd23f'); await poster(fy, 70, 580, 300);
      text(fy.title.toUpperCase(), 70, 1040, '44px Anton', '#f3ecdf', 'left', 300);
      if (bc) { text('DEADLIEST NIGHT', 560, 560, '40px VT323', '#ffd23f'); await poster(bc, 560, 580, 300); text(bc.title.toUpperCase(), 560, 1040, '44px Anton', '#f3ecdf', 'left', 450); text(`${bc.kills} bodies`, 560, 1090, '44px VT323', '#ff2e3a'); }
      // a strip of every poster along the bottom
      const strip = S.films.filter(f => f.poster).slice(0, 12);
      await Promise.all(strip.map((f, i) => poster(f, 70 + i * 79, 1150, 70)));
    }
    text('BE KIND, REWIND', W - 70, H - 30, '30px VT323', '#a89fb0', 'right');
    return c;
  }
  async function openCard(memberId) {
    cardEl.hidden = false;
    cardEl.innerHTML = '<div class="cb-inner"><div class="dim">Printing your card…</div></div>';
    const c = await drawCard(memberId);
    const name = `spookyboyz-${S.year}-${memberId || 'group'}.png`;
    const url = c.toDataURL('image/png');
    cardEl.innerHTML = `<div class="cb-inner"><img src="${url}" alt="Wrapped card">
      <div class="btnrow"><a class="btn" href="${url}" download="${name}">⬇ Download</a><button class="btn" data-share>📤 Share</button><button class="btn" data-close>✕ Close</button></div></div>`;
    const share = cardEl.querySelector('[data-share]');
    c.toBlob(blob => {
      const file = new File([blob], name, { type: 'image/png' });
      if (!(navigator.canShare && navigator.canShare({ files: [file] }))) { share.remove(); return; }
      share.addEventListener('click', () => navigator.share({ files: [file], title: `${S.group} Wrapped ${S.year}` }).catch(() => null));
    });
  }

  // ---------- Boot ----------
  if (S.sample) $('#sampleTag').hidden = false;
  const t0 = Date.now();
  setInterval(() => {
    const s = Math.floor((Date.now() - t0) / 1000);
    $('#timecode').textContent = `SP ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
  const bootHash = location.hash; // render() rewrites the hash, so read it first
  render((parseInt(bootHash.slice(1), 10) || 1) - 1);
  if (bootHash.startsWith('#film/')) { history.replaceState(null, '', bootHash); route(false); }
  // Console helpers for rehearsing: wrapped.go(12) or wrapped.go(12, true) to jump fully revealed.
  window.wrapped = { go: (n, revealed) => render(n - 1, revealed), next, prev, objection, film: slug => (location.hash = `#film/${slug}`), stats: S };
})();
