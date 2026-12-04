/*
 * Motion: Locomotive Scroll plus GSAP + ScrollTrigger reveals.
 * Markup hooks:
 *   [data-hero-in]   intro animation on page load
 *   [data-reveal]    fades/slides in when scrolled into view
 *   [data-stagger]   animates its direct children in sequence
 *   form[data-booking] demo submit handler (no backend yet)
 */
(function () {
  gsap.registerPlugin(ScrollTrigger);

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const homeHero = document.querySelector('[data-cinematic-hero]');
  function sectionOffset(section) {
    if (section.matches('.home-section-flow > section[id]')) return 0;
    return section.hasAttribute('data-fit-view') ? 76 : 90;
  }

  const sectionDuration = 1.05;
  // Programmatic moves (section steps, anchor links, back to top) ease in and out.
  const easeInOutSine = (progress) => (1 - Math.cos(progress * Math.PI)) / 2;
  // Wheel scrolling on the inner pages eases OUT, so every notch starts moving immediately and a
  // continuous roll keeps up with the wheel. (An ease-in curve restarts on each wheel event and made the
  // page feel late and sticky.) The home page does not smooth the wheel: it steps from section to section.
  const easeOutExpo = (progress) => Math.min(1, 1.001 - Math.pow(2, -10 * progress));
  const locomotive = !motionPreference.matches && window.LocomotiveScroll ?
    new window.LocomotiveScroll({
      lenisOptions: {
        smoothWheel: !homeHero,
        duration: homeHero ? sectionDuration : 1.1,
        easing: homeHero ? easeInOutSine : easeOutExpo,
        virtualScroll: ({ event }) => !homeHero || event.type !== 'wheel',
      },
      scrollCallback: () => ScrollTrigger.update(),
    }) : null;
  if (locomotive) window.locomotiveScroll = locomotive;
  if (locomotive && homeHero) enableSectionNavigation();

  function enableSectionNavigation() {
    const sections = [...document.querySelectorAll('main > section[id], body > footer')];
    const header = document.getElementById('site-header-bar');
    const lenis = locomotive.lenisInstance;

    // Timing for telling one wheel gesture from the next.
    const GESTURE_GAP = 140;        // ms of silence that ends a gesture
    const MIN_DELTA = 4;            // ignore sensor jitter
    const CHAIN_AFTER = 0.45;       // share of a running move after which the next notch may queue
    let lastEvent = -Infinity;
    let lastDirection = 0;
    let decided = false;            // has this gesture already been handled?
    const recent = [];              // {t, mag} of the last few events
    let moveStart = 0;
    let moveEnds = 0;
    let settledAt = 0;              // earliest time a steady roll may advance again
    let moveDuration = 0;
    let destination = null;
    let nativeEvents = false;       // a wheel event the browser would not let us cancel
    let settleTimer = 0;

    const moving = () => performance.now() < moveEnds;

    // Where the real content of a section ends (padding and empty space below it
    // do not count), measured from layout offsets so the entrance scale and reveal
    // transforms cannot distort it.
    function documentTop(el) {
      let y = 0;
      for (let node = el; node; node = node.offsetParent) y += node.offsetTop || 0;
      return y;
    }

    function contentEnd(section) {
      const sectionTop = documentTop(section);
      let bottom = 0;
      (function walk(parent) {
        for (const el of parent.children) {
          if (el.offsetParent === undefined || !('offsetTop' in el)) continue; // SVG parts
          if (el.getAttribute('aria-hidden') === 'true') continue;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' ||
              style.position === 'absolute' || style.position === 'fixed') continue;
          if (el.offsetHeight > 0 && el.offsetWidth > 0) {
            bottom = Math.max(bottom, documentTop(el) + el.offsetHeight - sectionTop);
          }
          walk(el);
        }
      })(section);
      return bottom;
    }

    // Resting places: the top of every panel, plus extra stops only where its
    // content really is taller than the screen. Stops closer than minHop are
    // merged so a wheel notch never produces a barely visible nudge.
    function sectionStops() {
      const viewportHeight = window.innerHeight;
      const pageBottom = Math.max(0, document.documentElement.scrollHeight - viewportHeight);
      const usable = Math.max(1, viewportHeight - (header?.getBoundingClientRect().bottom ?? 0));
      const minHop = Math.max(72, viewportHeight * 0.1);
      const scrollY = window.scrollY;
      const raw = [0];
      sections.forEach((section) => {
        if (!section.offsetHeight) return;
        const top = section.getBoundingClientRect().top + scrollY;
        const start = Math.max(0, top - sectionOffset(section));
        raw.push(start);
        const lastStop = top + contentEnd(section) + 24 - viewportHeight;
        const distance = lastStop - start;
        if (distance >= minHop) {
          const steps = Math.ceil(distance / usable);
          for (let i = 1; i <= steps; i++) raw.push(start + distance * i / steps);
        }
      });
      raw.push(pageBottom);
      const sorted = [...new Set(raw.map((stop) => Math.round(Math.min(Math.max(0, stop), pageBottom))))]
        .sort((a, b) => a - b);
      const stops = [];
      sorted.forEach((stop) => {
        const previous = stops[stops.length - 1];
        if (previous === undefined || stop - previous >= minHop) stops.push(stop);
        else if (stop === pageBottom && stops.length > 1) stops[stops.length - 1] = stop;
      });
      return { stops, usable };
    }

    function goTo(targetY, usable) {
      // Lenis only knows about its own animation; after any native scroll its
      // stored position can be stale, so re-sync it before animating.
      if (!moving() && lenis && Math.abs(lenis.animatedScroll - window.scrollY) > 0.5) {
        lenis.animatedScroll = lenis.targetScroll = window.scrollY;
      }
      const distance = Math.abs(targetY - window.scrollY);
      const duration = Math.min(sectionDuration, Math.max(0.6, 0.35 + 0.7 * distance / usable));
      moveStart = performance.now();
      moveDuration = duration * 1000;
      moveEnds = moveStart + moveDuration;
      settledAt = moveStart + sectionDuration * 1000;
      destination = targetY;
      locomotive.scrollTo(targetY, {
        duration,
        force: true,
        onComplete: () => { destination = null; moveEnds = 0; },
      });
    }

    function step(direction, fromChain) {
      const { stops, usable } = sectionStops();
      const y = fromChain && destination !== null ? destination : window.scrollY;
      const targetY = direction > 0 ? stops.find((stop) => stop > y + 2) :
        [...stops].reverse().find((stop) => stop < y - 2);
      if (targetY === undefined) return false;
      goTo(targetY, usable);
      return true;
    }

    // If the browser scrolled natively (a wheel event it would not let us cancel),
    // finish on the nearest resting place instead of stopping between panels.
    function settle() {
      settleTimer = 0;
      if (!nativeEvents || moving() || document.documentElement.classList.contains('bk-open') ||
          document.documentElement.classList.contains('pk-drawer-open')) return;
      nativeEvents = false;
      const { stops, usable } = sectionStops();
      const y = window.scrollY;
      const nearest = stops.reduce((best, stop) => Math.abs(stop - y) < Math.abs(best - y) ? stop : best, stops[0]);
      if (Math.abs(nearest - y) > 2) goTo(nearest, usable);
    }

    window.addEventListener('wheel', (event) => {
      if (motionPreference.matches ||
          document.documentElement.classList.contains('bk-open') ||
          document.documentElement.classList.contains('pk-drawer-open') ||
          event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      // Only opt out for components that own their wheel scrolling (the booking
      // modal). Nothing else on the page may stop the wheel from working.
      if (event.target?.closest?.('[data-lenis-prevent], [data-lenis-prevent-wheel]')) return;

      if (event.cancelable) event.preventDefault();
      else nativeEvents = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 220);

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      const mag = Math.abs(event.deltaY) * unit;
      const direction = Math.sign(event.deltaY);
      // The hardware timestamp keeps a busy main thread from splitting one flick
      // into two gestures.
      const stamp = event.timeStamp || performance.now();
      const now = performance.now();
      const reversed = direction !== lastDirection;
      const fresh = reversed || stamp - lastEvent > GESTURE_GAP;
      lastEvent = stamp;
      lastDirection = direction;
      while (recent.length && stamp - recent[0].t > 300) recent.shift();
      const recentMax = recent.reduce((max, entry) => Math.max(max, entry.mag), 0);
      recent.push({ t: stamp, mag });

      if (fresh) decided = false;
      if (!decided) {
        if (mag < MIN_DELTA) return;
        decided = true;
        // A new gesture always moves. If a move in the same direction is already
        // running, the next notch queues once that move is under way; a change of
        // direction always takes over at once from where the page is right now.
        const chain = moving() && !reversed;
        if (chain && now - moveStart < moveDuration * CHAIN_AFTER) return;
        step(direction, chain);
        return;
      }
      // Same gesture: advance again only for a steady, deliberate roll once the
      // page has settled, never for the fading tail of a trackpad flick.
      if (moving() || now < settledAt || mag < 50 || mag < recentMax * 0.9) return;
      step(direction, false);
    }, { passive: false, capture: true });
  }

  // 2) In-page anchor links scroll through Locomotive Scroll
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const id = a.getAttribute('href');
      // "#top" always means the top of the page, even where the page has no #top element (inner pages)
      const toTop = id === '#top';
      const target = toTop ? (document.querySelector('#top') || document.documentElement) : (id.length > 1 ? document.querySelector(id) : null);
      if (!target) return;
      e.preventDefault();
      const immediate = motionPreference.matches;
      if (locomotive) {
        const y = toTop || target === homeHero ? 0 : target.getBoundingClientRect().top + window.scrollY - sectionOffset(target);
        locomotive.scrollTo(y, { immediate, duration: sectionDuration, easing: easeInOutSine });
      } else {
        target.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth' });
      }
    });
  });

  if (motionPreference.matches) return;

  // 3) Hero intro
  if (document.querySelector('[data-hero-in]')) {
    gsap.from('[data-hero-in]', {
      y: 30,
      opacity: 0,
      duration: 0.9,
      stagger: 0.12,
      ease: 'power3.out',
    });
  }

  // 4) Scroll reveals
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 40,
      opacity: 0,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  // 5) Staggered groups
  gsap.utils.toArray('[data-stagger]').forEach((group) => {
    gsap.from(group.children, {
      y: 30,
      opacity: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: 'power2.out',
      scrollTrigger: { trigger: group, start: 'top 85%' },
    });
  });

  // 6) Booking form demo handler (replace with a real endpoint)
  document.querySelectorAll('form[data-booking]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = form.querySelector('[data-msg]');
      if (msg) msg.textContent = 'Thanks! We will contact you to confirm your home sample pickup.';
      form.reset();
    });
  });
})();
