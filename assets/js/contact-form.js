/*
 * Contact Us form (contact-us.html).
 *   1. Checks the fields in the browser.
 *   2. Sends the enquiry with form_type "contact_form" through FratForms.submit (assets/js/form-submit.js):
 *      to the FRAT forms API, then as a row in the "Contact us form" tab of the Google Sheet.
 *   3. On success sends the visitor to the thank-you page; on failure shows a message and lets them try again.
 */
(function () {
  const form = document.querySelector('[data-ct-form]');
  if (!form) return;
  const submitBtn = form.querySelector('[data-ct-submit]');
  const label = form.querySelector('[data-ct-label]');
  const THANK_YOU_URL = 'thank-you.html';
  const FIELDS = ['name', 'phone', 'email', 'city', 'topic'];
  const errorBox = form.querySelector('[data-ct-error]');
  let busy = false;

  const errorFor = (name) => form.querySelector('[data-err="' + name + '"]');

  function setError(name, message) {
    const el = errorFor(name);
    const input = form.elements[name];
    if (el) { el.textContent = message || ''; el.hidden = !message; }
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }
  const clearErrors = () => FIELDS.forEach((n) => setError(n, ''));

  function validate() {
    clearErrors();
    let firstBad = null;
    const bad = (name, msg) => { setError(name, msg); if (!firstBad) firstBad = form.elements[name]; };
    if (form.elements.name.value.trim().length < 2) bad('name', 'Please enter your full name.');
    const digits = form.elements.phone.value.replace(/\D/g, '');
    const okPhone = digits.length === 10 || (digits.length === 11 && digits[0] === '0') || (digits.length === 12 && digits.startsWith('91'));
    if (!okPhone) bad('phone', 'Enter a valid 10-digit mobile number.');
    const email = form.elements.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) bad('email', 'Enter a valid email address, or leave it blank.');
    if (form.elements.city.value.trim().length < 2) bad('city', 'Please enter your city or location.');
    if (!form.elements.topic.value) bad('topic', 'Please choose what we can help you with.');
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  const onEdit = (e) => {
    const n = e.target.name;
    if (n && errorFor(n) && !errorFor(n).hidden) setError(n, '');
  };
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  function resetButton() {
    busy = false;
    submitBtn.disabled = false;
    label.textContent = 'Submit Enquiry';
  }

  // What the API expects (see the curl example): the phone is the 10-digit number, help_type is the chosen option text.
  function buildPayload() {
    let phone = form.elements.phone.value.replace(/\D/g, '');
    if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
    else if (phone.length === 11 && phone[0] === '0') phone = phone.slice(1);
    const topic = form.elements.topic;
    return {
      form_type: 'contact_form',
      full_name: form.elements.name.value.trim(),
      phone_number: phone,
      email: form.elements.email.value.trim(),
      city: form.elements.city.value.trim(),
      help_type: topic.options[topic.selectedIndex].text.trim(),
      message: form.elements.message.value.trim(),
    };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !validate()) return;
    if (form.elements.company && form.elements.company.value) { window.location.assign(THANK_YOU_URL); return; } // spam trap filled: pretend it worked
    busy = true;
    if (errorBox) errorBox.hidden = true;
    submitBtn.disabled = true;
    label.textContent = 'Submitting\u2026';
    let ok = false;
    try { ok = !!window.FratForms && await window.FratForms.submit(buildPayload()); } catch (err) { ok = false; }
    if (!ok) {
      resetButton(); // request failed: tell the visitor and let them try again
      if (errorBox) { errorBox.hidden = false; errorBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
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
    resetButton();
  });
})();
