/*
 * Contact Us form (contact-us.html).
 *   - Checks the fields in the browser, then sends the visitor to the thank-you page (THANK_YOU_URL).
 *   - The submit is a demo (no backend yet): replace submitForm() with a real request
 *     (fetch to your endpoint) and keep the redirect after it succeeds.
 */
(function () {
  const form = document.querySelector('[data-ct-form]');
  if (!form) return;
  const submitBtn = form.querySelector('[data-ct-submit]');
  const label = form.querySelector('[data-ct-label]');
  const THANK_YOU_URL = 'thank-you.html';
  const FIELDS = ['name', 'phone', 'email', 'city', 'topic'];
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

  // Replace this with a real request (fetch to your endpoint) when the backend is ready.
  function submitForm() { return new Promise((resolve) => setTimeout(resolve, 800)); }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !validate()) return;
    busy = true;
    submitBtn.disabled = true;
    label.textContent = 'Submitting…';
    try {
      await submitForm();
    } catch (err) {
      resetButton(); // request failed: let the visitor try again
      return;
    }
    window.location.assign(THANK_YOU_URL);
  });

  // Coming back with the browser's Back button: show a fresh, usable form
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    form.reset();
    clearErrors();
    resetButton();
  });
})();
