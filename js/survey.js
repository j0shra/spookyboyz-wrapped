// The Recount ballot: type your name, re-score every film alone, vote the Spookies, seal it.
// Answers autosave in this browser. "Seal my ballot" turns them into a short ballot code to text to whoever runs the show
// (or, if an endpoint is configured, sends them to a Google Sheet instead).
(() => {
  const S = window.SURVEY;
  const CFG = window.SURVEY_CONFIG || {};
  const app = document.getElementById('survey');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(iso.startsWith(S.year) ? {} : { year: 'numeric' }) });
  const stars = r => { const f = Math.floor(r + 1e-9); return '★'.repeat(f) + (r - f >= 0.5 - 1e-9 ? '½' : ''); };
  const hue = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  // extra.html sets SURVEY_ADDON: a short ballot for films added after people had sealed the full one.
  const ADDON = !!window.SURVEY_ADDON;
  const films = S.films.filter(f => !ADDON || f.addon).sort((a, b) => a.date.localeCompare(b.date));
  const norm = s => s.trim().toLowerCase();

  let me = null, ballot = null;
  const mainKey = id => `spookyboyz-ballot-${S.year}-${id}`;
  const storeKey = id => mainKey(id) + (ADDON ? '-extra' : '');
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const load = id => read(storeKey(id));
  function save() {
    ballot.updatedAt = new Date().toISOString();
    try { localStorage.setItem(storeKey(me.id), JSON.stringify(ballot)); } catch { /* private mode: still works, just no autosave */ }
    progress();
    const saved = app.querySelector('.sv-saved');
    if (saved) { saved.textContent = 'saved'; saved.classList.remove('flash'); void saved.offsetWidth; saved.classList.add('flash'); }
  }
  const entry = slug => (ballot.films[slug] = ballot.films[slug] || { seen: true, score: null, quote: '', killGuess: null });
  const isDone = slug => { const e = ballot.films[slug]; return !!e && (e.seen === false || typeof e.score === 'number'); };

  // ---------- Screen 1: who are you ----------
  function renderWho(msg = '') {
    me = null;
    app.innerHTML = `
      <section class="sv-who">
        <div class="kicker">${S.sample ? 'Sample data · ' : ''}Official ballot · ${esc(S.group)} ${S.year}</div>
        ${ADDON ? `<h1 class="chroma">Late tapes</h1>
        <p class="lede">Our year really started last December, so <b>${films.length} films</b> were missing from your ballot. Score them now, and tell us if they change your Spookies. Takes two minutes.</p>`
        : `<h1 class="chroma">The Recount</h1>
        <p class="lede">On the night, we voted together. Now you re-score every film <b>alone</b>. Nobody sees your votes until the show comes out.</p>`}
        <form class="sv-name" autocomplete="off">
          <label for="name">Type your name</label>
          <div class="row">
            <input id="name" name="name" list="members" placeholder="Your name" autofocus>
            <button class="btn" type="submit">Enter ►</button>
          </div>
          <datalist id="members">${S.members.map(m => `<option value="${esc(m.name)}">`).join('')}</datalist>
          <p class="sv-msg">${esc(msg)}</p>
        </form>
        ${ADDON ? '<p class="dim small">Haven’t sealed your main ballot yet? Skip this one: <a href="survey.html">the main ballot</a> has these films too.</p>' : ''}
      </section>`;
    app.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const typed = norm(app.querySelector('#name').value);
      if (!typed) return;
      const hit = S.members.find(m => norm(m.name) === typed || m.id === typed)
        || (S.members.filter(m => norm(m.name).startsWith(typed)).length === 1 ? S.members.find(m => norm(m.name).startsWith(typed)) : null);
      if (!hit) return renderWho(`“${app.querySelector('#name').value.trim()}” isn’t on the guest list. Use the name the group knows you by.`);
      me = hit;
      ballot = load(me.id) || { member: me.id, year: S.year, films: {}, awards: {} };
      renderBallot();
    });
  }

  // ---------- Screen 2: the ballot ----------
  function posterMini(f) {
    return f.poster
      ? `<img class="sv-poster" src="${esc(f.poster)}" alt="">`
      : `<div class="sv-poster ph" style="--h:${hue(f.title)}"><span>${esc(f.title)}</span></div>`;
  }
  function rater(f) {
    return `<div class="rate" role="group" aria-label="Your score for ${esc(f.title)}">
      ${[1, 2, 3, 4, 5].map(i => `<span class="star"><i class="fill"></i>
        <button type="button" class="half l" data-v="${i - 0.5}" aria-label="${i - 0.5} stars"></button>
        <button type="button" class="half r" data-v="${i}" aria-label="${i} stars"></button></span>`).join('')}
      <span class="rate-val"></span></div>`;
  }
  // "Jog my memory": a short recap, a Wikipedia link and the trailer, for films nobody remembers.
  function jog(f) {
    if (!f.recap && !f.wikipedia && !f.trailer) return '';
    const facts = [f.director && f.director !== 'Unknown' ? `Directed by ${esc(f.director)}` : '', f.runtime ? `${f.runtime} min` : ''].filter(Boolean).join(' · ');
    return `<details class="sv-jog"><summary>🧠 Jog my memory</summary>
      <div class="sv-jog-body">
        ${f.recap ? `<p class="sv-tldr"><b>TL;DR</b> ${esc(f.recap)}</p>` : ''}
        ${facts ? `<p class="dim">${facts}</p>` : ''}
        <div class="sv-jog-links">
          ${f.trailer ? `<button type="button" class="sv-btn sv-play" data-yt="${esc(f.trailer)}">▶ Play the trailer</button>
            <a href="https://www.youtube.com/watch?v=${encodeURIComponent(f.trailer)}" target="_blank" rel="noopener">Open on YouTube ↗</a>` : ''}
          ${f.wikipedia ? `<a href="${esc(f.wikipedia)}" target="_blank" rel="noopener">Wikipedia ↗ <span class="dim">(spoilers)</span></a>` : ''}
        </div>
        <div class="sv-trailer" hidden></div>
      </div></details>`;
  }
  function filmCard(f, i) {
    return `<article class="sv-film" id="film-${f.slug}" data-slug="${f.slug}">
      ${posterMini(f)}
      <div class="sv-fbody">
        <div class="sv-num">TAPE ${String(i + 1).padStart(2, '0')}</div>
        <h3>${esc(f.title)} <span class="dim">${f.year}</span></h3>
        <div class="sv-meta">Watched ${day(f.date)} · the night’s verdict <span class="stars">${stars(f.official)}</span> ${f.official.toFixed(1)}</div>
        ${jog(f)}
        <div class="sv-rate-row">${rater(f)}
          <label class="sv-skip"><input type="checkbox" class="seen-off"> Didn’t see it</label></div>
        <div class="sv-extra">
          <label>Defend your score <span class="dim">(optional, may be quoted in the show)</span>
            <input type="text" class="quote" maxlength="140" placeholder="One line. Make it count."></label>
          ${f.killCount === false ? '' : `<label class="kg">How many people die in it?
            <input type="number" class="kill" min="0" max="999" inputmode="numeric" placeholder="Guess"></label>`}
        </div>
      </div>
    </article>`;
  }
  function paint(card) {
    const e = ballot.films[card.dataset.slug] || {};
    const v = typeof e.score === 'number' ? e.score : 0;
    card.querySelectorAll('.star').forEach((s, i) => s.style.setProperty('--f', `${Math.max(0, Math.min(1, v - i)) * 100}%`));
    card.querySelector('.rate-val').textContent = v ? v.toFixed(1) : '';
    const skip = e.seen === false;
    card.classList.toggle('skipped', skip);
    card.classList.toggle('done', isDone(card.dataset.slug));
    card.querySelector('.seen-off').checked = skip;
    card.querySelector('.quote').value = e.quote || '';
    const kill = card.querySelector('.kill');
    if (kill) kill.value = typeof e.killGuess === 'number' ? e.killGuess : '';
  }
  function progress() {
    const n = films.filter(f => isDone(f.slug)).length;
    const bar = app.querySelector('.sv-progress');
    if (!bar) return;
    bar.querySelector('b').textContent = `${n} / ${films.length}`;
    bar.querySelector('i').style.width = `${(n / films.length) * 100}%`;
  }
  // On the add-on, leaving an award alone keeps the sealed pick. If this browser has the full ballot, say what that pick was.
  function blank(a, otherwise) {
    if (!ADDON) return otherwise;
    const pick = ((read(mainKey(me.id)) || {}).awards || {})[a.category];
    const was = pick && (a.type === 'person' ? S.members.find(m => m.id === pick)?.name : S.films.find(f => f.slug === pick)?.title);
    return was ? `Keep ${esc(was)}` : 'Keep my pick';
  }
  function renderBallot() {
    const done = !!ballot.submittedAt;
    scrollTo(0, 0);
    app.innerHTML = `
      <header class="sv-bar">
        <span class="who" style="--c:${me.color}">${esc(me.name)}</span>
        <div class="sv-progress"><div class="track"><i></i></div><b></b> <span class="dim">rated</span></div>
        <span class="sv-saved dim"></span>
        <button class="btn small sv-switch" type="button">Not ${esc(me.name)}?</button>
      </header>
      <section class="sv-intro">
        <div class="kicker">${ADDON ? 'Late tapes' : 'Official ballot'} · ${esc(S.group)} ${S.year}</div>
        <h1 class="chroma">${esc(me.name)}, ${ADDON ? `${films.length} more` : 'the floor is yours'}</h1>
        <p class="lede">${ADDON ? 'Everything you already sealed still counts. ' : ''}Score each film the way you feel about it <b>now</b>, in half stars. Skip any you missed.
          Your answers save on this device as you go, so you can stop and come back.${CFG.deadline ? ` Seal it by <b>${esc(CFG.deadline)}</b>.` : ''}</p>
        ${done ? `<p class="sv-note">You sealed a ballot on ${new Date(ballot.submittedAt).toLocaleString()}. Change anything and seal again: the latest one counts.</p>` : ''}
      </section>
      <section class="sv-films">${films.map(filmCard).join('')}</section>
      ${S.awards && S.awards.length ? `<section class="sv-awards">
        <div class="kicker">And now</div><h2>The Spookies</h2>
        <p class="lede">${ADDON ? 'Do any of these films change your picks? Only touch the awards you want to switch. The rest stay as you sealed them.' : 'One pick per award. Ballots are revealed one by one in the show.'}</p>
        ${S.awards.map((a, i) => `<label class="sv-award"><span><b>${esc(a.category)}</b><span class="dim">${esc(a.blurb)}</span>${a.note ? `<span class="sv-award-note">${esc(a.note)}</span>` : ''}</span>
          <select data-award="${esc(a.category)}">${a.type === 'person'
            ? `<option value="">${blank(a, 'Pick someone…')}</option>${S.members.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}`
            : `<option value="">${blank(a, 'Pick a film…')}</option>${[...films].filter(f => !(a.exclude || []).includes(f.slug)).sort((x, y) => x.title.localeCompare(y.title)).map(f => `<option value="${f.slug}">${esc(f.title)} (${f.year})</option>`).join('')}`}</select></label>`).join('')}
      </section>` : ''}
      <section class="sv-submit">
        <div class="sv-missing"></div>
        <button class="btn big sv-seal" type="button">Seal my ballot</button>
        <p class="sv-msg"></p>
      </section>`;

    app.querySelectorAll('.sv-film').forEach(paint);
    app.querySelectorAll('select[data-award]').forEach(s => (s.value = ballot.awards[s.dataset.award] || ''));
    progress(); missing();

    app.addEventListener('click', onClick);
    app.addEventListener('input', onInput);
    app.addEventListener('change', onInput);
    app.addEventListener('toggle', onToggle, true);
  }
  // Folding "Jog my memory" away stops its trailer, so it can't keep playing out of sight.
  function onToggle(e) {
    const d = e.target;
    if (!d.classList || !d.classList.contains('sv-jog') || d.open) return;
    const box = d.querySelector('.sv-trailer'), play = d.querySelector('.sv-play');
    if (box && !box.hidden) { box.hidden = true; box.innerHTML = ''; play.dataset.on = ''; play.textContent = '▶ Play the trailer'; }
  }
  function onClick(e) {
    if (e.target.closest('.sv-switch')) { teardown(); return renderWho(); }
    if (e.target.closest('.sv-seal')) return seal();
    const play = e.target.closest('.sv-play');
    if (play) {
      // Only one trailer plays at a time.
      document.querySelectorAll('.sv-trailer:not([hidden])').forEach(t => { t.hidden = true; t.innerHTML = ''; t.closest('.sv-jog').querySelector('.sv-play').textContent = '▶ Play the trailer'; });
      const box = play.closest('.sv-jog').querySelector('.sv-trailer');
      if (play.dataset.on === '1') { play.dataset.on = ''; return; }
      document.querySelectorAll('.sv-play').forEach(b => (b.dataset.on = ''));
      box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(play.dataset.yt)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Trailer"></iframe>`;
      box.hidden = false; play.dataset.on = '1'; play.textContent = '■ Stop the trailer';
      return;
    }
    const jump = e.target.closest('[data-jump]');
    if (jump) { document.getElementById(`film-${jump.dataset.jump}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const half = e.target.closest('.half');
    if (half) {
      const card = half.closest('.sv-film'), en = entry(card.dataset.slug), v = +half.dataset.v;
      en.score = en.score === v ? null : v; // click the same value again to clear it
      en.seen = true;
      paint(card); save(); missing();
    }
  }
  function onInput(e) {
    const card = e.target.closest('.sv-film');
    if (card) {
      const en = entry(card.dataset.slug);
      if (e.target.classList.contains('seen-off')) { en.seen = !e.target.checked; if (!en.seen) en.score = null; paint(card); missing(); }
      if (e.target.classList.contains('quote')) en.quote = e.target.value.slice(0, 140);
      if (e.target.classList.contains('kill')) { const n = parseInt(e.target.value, 10); en.killGuess = Number.isFinite(n) && n >= 0 ? n : null; }
      card.classList.toggle('done', isDone(card.dataset.slug));
      return save();
    }
    const sel = e.target.closest('select[data-award]');
    if (sel) { if (sel.value) ballot.awards[sel.dataset.award] = sel.value; else delete ballot.awards[sel.dataset.award]; save(); missing(); }
  }
  function teardown() { app.removeEventListener('click', onClick); app.removeEventListener('input', onInput); app.removeEventListener('change', onInput); app.removeEventListener('toggle', onToggle, true); }
  function missing() {
    const box = app.querySelector('.sv-missing');
    if (!box) return;
    const left = films.filter(f => !isDone(f.slug));
    const awardsLeft = ADDON ? [] : (S.awards || []).filter(a => !ballot.awards[a.category]);
    box.innerHTML = !left.length && !awardsLeft.length
      ? `<p class="up">${ADDON ? 'All scored. Switch any Spookies you want to, then seal it.' : 'Every film scored and every award picked. Seal it.'}</p>`
      : `<p>${left.length ? `Still to score: ${left.map(f => `<button type="button" class="chip" data-jump="${f.slug}">${esc(f.title)}</button>`).join(' ')}` : ''}
         ${awardsLeft.length ? `<br>Awards left: ${awardsLeft.map(a => esc(a.category)).join(', ')}` : ''}</p>`;
  }

  // ---------- Sealing ----------
  function download(payload) {
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `spookyboyz-ballot-${me.id}${ADDON ? '-extra' : ''}.json` });
    document.body.appendChild(a); a.click(); a.remove();
  }
  // A ballot code is the ballot as JSON, deflate-compressed and base64url-encoded, behind a recognisable prefix.
  // scripts/import_ballots.py finds these codes in any pasted text and unpacks them.
  async function ballotCode(payload) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let out = bytes, tag = 'SPOOKY0';
    if (window.CompressionStream) {
      out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      tag = 'SPOOKY1';
    }
    let bin = ''; out.forEach(b => { bin += String.fromCharCode(b); });
    return `${tag}.${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.END`;
  }
  async function seal() {
    const left = films.filter(f => !isDone(f.slug)).length;
    const awardsLeft = ADDON ? 0 : (S.awards || []).filter(a => !ballot.awards[a.category]).length;
    const gaps = [left && `scored ${left} film${left > 1 ? 's' : ''}`, awardsLeft && `picked ${awardsLeft} award${awardsLeft > 1 ? 's' : ''}`].filter(Boolean).join(' or ');
    if (gaps && !confirm(`You haven’t ${gaps}. Seal anyway? (You can seal again later.)`)) return;
    const btn = app.querySelector('.sv-seal'), msg = app.querySelector('.sv-submit .sv-msg');
    const payload = { ...ballot, member: me.id, name: me.name, ...(ADDON ? { addon: true } : {}), submittedAt: new Date().toISOString(), key: CFG.key || '' };
    btn.disabled = true; btn.textContent = 'Sealing…'; msg.textContent = '';
    if (!CFG.endpoint) {
      delete payload.key;
      try {
        return sealed(payload.submittedAt, { code: await ballotCode(payload), payload });
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Seal my ballot';
        msg.innerHTML = `Couldn’t make your code (${esc(err.message)}). Your answers are still saved here. <button type="button" class="chip dl">Download your ballot</button> and send the file instead.`;
        msg.querySelector('.dl').onclick = () => download(payload);
        return;
      }
    }
    try {
      // text/plain keeps this a "simple" request, so Google Apps Script accepts it without a CORS preflight.
      const r = await fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({ ok: r.ok }));
      if (!j.ok) throw new Error(j.error || `Server said ${r.status}`);
      sealed(payload.submittedAt);
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Seal my ballot';
      msg.innerHTML = `Couldn’t send it (${esc(err.message)}). Your answers are still saved here. Try again, or <button type="button" class="chip dl">download your ballot</button> and send the file to whoever runs the show.`;
      msg.querySelector('.dl').onclick = () => { delete payload.key; download(payload); };
    }
  }
  function sealed(at, send) {
    ballot.submittedAt = at; save(); teardown();
    scrollTo(0, 0);
    const to = esc(CFG.collector || 'whoever runs the show');
    const mine = CFG.collector && norm(CFG.collector) === norm(me.name);
    app.innerHTML = `
      <section class="sv-who">
        <div class="stamp on">BALLOT SEALED</div>
        ${send ? `
        ${mine ? `<h1 class="chroma" style="margin-top:2rem">Keep this code</h1>
        <p class="lede">This code <b>${ADDON ? 'adds to' : 'is'}</b> your ballot. You’re collecting them, so save it with the others (a note to yourself works) and import it with theirs.</p>` : `
        <h1 class="chroma" style="margin-top:2rem">Now send it to ${to}</h1>
        <p class="lede">This code <b>${ADDON ? 'adds to' : 'is'}</b> ${ADDON ? 'the ballot you already sealed' : 'your ballot'}. Copy it and text it to ${to}. Nobody else can read it, and nothing counts until ${to} gets it.</p>`}
        <textarea class="sv-code" readonly rows="5" aria-label="Your ballot code">${esc(send.code)}</textarea>
        <div class="btnrow">
          ${navigator.share ? '<button class="btn big" type="button" id="share">Send it ►</button>' : ''}
          <button class="btn${navigator.share ? '' : ' big'}" type="button" id="copy">Copy code</button>
        </div>
        <p class="sv-msg ok" id="copied"></p>
        <p class="dim small">Code won’t paste? <button type="button" class="chip" id="dl">Download it as a file</button> and send that instead.</p>
        ` : `
        <h1 class="chroma" style="margin-top:2rem">You’re all set</h1>
        <p class="lede">Your votes are in. Nobody sees them until the recount.</p>`}
        <p class="dim">Changed your mind? Come back and seal again: the latest ballot counts${send ? (mine ? ', so keep the new code' : ', so send the new code') : ''}.</p>
        <div class="btnrow"><button class="btn" type="button" id="again">Back to my ballot</button></div>
      </section>`;
    app.querySelector('#again').onclick = renderBallot;
    if (!send) return;
    const box = app.querySelector('.sv-code'), note = app.querySelector('#copied');
    box.onfocus = () => box.select();
    app.querySelector('#copy').onclick = async () => {
      try { await navigator.clipboard.writeText(send.code); } catch { box.focus(); box.select(); document.execCommand('copy'); }
      note.textContent = mine ? 'Copied. Paste it somewhere safe until you import.' : `Copied. Now paste it in a text to ${CFG.collector || 'whoever runs the show'}.`;
    };
    const sh = app.querySelector('#share');
    if (sh) sh.onclick = () => navigator.share({ text: `My Spookyboyz ${ADDON ? 'late tapes' : 'ballot'} (${me.name}):\n${send.code}` }).catch(() => {});
    app.querySelector('#dl').onclick = () => download(send.payload);
  }

  renderWho();
})();
