/* Play the hero background independently of page scrolling. */
(function () {
  const hero = document.querySelector('[data-cinematic-hero]');
  if (!hero) return;

  const video = hero.querySelector('[data-hero-video]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function playVideo() {
    if (!video.getAttribute('src')) video.src = video.dataset.src;
    video.play().catch(function () {});
  }

  function syncMotionPreference() {
    if (reducedMotion.matches) {
      video.pause();
      video.classList.remove('is-ready');
    } else {
      playVideo();
    }
  }

  video.addEventListener('playing', () => {
    if (!video.paused) video.classList.add('is-ready');
  });
  video.addEventListener('error', () => {
    video.classList.remove('is-ready');
  });

  reducedMotion.addEventListener('change', syncMotionPreference);
  syncMotionPreference();
})();
