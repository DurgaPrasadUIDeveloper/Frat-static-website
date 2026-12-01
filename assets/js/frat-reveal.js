/* Reveal the FRAT introduction tiles as a group with a short, gentle stagger. */
(function () {
  const intro = document.querySelector('[data-frat-intro]');
  if (!intro || !window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    gsap.fromTo(intro.children, { y: 14, opacity: 0.82 }, {
      y: 0,
      opacity: 1,
      duration: 0.62,
      stagger: 0.06,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: intro, start: 'top 94%', once: true },
    });
  });
})();
