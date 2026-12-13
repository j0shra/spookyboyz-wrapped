/**
 * Spookyboyz Wrapped: ballot inbox.
 *
 * Paste this into a Google Sheet's Apps Script (Extensions → Apps Script), then
 * Deploy → New deployment → Web app, "Execute as: Me", "Who has access: Anyone".
 * Copy the web app URL into js/survey-config.js as `endpoint`.
 *
 * Every sealed ballot becomes one new row. People may seal more than once;
 * the build script keeps the latest row per member.
 */
const SHEET_NAME = 'Ballots';
const SURVEY_KEY = ''; // optional: must match `key` in js/survey-config.js

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    if (SURVEY_KEY && b.key !== SURVEY_KEY) return reply({ ok: false, error: 'Wrong survey key' });
    if (!b || typeof b.member !== 'string' || typeof b.films !== 'object') return reply({ ok: false, error: 'Not a ballot' });
    delete b.key;

    const json = JSON.stringify(b);
    if (json.length > 45000) return reply({ ok: false, error: 'Ballot too large' }); // a Sheets cell holds 50,000 characters

    const rated = Object.keys(b.films).filter(k => b.films[k] && typeof b.films[k].score === 'number').length;
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
      if (sh.getLastRow() === 0) sh.appendRow(['received', 'member', 'name', 'films rated', 'ballot (json)']);
      sh.appendRow([new Date(), b.member.slice(0, 40), String(b.name || '').slice(0, 60), rated, json]);
    } finally {
      lock.releaseLock();
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

// Visiting the URL in a browser just confirms it is alive.
function doGet() {
  return reply({ ok: true, hint: 'POST a ballot here from survey.html' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
