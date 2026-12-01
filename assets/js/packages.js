/* Packages: "View details" opens a side panel on the right with the full details of that package.
 * Close it with the X button, the Escape key, or a click on the dark area beside it.
 * The page behind stops scrolling while the panel is open (Lenis and the wheel-by-section scrolling both pause). */
(() => {
  const drawer = document.getElementById('pk-drawer');
  const cards = Array.from(document.querySelectorAll('[data-pk-card]'));
  if (!drawer || !cards.length) return;

  const root = document.documentElement;
  const panel = drawer.querySelector('.pk-drawer-panel');
  const slot = (name) => drawer.querySelector('[data-slot="' + name + '"]');
  const slots = { icon: slot('icon'), title: slot('title'), main: slot('main'), buy: slot('buy') };
  const closeBtn = drawer.querySelector('.pk-drawer-close');

  let isOpen = false;
  let lastTrigger = null;

  /* ---------- Scroll lock (same idea as the booking pop-up) ---------- */
  function lockScroll() {
    const sbw = window.innerWidth - root.clientWidth;
    root.style.setProperty('--pk-sbw', sbw + 'px');
    root.classList.add('pk-drawer-open');
    if (window.locomotiveScroll) window.locomotiveScroll.stop();
  }
  function unlockScroll() {
    root.classList.remove('pk-drawer-open');
    root.style.removeProperty('--pk-sbw');
    // The booking pop-up may have taken over: it unlocks scrolling itself when it closes.
    if (window.locomotiveScroll && !root.classList.contains('bk-open')) window.locomotiveScroll.start();
  }

  /* ---------- Fill the panel from the card that was clicked ---------- */
  function fill(card) {
    const tpl = card.querySelector('template.pk-detail');
    if (!tpl) return false;
    const frag = tpl.content.cloneNode(true);
    const main = frag.querySelector('.pk-d-main');
    const buy = frag.querySelector('.pk-d-buy');
    const title = card.querySelector('.pk-card-title');
    const icon = frag.querySelector('.pk-d-icon');
    slots.icon.replaceChildren(...(icon ? Array.from(icon.childNodes) : []));
    drawer.dataset.tone = card.dataset.tone || 'purple';
    slots.title.textContent = title ? title.textContent.trim() : '';
    slots.main.replaceChildren(...(main ? Array.from(main.childNodes) : []));
    slots.buy.replaceChildren(...(buy ? Array.from(buy.childNodes) : []));
    slots.main.scrollTop = 0;
    return true;
  }

  /* ---------- Open / close ---------- */
  function open(card, trigger) {
    if (isOpen || !fill(card)) return;
    isOpen = true;
    lastTrigger = trigger || document.activeElement;
    lockScroll();
    drawer.removeAttribute('inert');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.classList.add('is-open');
    // Once the panel is visible, move focus into it.
    requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
  }

  function close(restoreFocus = true) {
    if (!isOpen) return;
    isOpen = false;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.setAttribute('inert', '');
    unlockScroll();
    if (restoreFocus && lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  /* ---------- Triggers ---------- */
  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest && e.target.closest('[data-pk-open]');
    if (openBtn) {
      const card = openBtn.closest('[data-pk-card]');
      if (card) open(card, openBtn);
      return;
    }
    if (isOpen && e.target.closest && e.target.closest('[data-pk-close]')) close();
  });

  // "Book this package" inside the panel opens the booking pop-up. Close the panel first
  // (this listener runs before the pop-up's own) so the two never fight over the scroll lock.
  window.addEventListener('click', (e) => {
    if (!isOpen) return;
    const link = e.target.closest && e.target.closest('a[href$="#book"]');
    if (link && drawer.contains(link)) close(false);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      // keep focus inside the panel
      const items = Array.from(panel.querySelectorAll('button:not([disabled]), a[href]'))
        .filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
