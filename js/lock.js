// Keeps the show sealed until show night, so nobody who finds the site from the ballot spoils it for themselves.
// Open the show once with ?unlock=<word> and this browser stays unlocked; ?lock locks it again.
// Only the word's SHA-256 is stored here, so reading this file doesn't reveal it. This is a curtain, not a vault:
// the files are still public on GitHub. It stops anyone wandering in, not anyone determined.
(async () => {
  // Show night: the show is out, so the plain link opens it for everyone. Set back to false to seal it again.
  const RELEASED = true;
  const KEY_HASH = '4306d72f91c245c87a0216644afaabc343400f46d4243998c70d964f611a6dbb';
  const STORE = 'spookyboyz-unlocked';
  const q = new URLSearchParams(location.search);
  const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
  const clean = () => history.replaceState(null, '', location.pathname + location.hash);

  // Storage can be switched off (some private modes): then the right link still opens the show for this visit.
  const store = { get: () => { try { return localStorage.getItem(STORE); } catch { return null; } },
    set: v => { try { v ? localStorage.setItem(STORE, v) : localStorage.removeItem(STORE); } catch {} } };
  let open = false;
  if (q.has('lock')) { store.set(null); clean(); }
  if (q.has('unlock')) {
    try { if (await sha(q.get('unlock').trim().toLowerCase()) === KEY_HASH) { open = true; store.set(KEY_HASH); } } catch { /* no crypto: stay locked */ }
    clean();
  }

  if (RELEASED || open || store.get() === KEY_HASH) {
    // Load the show's data and code only now, in order.
    for (const src of ['js/data.js', 'js/stills.js', 'js/stats.js', 'js/app.js']) {
      // The extra stills are a nice-to-have: carry on without them.
      await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = src.includes('stills') ? ok : fail; document.body.appendChild(s); });
    }
    return;
  }

  document.title = 'Spookyboyz Wrapped · coming soon';
  document.body.classList.add('locked');
  document.getElementById('stage').innerHTML = `
    <div class="slide center"><div class="title-card">
      <div class="kicker">Spookyboyz Wrapped</div>
      <h1 class="chroma">No tape<br>in the deck</h1>
      <p class="lede">The show isn’t out yet. You’ll get a text when it is. No peeking: you’d only spoil it for yourself.</p>
      <div class="btnrow"><a class="btn" href="survey.html">Back to your ballot ►</a></div>
      <div class="blink" style="margin-top:2rem">PLEASE INSERT TAPE</div>
    </div></div>`;
})();
