// Survey settings.
window.SURVEY_CONFIG = {
  // Who collects the ballots. Sealing a ballot gives a code to text to this person.
  collector: 'Josh',
  // Optional: a Google Apps Script web app URL (scripts/survey-endpoint.gs) to collect ballots in a Sheet instead.
  // Leave empty to use ballot codes.
  endpoint: '',
  // Optional shared word that must match SURVEY_KEY in the Apps Script.
  // It only keeps out random strangers who find the URL; anyone who opens the page source can read it.
  key: '',
  // Shown to people on the ballot, e.g. 'Friday, January 9'. Leave empty to hide.
  deadline: '',
};
