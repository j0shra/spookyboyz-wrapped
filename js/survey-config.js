// Survey settings. Fill these in after deploying scripts/survey-endpoint.gs (see README).
window.SURVEY_CONFIG = {
  // The Google Apps Script web app URL. Leave empty for demo mode:
  // ballots then download as a .json file instead of being sent.
  endpoint: '',
  // Optional shared word that must match SURVEY_KEY in the Apps Script.
  // It only keeps out random strangers who find the URL; anyone who opens the page source can read it.
  key: '',
  // Shown to people on the ballot, e.g. 'Friday, January 9'. Leave empty to hide.
  deadline: '',
};
