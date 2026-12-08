/**
 * FRAT India – website forms -> Google Sheet.
 *
 * Deployed as a Web app (Execute as: Me, Who has access: Anyone) from the spreadsheet itself
 * (Extensions > Apps Script), so it is bound to that one spreadsheet.
 *
 * @OnlyCurrentDoc
 *
 * One row per submission, in a tab chosen by form_type (columns end with the submission Date):
 *   contact_form          Contact Us page                          -> tab "Contact us form"
 *   home_collection_form  "Schedule your free home sample collection" popup + home page form -> tab "Call back form"
 *   Both tabs are created automatically if they do not exist yet.
 *
 *   doPost  receives one JSON submission from the website (sent as text/plain, so the browser needs no CORS preflight),
 *           checks it, forwards it to the FRAT forms API only when the browser could not reach the API itself (relay),
 *           and appends the row.
 *   doGet   health check: open the web app URL in a browser and it answers {"ok":true,...}.
 *   setup   run once from the editor: authorises the script and prepares both tabs with their header rows.
 */

const API_URL  = 'https://dev-api-forms.yodadiagnostics.com/fratIndiaForms/saveFratIndiaForm'; // keep in sync with assets/js/form-submit.js
const TIMEZONE = 'Asia/Kolkata';

const FORMS = {
  contact_form: {
    tab: 'Contact us form',
    fields: ['full_name', 'phone_number', 'email', 'city', 'help_type', 'message'],
    headers: ['Full Name', 'Phone Number', 'Email', 'City / Location', 'Help Type', 'Message', 'Date'],   // Date is always the last column
    required: ['full_name', 'phone_number', 'city', 'help_type'],
  },
  home_collection_form: {
    tab: 'Call back form',
    fields: ['full_name', 'phone_number', 'city'],
    headers: ['Full Name', 'Phone Number', 'City', 'Date'],
    required: ['full_name', 'phone_number', 'city'],
  },
};

const LIMITS = { full_name: 120, phone_number: 10, email: 160, city: 120, help_type: 120, message: 1000 };

function doGet() {
  return json_({ ok: true, service: 'FRAT India form log', forms: Object.keys(FORMS), time: now_() });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const d = JSON.parse(raw);

    if (d.company) return json_({ ok: true });                       // honeypot field: a bot filled it, ignore silently

    const type = clean_(d.form_type, 40) || 'contact_form';
    const cfg = FORMS[type];
    if (!cfg) return json_({ ok: false, error: 'unknown form_type: ' + type });

    const rec = {};
    cfg.fields.forEach(function (f) { rec[f] = clean_(d[f], LIMITS[f] || 300); });
    rec.phone_number = String(d.phone_number || '').replace(/\D/g, '').slice(-10);

    const problem = validate_(cfg, rec);
    if (problem) return json_({ ok: false, error: problem });

    // The browser normally calls the API itself. If it could not reach it (blocked or offline), it sets relay:true
    // and we forward the submission to the API from here instead.
    let apiOk = null;                                                  // null = the browser handled the API call itself
    if (d.relay === true) {
      const body = { form_type: type };
      cfg.fields.forEach(function (f) { body[f] = rec[f]; });
      apiOk = forward_(body).ok;
    }

    append_(cfg, cfg.fields.map(function (f) { return rec[f]; }).concat([now_()]));   // the Date goes last
    return json_({ ok: true, api_ok: apiOk });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/** Run once from the editor (Run > setup): asks for permission and prepares both tabs. */
function setup() {
  Object.keys(FORMS).forEach(function (type) {
    const sheet = sheet_(FORMS[type]);
    headers_(sheet, FORMS[type]);
    Logger.log('%s -> tab "%s", %s data row(s).', type, sheet.getName(), Math.max(0, sheet.getLastRow() - 1));
  });
}

/* ---------------------------------------------------------------- helpers */

function validate_(cfg, r) {
  for (var i = 0; i < cfg.required.length; i++) {
    if (!r[cfg.required[i]]) return cfg.required[i] + ' is required';
  }
  if (r.full_name.length < 2) return 'full_name is too short';
  if (r.phone_number.length !== 10) return 'phone_number must be 10 digits';
  if (r.city.length < 2) return 'city is too short';
  if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return 'email is not valid';
  return '';
}

function forward_(body) {
  try {
    const res = UrlFetchApp.fetch(API_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true,
    });
    const code = res.getResponseCode();
    return { ok: code >= 200 && code < 300, status: code, text: clean_(res.getContentText(), 300) };
  } catch (err) {
    return { ok: false, status: 0, text: clean_(String(err), 300) };
  }
}

function append_(cfg, values) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);                                  // two submissions at the same moment must not write to the same row
  try {
    const sheet = sheet_(cfg);
    headers_(sheet, cfg);
    const range = sheet.getRange(sheet.getLastRow() + 1, 1, 1, values.length);
    range.setNumberFormat('@');                          // plain text: phone numbers stay intact and "=..." can never become a formula
    range.setValues([values]);
  } finally {
    lock.releaseLock();
  }
}

function sheet_(cfg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(cfg.tab) || ss.insertSheet(cfg.tab);
}

function headers_(sheet, cfg) {
  if (sheet.getLastRow() > 0) return;                    // never touch a tab that already has content
  sheet.getRange(1, 1, 1, cfg.headers.length).setValues([cfg.headers]).setFontWeight('bold').setBackground('#f3e9dc');
  sheet.setFrozenRows(1);
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function now_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
