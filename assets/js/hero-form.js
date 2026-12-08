/*
 * Booking form shown directly in the homepage hero (#hero-book).
 *   - Same fields and checks as the "Book home collection" popup.
 *   - Submit: form_type "home_collection_form" -> FRAT forms API + "Call back form" tab (see assets/js/form-submit.js).
 *   - After a successful submit the visitor is sent to the thank-you page (THANK_YOU_URL below).
 *   - While the hero form is on screen, any "#book" link focuses it instead of opening the popup;
 *     further down the page those links still open the popup (assets/js/booking-modal.js).
 * Include this file BEFORE booking-modal.js so it can handle the click first.
 */
(function () {
  const card = document.getElementById('hero-book');
  if (!card) return;
  const form = card.querySelector('[data-hb-form]');
  const submitBtn = card.querySelector('[data-hb-submit]');
  const THANK_YOU_URL = 'thank-you.html';
  let busy = false;

  /* ---------- Validation ---------- */
  const errorFor = (name) => card.querySelector('[data-err="' + name + '"]');

  function setError(name, message) {
    const el = errorFor(name);
    const input = form.elements[name];
    if (el) { el.textContent = message || ''; el.hidden = !message; }
    if (input && input.type !== 'checkbox') input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }
  const clearErrors = () => ['name', 'phone', 'city', 'consent'].forEach((n) => setError(n, ''));

  function validate() {
    clearErrors();
    let firstBad = null;
    const bad = (name, msg) => { setError(name, msg); if (!firstBad) firstBad = form.elements[name]; };
    if (form.elements.name.value.trim().length < 2) bad('name', 'Please enter your name.');
    const digits = form.elements.phone.value.replace(/\D/g, '');
    const okPhone = digits.length === 10 || (digits.length === 11 && digits[0] === '0') || (digits.length === 12 && digits.startsWith('91'));
    if (!okPhone) bad('phone', 'Enter a valid 10-digit mobile number.');
    if (form.elements.city.value.trim().length < 2) bad('city', 'Please enter your city.');
    if (!form.elements.consent.checked) bad('consent', 'Please tick the consent box to continue.');
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  form.addEventListener('input', (e) => {
    const n = e.target.name;
    if (n && errorFor(n) && !errorFor(n).hidden) setError(n, '');
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'consent' && e.target.checked) setError('consent', '');
  });

  /* ---------- Submit ---------- */
  // Same request as the popup: form_type "home_collection_form" through FratForms.submit (assets/js/form-submit.js):
  // to the FRAT forms API, then as a row in the "Call back form" tab of the Google Sheet.
  const errorBox = card.querySelector('[data-hb-error]');

  function buildPayload() {
    let phone = form.elements.phone.value.replace(/\D/g, '');
    if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
    else if (phone.length === 11 && phone[0] === '0') phone = phone.slice(1);
    return {
      form_type: 'home_collection_form',
      full_name: form.elements.name.value.trim(),
      phone_number: phone,
      city: form.elements.city.value.trim(),
    };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !validate()) return;
    if (form.elements.company && form.elements.company.value) { window.location.assign(THANK_YOU_URL); return; } // spam trap filled: pretend it worked
    busy = true;
    if (errorBox) errorBox.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting\u2026';
    let ok = false;
    try {
      ok = !!window.FratForms && (await window.FratForms.submit(buildPayload()));
    } catch (err) {
      ok = false;
    }
    if (!ok) {
      // Request failed: let the visitor try again instead of leaving the page
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit';
      if (errorBox) errorBox.hidden = false;
      return;
    }
    window.location.assign(THANK_YOU_URL);
  });

  // Coming back with the browser's Back button: show a fresh, usable form
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    form.reset();
    clearErrors();
    if (errorBox) errorBox.hidden = true;
    busy = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit';
  });

  /* ---------- "#book" links: focus this form while it is on screen ---------- */
  function formIsOnScreen() {
    const r = card.getBoundingClientRect();
    const vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return vis > r.height * 0.5;
  }
  function focusForm() {
    form.elements.name.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href$="#book"]');
    if (!link || !formIsOnScreen()) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // keep the popup closed
    const menu = document.getElementById('mobile-menu');
    if (menu && !menu.classList.contains('hidden')) document.getElementById('menu-toggle').click();
    focusForm();
  }, true);

  // index.html#book (for example from another page): land on the hero form, no popup
  if (location.hash === '#book') {
    history.replaceState(null, '', location.pathname + location.search);
    window.addEventListener('load', () => setTimeout(() => {
      window.scrollTo(0, 0);
      window.locomotiveScroll?.scrollTo(0, { immediate: true });
      focusForm();
    }, 1800));
  }
})();
