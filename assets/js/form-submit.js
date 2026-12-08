/*
 * Shared form sender for the Contact Us page, the home page form and the "Schedule your free home sample collection" popup.
 *
 *   FratForms.submit(payload) -> Promise<boolean>   (true = the enquiry reached the API)
 *
 *   payload   the JSON body for the FRAT forms API; it carries form_type:
 *               "contact_form"          Contact Us page             -> row in the "Contact us form" tab
 *               "home_collection_form"  popup and home page form    -> row in the "Call back form" tab
 *
 * Every submit: 1) POST to API_URL as JSON, 2) add a row (with its Date) to the Google Sheet through the Apps Script web app
 * (SHEET_URL, code in apps-script/Code.gs; it picks the tab from form_type).
 * The sheet step never blocks or fails the visitor. If the browser cannot reach the API at all (for example a CORS
 * block), the Apps Script forwards the enquiry to the API itself and writes the row.
 *
 * Going live: change API_URL here and API_URL at the top of apps-script/Code.gs to the production endpoint.
 */
(function () {
  const API_URL = 'https://dev-api-forms.yodadiagnostics.com/fratIndiaForms/saveFratIndiaForm';
  const SHEET_URL = 'https://script.google.com/macros/s/AKfycbwozFxeGU67FFqfU1QdRbNXqX5_Ys0vmmyxCF-3YbRa1qrWBLL-JiySvk9LOHjkZ-u47A/exec'; // Apps Script web app (project "FRAT India Forms", bound to the FRAT India Leads sheet)
  const TIMEOUT_MS = 20000;

  function post(url, body, contentType) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': contentType }, body: JSON.stringify(body), signal: ctrl.signal })
      .finally(() => clearTimeout(timer));
  }

  // Fire and forget: the visitor never waits for the sheet and it can never make the form fail.
  function logToSheet(record) {
    if (!SHEET_URL) return;
    try {
      fetch(SHEET_URL, {
        method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(record),
      }).catch(() => {});
    } catch (err) { /* ignore */ }
  }

  async function submit(payload) {
    let res;
    try {
      res = await post(API_URL, payload, 'application/json');
    } catch (err) {
      // The browser could not talk to the API at all (typically a CORS block): let the Apps Script forward it instead.
      if (err && err.name === 'TypeError' && SHEET_URL) {
        try {
          const relayed = await post(SHEET_URL, Object.assign({ relay: true }, payload), 'text/plain;charset=utf-8');
          const out = await relayed.json();
          return !!(out && out.api_ok);
        } catch (e2) { /* fall through */ }
      }
      logToSheet(payload);                             // the lead is still kept in the sheet even though the API call failed
      return false;
    }
    logToSheet(payload);
    return res.ok;
  }

  window.FratForms = { submit, API_URL };
})();
